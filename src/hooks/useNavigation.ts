import { useMemo, useState, useEffect } from 'react';
import { useIntl } from 'react-intl';
import { useSelector } from 'react-redux';
// Professional Bootstrap Icons for clean, business-focused navigation
import {
  permissionConstToUseWithHasPermission,
  resourceNameMapWithCamelCase,
  uiControlResourceNameMapWithCamelCase,
} from '@constants/statistics';
import { hasPermission } from '@utils/authAbac';
import { can, canSection } from '@utils/can';
import { isSectionBlocked, isSubsectionVisible, anyChildGranted } from '@utils/accessAreas';
import { fetchPendingApprovals } from '@services/employee';
import { fetchInboxCount } from '@services/inbox';
import { useEventBus } from './useEventBus';
import { EVENT_KEYS } from '@constants/eventKeys';
import { NEW_MY_TEAM_IA } from '@utils/featureFlags';
import { useHomeRootOrg } from './useRootOrgNames';
import { ownsShowcase } from '@app/modules/company-profile/showcase-owner';
import { RootState } from '@redux/store';
import { isPackEnabled } from '@utils/tenantPacks';

export type NavigationItemType = 'item' | 'sub' | 'section';

export interface NavigationItem {
  type: NavigationItemType;
  id: string;
  title: string;
  to?: string;
  icon?: any;
  activeIcon?: any;
  fontIcon?: string;
  badgeCount?: number;
  hasBullet?: boolean;
  children?: NavigationItem[];
  visible?: boolean;
  /**
   * SECTIONS ONLY. Keep this section even when it holds no links.
   *
   * Containers with nothing in them are dropped (useNavContainers pass 2) so an
   * application whose every module is permission-gated vanishes instead of
   * offering an empty shell. Set this only for a section that is empty BY DESIGN
   * — a department declared before its modules exist — never to paper over a
   * permission result.
   */
  allowEmpty?: boolean;
  /**
   * This entry is a SHORTCUT to a route another section owns.
   *
   * The nav tree may legitimately surface one destination in two places — a
   * manager's cluster linking straight to a page that lives in another
   * department. Only one of them owns the route, though, and "where am I" has to
   * have a single answer: without this flag the breadcrumb and the rail highlight
   * resolve to whichever section happens to appear FIRST in the tree, which is why
   * /finance/reimbursements read as "HR Department > Reimbursements".
   *
   * Set it on the shortcut, never on the owner.
   */
  alias?: boolean;
}

export function useNavigation() {
  const intl = useIntl();
  const [inboxCount, setInboxCount] = useState(0);
  // The approver queue's depth. Shown on the My Team → Approvals row, and added to the open
  // tasks for the Inbox row, because the Inbox lists both.
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);

  // Subscribe to section access so the menu re-evaluates whenever it loads or refreshes
  // (drives can(), canSection() and isSectionBlocked()).
  const capabilities = useSelector((state: RootState) => (state as any).authz?.access);
  // Tenant packs — hide whole product areas when the subscription does not include them.
  const packs = useSelector((state: RootState) => (state as any).authz?.packs);
  // Admin / Super Admin: Roles & Permissions is theirs alone, by tier rather than any checkbox.
  const tier = useSelector((state: RootState) => (state as any).authz?.tier);
  // Logged-in user's tenant root name for the Employees row (never overview[0]).
  const { id: rootOrgId, name: orgName } = useHomeRootOrg();

  // The caller's own open tasks, excluding approvals, whoever they are. The badge used to count
  // pending approvals and was skipped entirely for anyone without `approvals.approve.team`, so an
  // employee with a queried expense saw a zero — and no Inbox row at all to put it on.
  const refreshInboxCount = () => {
    fetchInboxCount()
      .then(setInboxCount)
      .catch(() => setInboxCount(0));
  };

  useEffect(refreshInboxCount, [capabilities]);
  // The badge counted work that had already been done — it was fetched once and never again, so
  // answering a question left a "1" sitting in the sidebar over an empty inbox.
  useEventBus(EVENT_KEYS.reimbursementChanged, refreshInboxCount);

  /**
   * The approvals badge refetched only when `capabilities` changed — so it was fetched
   * once at load and never again. Deciding a request left the old number sitting in the
   * sidebar over a queue that no longer had it, and the only way to correct it was a
   * full reload. The Inbox badge next to it already had this wiring; this one did not.
   * Audit L2.
   */
  const refreshPendingApprovalsCount = () => {
    // Same permission as the endpoint, so the badge counts whatever the Inbox can list.
    if (!can('approvals.view.team')) {
      setPendingApprovalsCount(0);
      return;
    }
    fetchPendingApprovals()
      .then((res: any) => {
        const records = res?.data ?? res ?? [];
        // The server caps how many pending steps it scans. Past that cap the list length IS the
        // cap, so a badge reading it would plateau and stop telling the truth about the queue.
        const meta = res?.meta as { truncated?: boolean; pendingSteps?: number | null } | undefined;
        setPendingApprovalsCount(
          meta?.truncated && meta.pendingSteps
            ? meta.pendingSteps
            : Array.isArray(records) ? records.length : 0,
        );
      })
      .catch(() => setPendingApprovalsCount(0));
  };

  useEffect(refreshPendingApprovalsCount, [capabilities]);
  // Subscribed to the APPROVAL key, not the leave one the socket also carries: this badge
  // must not refetch on every leave edit in the organization.
  useEventBus(EVENT_KEYS.approvalUpdated, refreshPendingApprovalsCount);
  useEventBus(EVENT_KEYS.inboxChanged, () => {
    refreshInboxCount();
    refreshPendingApprovalsCount();
  });

  const menu = useMemo(() => {
    // ── Nav ORDER, labels, grouping and icons are ported verbatim from
    // `irfan-frontend-branch`'s config/navigationConfig.ts (NAV_CONFIG). The
    // permission CHECKS are this branch's own (isSectionBlocked / hasPermission /
    // can) — that branch's Visibility Layer (@utils/visibility, the access-control
    // module) does not exist here, so only the arrangement crossed over.
    //
    // Two deliberate divergences from NAV_CONFIG, both forced by what this branch has:
    //   • Its "Access Control" group (Roles · Employee Access · Audit Logs) is
    //     dropped — /access-control/* has no routes here. Roles & Permissions,
    //     this branch's equivalent admin surface, keeps its place instead.
    //   • Recruitment is kept; that branch has no recruitment module.
    const items: NavigationItem[] = [
      // Inbox leads the tree. NAV_CONFIG points it at /approvals/inbox, but under
      // NEW_MY_TEAM_IA that path is a redirect to /my-team/approvals (PrivateRoutes),
      // so the row could never match the URL and would never light up as active.
      // Target the destination directly while the flag is on.
      // The Inbox is EVERY employee's own task list — approvals to give, questions to answer,
      // expenses that came back rejected. Gating it on an approval permission (as it was) left the
      // employee half of every workflow with nowhere the product told them to look, which is the
      // whole reason the action layer exists. Always visible; the page is scoped to the caller
      // server-side and simply says "you are all caught up" when there is nothing.
      // The three rows above every department. They were already the workspace shell's
      // "Overview" application — useNavContainers buckets everything before the first
      // header into `general-section` — but the sidebar had no header for them, so the
      // one grouping the shell shows had no counterpart in the rail. Declaring it here
      // rather than hard-coding a heading in AsideMenuMain keeps the tree the single
      // source of truth: the id is what the accent, icon and /workspace/overview slug
      // are all keyed off.
      {
        type: 'section',
        id: 'general-section',
        title: 'Overview',
        visible: true,
      },
      {
        type: 'item',
        id: 'inbox',
        to: '/inbox',
        title: 'Inbox',
        fontIcon: 'bi-inbox',
        badgeCount: inboxCount + pendingApprovalsCount,
        visible: true,
      },
      {
        type: 'item',
        id: 'dashboard',
        to: '/dashboard',
        title: intl.formatMessage({ id: 'MENU.DASHBOARD' }),
        fontIcon: 'bi-speedometer2',
        visible: true,
      },
      {
        type: 'item',
        id: 'admin-calendar',
        to: '/employees/calendar',
        title: 'Calendar',
        fontIcon: 'bi-calendar-event',
        visible: isSubsectionVisible('calendar', hasPermission(uiControlResourceNameMapWithCamelCase.calendar, permissionConstToUseWithHasPermission.readOthers)),
      },
      {
        type: 'item',
        id: 'admin-meetings',
        // Base path (not /overview): workspace breadcrumb longest-prefix match must cover
        // /employees/meetings/:id detail as well as tab URLs.
        to: '/employees/meetings',
        title: 'Meetings',
        fontIcon: 'bi-people',
        // Its own section now (Access → Meetings); it used to ride on Calendar.
        visible: isPackEnabled('psa') && canSection('meetings'),
      },

      // ── HR & People ───────────────────────────────────────────────────────
      // Flat, as in NAV_CONFIG: the old "Attendance & Leaves" and "People"
      // wrapper groups are gone, and Reports no longer gets its own section
      // header — KPI lives under this one. (Finance did too, until it became an
      // application in its own right further down.)
      {
        type: 'section',
        id: 'hr-section',
        // Section ids are the stable identity (icons, workspace slugs and accents are
        // keyed off them); only the LABEL is renamed here, so /workspace/hr and every
        // bookmark to it keep working.
        title: 'HR Department',
        visible:
          (isPackEnabled('workforce') && !isSectionBlocked('attendance')) ||
          !isSectionBlocked('users') ||
          !isSectionBlocked('settings') ||
          !isSectionBlocked('reports') ||
          (isPackEnabled('talent') && !isSectionBlocked('recruitment') && can('recruitment.view.team')) ||
          (NEW_MY_TEAM_IA && (can('approvals.view.team') || can('approvals.approve.team') || can('approvals.manage.all'))),
      },
      {
        type: 'item',
        id: 'att-personal',
        to: '/employee/attendance-and-leaves',
        title: 'My Attendance & Leaves',
        fontIcon: 'bi-calendar-check',
        visible: isPackEnabled('workforce') && !isSectionBlocked('attendance') && isSubsectionVisible('attendance.personal', hasPermission(uiControlResourceNameMapWithCamelCase.personalUnderAttendanceAndLeaves, permissionConstToUseWithHasPermission.readOthers)),
      },
      {
        type: 'item',
        id: 'att-employees',
        to: '/employees/attendance-and-leaves',
        title: 'Attendance & Leaves',
        fontIcon: 'bi-calendar2-week',
        visible: isPackEnabled('workforce') && !isSectionBlocked('attendance') && isSubsectionVisible('attendance.employees', hasPermission(uiControlResourceNameMapWithCamelCase.employeesUnderAttendanceAndLeaves, permissionConstToUseWithHasPermission.readOthers)),
      },
      // Dynamic label, ported from that branch's `overlay()` in useNavigation.ts:
      // the row is named after the root organization ("WISETECH GROUP Team"), not
      // the generic "Employees". Falls back to "Employees" until the org resolves,
      // or if it never does — the row must never render blank or half-titled.
      {
        type: 'item',
        id: 'hr-employees',
        to: '/employees',
        title: orgName ? `${orgName} Team` : 'Employees',
        fontIcon: 'bi-people',
        visible: !isSectionBlocked('users'),
      },
      {
        type: 'item',
        id: 'hr-documents',
        to: '/employee/documents',
        title: 'Documents',
        fontIcon: 'bi-file-earmark-text',
        visible: canSection('documents.employees'),
      },
      {
        // Your own file, alongside "My Attendance & Leaves" — its own section (Documents → My
        // Documents), which every employee has by default. Everyone else's is the entry above.
        type: 'item',
        id: 'my-documents',
        to: '/my-documents',
        title: 'My Documents',
        fontIcon: 'bi-folder2-open',
        visible: canSection('documents.my'),
      },
      // Promoted out of the Organization group to top level, as in NAV_CONFIG.
      {
        type: 'item',
        id: 'hr-announcements',
        to: '/company/announcements',
        title: 'Announcements',
        fontIcon: 'bi-megaphone',
        visible: !isSectionBlocked('settings') && isSubsectionVisible('settings.announcements', hasPermission(uiControlResourceNameMapWithCamelCase.announcementsUnderCompany, permissionConstToUseWithHasPermission.readOthers)),
      },
      {
        type: 'sub',
        id: 'hr-my-team-group',
        to: '/my-team',
        title: 'Project Team',
        fontIcon: 'bi-diagram-3',
        // Hidden app-wide: still under development, not ready for use. Code and
        // routes stay; flip this back to the permission check to re-enable.
        visible: false,
        // Each child names its own glyph. Without one they inherit the group's
        // `bi-diagram-3`, so the whole cluster renders as eleven identical org-chart
        // tiles in the workspace grid. Icons match the top-level module for the same
        // concept (Salary, Tasks, Projects…) so a row reads the same wherever it appears.
        children: [
          { type: 'item', id: 'tm-overview', to: '/my-team/overview', title: 'Overview', fontIcon: 'bi-grid-1x2', visible: true },
          { type: 'item', id: 'tm-members', to: '/my-team/members', title: 'Members', fontIcon: 'bi-people', visible: true },
          { type: 'item', id: 'tm-attendance', to: '/my-team/attendance', title: 'Attendance', fontIcon: 'bi-calendar2-week', visible: isPackEnabled('workforce') },
          { type: 'item', id: 'tm-leaves', to: '/my-team/leaves', title: 'Leaves', fontIcon: 'bi-calendar-check', visible: isPackEnabled('workforce') },
          // Shortcut into Finance's route — Finance owns /finance/reimbursements. See `alias`.
          { type: 'item', id: 'tm-reimbursements', to: '/finance/reimbursements', title: 'Reimbursements', fontIcon: 'bi-receipt', visible: isPackEnabled('pay'), alias: true },
          { type: 'item', id: 'tm-salary', to: '/my-team/salary', title: 'Salary', fontIcon: 'bi-cash-coin', visible: isPackEnabled('pay') },
          { type: 'item', id: 'tm-tasks', to: '/my-team/tasks', title: 'Tasks', fontIcon: 'bi-check2-square', visible: isPackEnabled('psa') },
          { type: 'item', id: 'tm-projects', to: '/my-team/projects', title: 'Projects', fontIcon: 'bi-briefcase', visible: isPackEnabled('psa') },
          { type: 'item', id: 'tm-leads', to: '/my-team/leads', title: 'Leads', fontIcon: 'bi-megaphone', visible: isPackEnabled('psa') },
          { type: 'item', id: 'tm-approvals', to: '/my-team/approvals', title: 'Approvals', fontIcon: 'bi-check2-circle', badgeCount: pendingApprovalsCount, visible: can('approvals.approve.team') },
          { type: 'item', id: 'tm-delegations', to: '/my-team/delegations', title: 'Delegations', fontIcon: 'bi-arrow-left-right', visible: can('approvals.approve.team') },
        ]
      },
      // Pre-"My Team IA" routes. NAV_CONFIG has no equivalent (that branch shipped
      // the new IA unconditionally), but VITE_NEW_MY_TEAM_IA=false is still a
      // supported override here — without these, turning it off strands the pages.
      {
        type: 'item',
        id: 'att-team',
        to: '/approvals/my-team',
        title: 'My Team',
        fontIcon: 'bi-diagram-3',
        visible: !NEW_MY_TEAM_IA && can('approvals.view.team'),
      },
      {
        type: 'item',
        id: 'att-delegations',
        to: '/approvals/delegations',
        title: 'Delegations',
        fontIcon: 'bi-arrow-left-right',
        visible: !NEW_MY_TEAM_IA && can('approvals.approve.team'),
      },
      {
        type: 'item',
        id: 'recruitment-home',
        to: '/recruitment',
        title: 'Recruitment',
        fontIcon: 'bi-person-badge',
        visible: isPackEnabled('talent') && !isSectionBlocked('recruitment') && can('recruitment.view.team'),
      },
      {
        type: 'item',
        id: 'rep-kpi',
        to: '/employee/report/kpis',
        title: 'KPI',
        fontIcon: 'bi-bar-chart',
        // HR-first: attendance-derived KPI needs Workforce (not Core-alone).
        visible: isPackEnabled('workforce') && !isSectionBlocked('reports') && isSubsectionVisible('reports.kpi', hasPermission(uiControlResourceNameMapWithCamelCase.kpiUnderReports, permissionConstToUseWithHasPermission.readOthers)),
      },
      // Finance used to sit here as a collapsible `sub`, which made it a labelled
      // cluster inside the HR & People workspace. It is its own application now —
      // see the Finance section between Projects and Organization below — Billing
      // moved there too, it is money rather than people administration.

      // ── CRM ───────────────────────────────────────────────────────────────
      {
        type: 'section',
        id: 'crm-section',
        title: 'CRM',
        visible: isPackEnabled('psa') && (!isSectionBlocked('crm.leads') || !isSectionBlocked('crm.companies') || !isSectionBlocked('crm.contacts')),
      },
      {
        type: 'item',
        id: 'crm-leads',
        to: '/leads',
        title: 'Leads',
        fontIcon: 'bi-megaphone',
        visible: isPackEnabled('psa') && !isSectionBlocked('crm.leads'),
      },
      {
        type: 'item',
        id: 'crm-companies',
        to: '/companies',
        title: 'Companies',
        fontIcon: 'bi-building',
        visible: isPackEnabled('psa') && !isSectionBlocked('crm.companies'),
      },
      {
        type: 'item',
        id: 'crm-contacts',
        to: '/contacts',
        title: 'Contacts',
        fontIcon: 'bi-person-lines-fill',
        visible: isPackEnabled('psa') && !isSectionBlocked('crm.contacts'),
      },
      {
        type: 'item',
        id: 'crm-gift-management',
        to: '/gift-management',
        title: 'Gift Management',
        fontIcon: 'bi-gift',
        // PSA pack + Contacts section until a dedicated crm.courtesyDesk permission exists.
        visible: isPackEnabled('psa') && !isSectionBlocked('crm.contacts'),
      },
      {
        type: 'item',
        id: 'crm-catalogues',
        to: '/catalogues',
        title: 'Catalogue',
        fontIcon: 'lucide-book-open-text',
        visible: isPackEnabled('psa') && !isSectionBlocked('crm.companies'),
      },
      {
        type: 'item',
        id: 'crm-company-profile',
        to: '/company-profile',
        title: 'Company Showcase',
        fontIcon: 'lucide-gallery-vertical-end',
        // PSA pack + Companies section until a dedicated crm.companyProfile permission exists.
        visible: ownsShowcase(rootOrgId) && isPackEnabled('psa') && !isSectionBlocked('crm.companies'),
      },

      // ── Project Department ────────────────────────────────────────────────
      // Organization USED to sit under this header (it preceded the next section
      // marker), which is why `settings` was part of the header's condition. It is
      // now an application of its own, below — so this header answers for its own
      // three subsections and nothing else.
      {
        type: 'section',
        id: 'projects-section',
        title: 'Project Department',
        visible: isPackEnabled('psa') && (!isSectionBlocked('projects') || !isSectionBlocked('tasks') || !isSectionBlocked('timesheets')),
      },
      {
        type: 'item',
        id: 'projects-projects',
        to: '/projects',
        title: 'Projects',
        fontIcon: 'bi-briefcase',
        visible: isPackEnabled('psa') && !isSectionBlocked('projects'),
      },
      {
        type: 'item',
        id: 'projects-tasks',
        to: '/tasks',
        title: 'Tasks',
        fontIcon: 'bi-check2-square',
        visible: isPackEnabled('psa') && !isSectionBlocked('tasks'),
      },
      // The "TimeSheet" wrapper group is flattened away — both timesheets are
      // top-level rows in NAV_CONFIG.
      {
        type: 'item',
        id: 'ts-my',
        to: '/tasks/timesheet',
        title: 'My Timesheet',
        fontIcon: 'bi-clock-history',
        visible: isPackEnabled('psa') && !isSectionBlocked('timesheets') && isSubsectionVisible('timesheets.my', hasPermission(uiControlResourceNameMapWithCamelCase.personalUnderAttendanceAndLeaves, permissionConstToUseWithHasPermission.readOthers)),
      },
      {
        type: 'item',
        id: 'ts-emp',
        to: '/tasks/employee-timesheet',
        title: 'Employees Timesheet',
        fontIcon: 'bi-clipboard-data',
        visible: isPackEnabled('psa') && !isSectionBlocked('timesheets') && isSubsectionVisible('timesheets.employees', hasPermission(uiControlResourceNameMapWithCamelCase.employeesUnderAttendanceAndLeaves, permissionConstToUseWithHasPermission.readOthers)),
      },

      // ── Purchase Department ────────────────────────────────────────────────
      // A deliberate PLACEHOLDER: it owns no routes yet, and sits between Project
      // and Finance so the department exists in the information architecture
      // before its modules do.
      //
      // `allowEmpty` is what makes it visible at all. useNavContainers drops any
      // container with no links, which is correct for every other section — an
      // application whose every module is permission-gated must vanish rather
      // than offer an empty shell. This flag is the narrow opt-out for a section
      // that is empty BY DESIGN rather than by permission, so that rule stays
      // intact for the sections it protects.
      {
        type: 'section',
        id: 'purchase-section',
        title: 'Purchase Department',
        visible: isPackEnabled('psa'),
        allowEmpty: true,
      },

      // ── Finance / Account Department ──────────────────────────────────────
      // Was a collapsible `sub` at the bottom of HR & People, so it rendered as a
      // labelled cluster inside that workspace. Loans, Reimbursements, Salary and
      // Increment are money, not people administration — and they have their own
      // `finance` permission section already, so the split follows a boundary the
      // authorization model draws anyway.
      //
      // Placed between Projects and Organization, as requested.
      //
      // The header repeats the group's `!isSectionBlocked('finance')` check: the
      // sidebar renders a section unless `visible === false`, so without it a user
      // without finance access would get a bare "Finance" heading over nothing.
      // (The workspace is safe either way — useNavContainers drops empty containers.)
      {
        type: 'section',
        id: 'finance-section',
        title: 'Finance/Account Department',
        // Billing has its own permission section, so the header must survive a user
        // who has Billing but not the rest of Finance.
        visible:
          (isPackEnabled('pay') && !isSectionBlocked('finance')) ||
          (isPackEnabled('psa') && !isSectionBlocked('billing')),
      },
      // Billing — a top-level ERP module in its own right, NOT a project sub-page.
      // A single flat entry by design: the module's own header tabs handle everything
      // below it, so the sidebar stays one level deep.
      {
        type: 'item',
        id: 'billing',
        to: '/billing',
        title: 'Billing',
        // Not `bi-receipt` — Reimbursements owns that; the long-receipt variant keeps
        // the two Finance rows distinguishable at a glance.
        fontIcon: 'bi-receipt-cutoff',
        visible: isPackEnabled('psa') && !isSectionBlocked('billing'),
      },
      // As `sub` children these rows carried no icon of their own and inherited the
      // group's glyph, which ModuleGrid does for cluster children only. Top-level
      // modules get no such fallback, so each names its own — otherwise all four
      // would render the generic folder placeholder.
      {
        type: 'item',
        id: 'fin-reimbursements',
        to: '/finance/reimbursements',
        title: 'Reimbursements',
        fontIcon: 'bi-receipt',
        visible: isPackEnabled('pay') && !isSectionBlocked('finance') && isSubsectionVisible('finance.reimbursements', hasPermission(uiControlResourceNameMapWithCamelCase.reimbursementsUnderFinance, permissionConstToUseWithHasPermission.readOthers)),
      },
      {
        type: 'item',
        id: 'fin-salary',
        to: '/finance/salary',
        title: 'Salary',
        fontIcon: 'bi-cash-coin',
        visible: isPackEnabled('pay') && !isSectionBlocked('finance') && isSubsectionVisible('finance.salary', hasPermission(uiControlResourceNameMapWithCamelCase.salaryUnderFinance, permissionConstToUseWithHasPermission.readOthers)),
      },
      {
        type: 'item',
        id: 'fin-increment',
        to: '/finance/increment',
        title: 'Increment',
        fontIcon: 'bi-graph-up-arrow',
        visible: isPackEnabled('pay') && !isSectionBlocked('finance') && isSubsectionVisible('finance.increment', hasPermission(uiControlResourceNameMapWithCamelCase.incrementUnderFinance, permissionConstToUseWithHasPermission.readOthers)),
      },
            {
        type: 'item',
        id: 'fin-loans',
        to: '/finance/loans',
        title: 'Loans',
        fontIcon: 'bi-cash-stack',
        visible: isPackEnabled('pay') && !isSectionBlocked('finance') && isSubsectionVisible('finance.loans', hasPermission(uiControlResourceNameMapWithCamelCase.loanUnderFinance, permissionConstToUseWithHasPermission.readOthers)),
      },

      // ── Organization ──────────────────────────────────────────────────────
      // Was a collapsible `sub` ("Organization") sitting at the bottom of the
      // Projects section, which made it a labelled CLUSTER inside the Projects
      // workspace (useWorkspaceApps splits a container's entries into flat modules
      // then grouped clusters). It is not a facet of Projects — it is org-wide
      // configuration — so it is promoted to a section, i.e. an application of its
      // own in the rail, the dock and the launcher, with its five pages as
      // top-level modules.
      //
      // Nothing about WHO may see these rows changed: the section header carries
      // the exact condition the `sub` did, and each row keeps its own check. The
      // header's OR matters for the sidebar specifically — AsideMenuMain renders a
      // section unless `visible === false`, so without it a user with none of these
      // permissions would get a bare "Organization" heading over nothing. (The
      // workspace is safe either way: useNavContainers drops empty containers.)
      {
        type: 'section',
        id: 'organization-section',
        title: 'Organization',
        visible: !isSectionBlocked('settings') && (anyChildGranted('settings') || hasPermission(uiControlResourceNameMapWithCamelCase.organizationProfileUnderCompany, permissionConstToUseWithHasPermission.readOthers) || hasPermission(uiControlResourceNameMapWithCamelCase.branchesUnderCompany, permissionConstToUseWithHasPermission.readOthers) || hasPermission(uiControlResourceNameMapWithCamelCase.departmentsUnderCompany, permissionConstToUseWithHasPermission.readOthers) || hasPermission(uiControlResourceNameMapWithCamelCase.designationUnderCompany, permissionConstToUseWithHasPermission.readOthers) || hasPermission(uiControlResourceNameMapWithCamelCase.mediaUnderCompany, permissionConstToUseWithHasPermission.readOthers)),
      },
      // As `sub` children these rows carried no icon and inherited the group's
      // glyph (ModuleGrid does that fallback for cluster children only). Top-level
      // modules get no such fallback, so each now names its own — otherwise all
      // five would render the generic folder placeholder.
      {
        type: 'item',
        id: 'org-profile',
        to: '/company/organization-profile',
        title: 'Organization Profile',
        fontIcon: 'bi-house-fill',
        visible: isSubsectionVisible('settings.profile', hasPermission(uiControlResourceNameMapWithCamelCase.organizationProfileUnderCompany, permissionConstToUseWithHasPermission.readOthers)),
      },
      {
        type: 'item',
        id: 'org-media',
        to: '/company/media',
        title: 'Media',
        fontIcon: 'bi-images',
        visible: isSubsectionVisible('settings.media', hasPermission(uiControlResourceNameMapWithCamelCase.mediaUnderCompany, permissionConstToUseWithHasPermission.readOthers)),
      },
      // Onboarding Docs moved to HR & People → Employees → Configure, alongside the
      // rest of the onboarding configuration. Listing it here as well would put the
      // same screen in two modules, which is the wandering this consolidation removes.
      // The route still resolves, so existing bookmarks keep working.
      {
        type: 'item',
        id: 'org-teams',
        to: '/tasks/calendar',
        title: 'Teams',
        fontIcon: 'bi-people',
        visible: isSubsectionVisible('settings.teams', hasPermission(uiControlResourceNameMapWithCamelCase.onboardingDocumentUnderCompany, permissionConstToUseWithHasPermission.readOthers)),
      },
      {
        type: 'item',
        id: 'org-emp-level',
        to: '/company/employee-level-teams',
        title: 'Employee-Level',
        fontIcon: 'bi-diagram-3',
        visible: isSubsectionVisible('settings.employeeLevel', hasPermission(uiControlResourceNameMapWithCamelCase.onboardingDocumentUnderCompany, permissionConstToUseWithHasPermission.readOthers)),
      },

      // ── App Settings ──────────────────────────────────────────────────────
      // Renamed from "Administration" to match NAV_CONFIG.
      {
        type: 'section',
        id: 'admin-section',
        title: 'App Settings',
        visible: tier != null || !isSectionBlocked('settings'),
      },
      // Stands in for NAV_CONFIG's "Access Control" group, which has no routes here.
      {
        type: 'item',
        id: 'admin-roles-permissions',
        to: '/admin/roles-permissions',
        title: 'Roles & Permissions',
        fontIcon: 'bi-shield-lock',
        visible: tier != null,
      },
      // Pack entitlements live on the platform console (tenant create / detail), not here.
      {
        type: 'item',
        id: 'admin-developer-mfa',
        to: '/admin/app-settings?area=developer-mfa',
        title: 'System PIN MFA',
        fontIcon: 'bi-shield-check',
        visible: isSubsectionVisible('settings.developerMfa'),
      },
      {
        type: 'item',
        id: 'admin-app-settings',
        to: '/admin/app-settings',
        title: 'Settings',
        fontIcon: 'bi-gear',
        visible: !isSectionBlocked('settings'),
      },
    ];

    return items;
  }, [intl, inboxCount, pendingApprovalsCount, capabilities, packs, orgName, rootOrgId, tier]);

  return menu;
}
