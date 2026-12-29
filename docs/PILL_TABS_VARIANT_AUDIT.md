# Pill Tabs Audit, Screen by Screen

28 Dec 2026, branch `feat/mustafa/tabs-migration`. Audit only: no screen, component, story or style was changed.

This covers pill-shaped tabs only. It is the reference for moving them to the `pill` variant of the shared Tabs, [`src/ds/ui/tabs.tsx`](../src/ds/ui/tabs.tsx). How to use that component is in [COMPONENT_USAGE.md](Cleaning-docs/COMPONENT_USAGE.md).

## Summary

**Final status, 28 December 2026: the migration is finished.** Every pill tab bar on a live screen draws the shared `pill`, except `PendingRequestsTable`, which is deferred.

| Group | Result |
|---|---|
| Detail pages (`UnderlineTabs`) | Migrated. The bar is still 48px tall. `UnderlineTabs` stays for the sticky bar, the faded edges, the selected tab kept in view and the buttons on the right, which the shared Tabs do not have |
| `AnalyticsTabs`, `ServiceCategoryTabs`, `TaskDetailPage` | Migrated |
| Period selectors | One list of options in `PeriodTabs`, also used by `ReimbursementPeriodBar`. None has an "All Time" tab any more; the views behind it are kept |
| Reimbursement Configure, Queue / History, gallery "Upload to" and "Choose cover" | Were already on the shared `pill`. Now they use its `tabs={...}` list |
| Other rows in A2 and A3 | Already on the shared `pill` and left as they are. The reason is in the last column of each row |
| `PendingRequestsTable` | Deferred. Not changed |

The rest of this document describes the screens as they were audited, before that work.

- 20 pill tab implementations are on live screens. 15 already draw the shared `pill`. **Five are hand-built.** One of them, `PendingRequestsTable`, is deferred (see E).
- The existing `pill` variant covers all five. No new variant is needed.
- The detail pages (`UnderlineTabs`) are close to `pill` but not the same: their bar is 48px tall, and `pill` is 36px. **The size needs a decision before that step starts.**
- Two faults were found in the hand-built bars:
  - On phones, the Services / Categories / Sub-Categories tabs cover their card's title and run past the card's edge.
  - In dark mode, the detail page tabs are too faint to meet the contrast standard.

## How this was checked

**The reference screenshots were not attached to the request.** The column "Differences from Reference SS" therefore compares each bar with the shared `pill` as it renders today. When the screenshots arrive, compare them with the measurements below first. If they match, the rest of this report stands.

| Check | Covers |
|---|---|
| Source code and routes read | Every row in this report |
| Real component drawn with sample data and measured, in light, dark and at phone width | Shared `pill`, `PeriodTabs`, `UnderlineTabs`, `AnalyticsTabs`, `ServiceCategoryTabs` |
| Seen on its own signed-in screen | None, because the app needs an account |

**The reference: shared `pill`, as measured**

| Part | Value |
|---|---|
| Bar | 36px tall, fully rounded, light grey, thin outline |
| Tab | 27px tall, fully rounded, 16px side padding, 14px text |
| Selected | Filled dark blue, bold white text. In dark mode, light blue with dark text |
| Not selected | Grey text, medium weight. Light blue tint on hover |
| Icon | 16px, before the label |
| Count | 20px round badge, 12px text, see-through tint of the text colour, hidden at 0 |
| Too many tabs | The bar scrolls sideways with the scrollbar hidden |

The shared Tabs had uncommitted changes from other work on 28 Dec. This report describes them with those changes.

## A. Screen-by-Screen Inventory

"Base UI" means Base UI through Animate UI, as in the rest of the kit. Every row was checked in its source code.

### A1. To migrate

| Screen / Module | App URL | Current Implementation | Shared / Custom | UI Library | Differences from Reference SS | Migration Target | Status |
|---|---|---|---|---|---|---|---|
| Project details (up to 13 tabs) and lead details | `/project/:id/*`, `/leads/:id/*` | `UnderlineTabs`, [EntityDetailPage.tsx:443](../src/app/pages/employee/entity/EntityDetailPage.tsx#L443). Icons, counts, sticky, eye button on the right | Custom | MUI `Box` | Bar 48px, not 36px. Tab 34px, not 27px. Text 13.5px. Selected count is white with a blue number. Own dark mode colours | `pill` | **Migrated** (28 December 2026). Still 48px |
| Company details (up to 10 tabs) | `/companies/:companyId/*` | `UnderlineTabs`, [AllCompaniesToggle.tsx:361](../src/app/pages/employee/companies/companies/components/AllCompaniesToggle.tsx#L361). Icons, add button on the right. "Audit" opens a side panel | Custom | MUI `Box` | Same as the row above | `pill` | **Migrated** (28 December 2026) |
| Contact details (up to 6 tabs) | `/contacts/:contactId/*` | `UnderlineTabs`, [ContactMainToggle.tsx:152](../src/app/pages/employee/companies/contacts/components/ContactMainToggle.tsx#L152). Icons. "Audit" opens a side panel | Custom | MUI `Box` | Same as the first row | `pill` | **Migrated** (28 December 2026) |
| Employee details (up to 13 tabs) | `/employees/:employeeId/*` | `UnderlineTabs`, [ShowEmployeeDetailsToggle.tsx:308](../src/app/pages/employee/ShowEmployeeDetailsToggle.tsx#L308). Icons, add button on the right | Custom | MUI `Box` | Same as the first row | `pill` | **Migrated** (28 December 2026) |
| Leads overview: Summary, Services & Insights, Sources, Location | `/leads/overview` | [AnalyticsTabs.tsx:77](../src/app/pages/dashboard/leadAnalytics/AnalyticsTabs.tsx#L77). Icons. Remembers the last tab | Custom | None (inline styles) | Rounded corners (12px), not a capsule. Bar 42px. White selected tab with a different text colour per tab. Icons only on phones. No dark mode | `pill` | **Migrated** (28 December 2026). Keeps its colour per tab and icons only on phones |
| Projects overview: Summary, Services & Insights, Teams, Location | `/projects/overview` | Same `AnalyticsTabs` | Custom | None (inline styles) | Same as the row above | `pill` | **Migrated** (28 December 2026) |
| Leads and Projects overview card: Services, Categories, Sub-Categories | `/leads/overview`, `/projects/overview` | [ServiceCategoryTabs.tsx:42](../src/app/pages/dashboard/leadAnalytics/ServiceCategoryTabs.tsx#L42). No icons or counts | Custom | None (inline styles) | Rounded corners (10px), not a capsule. Bar 37px. Text 12.5px. White selected tab. No dark mode. **Covers the card title on phones** | `pill` | **Migrated** (28 December 2026). The title is no longer covered |
| Dashboard, pending requests: Attendance, Leaves, Reimbursements | `/dashboard` | [PendingRequestsTable.tsx:849](../src/app/pages/dashboard/PendingRequestsTable.tsx#L849). Red dot when requests are waiting | Custom | None (inline styles) | Separate white pills, no bar behind them. Selected tab only has a darker border. Dot instead of a count. Wraps instead of scrolling. No dark mode | None for now | **Deferred** (28 December 2026) |
| Task details: Overview, Subtasks, Timesheet, Activity | `/tasks/:taskId` | [TaskDetailPage.tsx:444](../src/app/pages/employee/tasks/TaskDetailPage.tsx#L444). Icons, count on Subtasks, scrolls | Custom | MUI `Stack` with kit buttons | Separate buttons, no bar behind them. Tab 40px, not 27px. Text 13.5px. Selected tab has a colour gradient | `pill` with icons and `count` | **Migrated** (28 December 2026) |

### A2. Already on the shared `pill`: content tabs

| Screen / Module | App URL | Current Implementation | Shared / Custom | UI Library | Differences from Reference SS | Migration Target | Status |
|---|---|---|---|---|---|---|---|
| Reimbursement configure: Reimbursement Categories, Employee Limits, Question Topics | `/finance/reimbursements/configure` | [ReimbursementConfiguration.tsx:29](../src/app/pages/employee/reimbursement/views/admin/ReimbursementConfiguration.tsx#L29). Icons | Shared | Base UI | None. It has an extra scroll box that `pill` does not need | None | **Done** (28 December 2026). Uses the `tabs` list, and the extra scroll box is gone |
| Reimbursement payment: Queue, History | `/finance/reimbursements/payment` | [PaymentTab.tsx:330](../src/app/pages/employee/reimbursement/views/admin/PaymentTab.tsx#L330) | Shared | Base UI | Counts are text in the label, "Queue (3)" | None | **Done** (28 December 2026). Uses the `tabs` list |
| Meeting details on phones: Overview, Agenda, MoM, Report | `/employees/meetings/agenda` | [MeetingsAgendaHubTab.tsx:1554](../src/app/pages/employee/meetings/tabs/MeetingsAgendaHubTab.tsx#L1554) | Shared | Base UI | Full width, 8px side padding. Count is text in the label. No `aria-label` | None | Left as it is: full width, 8px side padding, and a different variant on desktop. Still needs an `aria-label` |
| Document editor below 1024px: Page, Settings | `/billing/documents/:id/edit`, `/project/:id/billing` (dialog), `/employees/meetings/agenda` (site report) | [DocumentEditor.tsx:377](../src/modules/document-editor/DocumentEditor.tsx#L377). Icons, red count of empty required fields | Shared | Base UI | Full width. Text 13px on phones, set with a one-off size that `AGENTS.md` does not allow | None | Left as it is: full width, one-off text size and a red count |

### A3. Already on the shared `pill`: view switchers, filters and form choices

These stay on Tabs by the decision of 24 Dec 2026.

| Screen / Module | App URL | Current Implementation | Shared / Custom | UI Library | Differences from Reference SS | Migration Target | Status |
|---|---|---|---|---|---|---|---|
| Calendars: Day, Week, Month, Year | `/employees/calendar/calendar`, `/employees/calendar/meetings`, `/employees/meetings/overview`, `/project/:id/meetings`, `/contacts/:contactId/meetings`, `/employees/:employeeId/meetings` | [event-calendar-toolbar.tsx:55](../src/ds/patterns/event-calendar-toolbar.tsx#L55) | Shared | Base UI | None | None | Left as it is: each tab has its own spoken name, which the `tabs` list cannot set |
| Project gallery: Project View, Site View | `/project/:id/gallery` | [MediaGalleryScreen.tsx:388](../src/app/modules/project-gallery/MediaGalleryScreen.tsx#L388). Icons, counts | Shared | Base UI | Count is a separate grey `Badge` that also shows 0 | None | Left as it is: its badge also shows 0 |
| Project gallery: media type; Grid, List | `/project/:id/gallery` | [MediaGalleryScreen.tsx:473](../src/app/modules/project-gallery/MediaGalleryScreen.tsx#L473), [:522](../src/app/modules/project-gallery/MediaGalleryScreen.tsx#L522). Icons on Grid and List | Shared | Base UI | Compact on purpose: 12px side padding, 2px around the tabs | None | Left as it is: compact size |
| Project gallery: upload target | `/project/:id/gallery` | [UploadPanel.tsx:266](../src/app/modules/project-gallery/UploadPanel.tsx#L266). Icons, disabled while locked | Shared | Base UI | None | None | **Done** (28 December 2026). Uses the `tabs` list |
| Project gallery: choose cover | `/project/:id/gallery` | [GalleryDialogs.tsx:272](../src/app/modules/project-gallery/GalleryDialogs.tsx#L272) | Shared | Base UI | Counts are text in the label | None | **Done** (28 December 2026). Uses the `tabs` list |
| Company catalogue: All, PDFs, Images; Grid, List | `/companies/:companyId/catalogue` | [CompanyCatalogue.tsx:681](../src/app/pages/employee/companies/companies/components/CompanyCatalogue.tsx#L681), [:700](../src/app/pages/employee/companies/companies/components/CompanyCatalogue.tsx#L700) | Shared | Base UI | Compact, same as the gallery | None | Left as it is: compact size |
| Project billing: deliverables filter | `/project/:id/billing` | [ProjectBillingToolbar.tsx:28](../src/app/pages/billing/project/ProjectBillingToolbar.tsx#L28). Counts | Shared | Base UI | Count is a separate grey `Badge` | None | Left as it is: its badge also shows 0 |
| Project billing: All, Proforma, Payments, Tax invoice | `/project/:id/billing` | [BillPath.tsx:255](../src/app/pages/billing/project/BillPath.tsx#L255) | Shared | Base UI | None. Full width when the space is narrow | None | Left as it is: full width when the space is narrow |
| Project billing dialog: Bill a total, Pick stages | `/project/:id/billing` | [BillDialogs.tsx:362](../src/app/pages/billing/project/BillDialogs.tsx#L362) | Shared | Base UI | Full width, two equal tabs | None | Left as it is: full width, two equal tabs |
| Document editor: setting choices | `/billing/documents/:id/edit`, `/project/:id/billing` (dialog), `/employees/meetings/agenda` (site report) | [controls.tsx:43](../src/modules/document-editor/controls.tsx#L43) | Shared | Base UI | Full width, 12px text, 8px side padding, to fit a narrow side panel | None | Left as it is: full width with smaller text and padding |

### A4. Already on the shared `pill`: period and value selectors

Every row uses [`PeriodTabs`](../src/app/modules/common/components/PeriodTabs.tsx), a thin layer on the shared `pill`. It differs from the reference in one way: 12px side padding instead of 16px. It has no icons or counts.

| Screen / Module | App URL | Current Implementation | Shared / Custom | UI Library | Differences from Reference SS | Migration Target | Status |
|---|---|---|---|---|---|---|---|
| Reimbursements: Monthly, Yearly | `/finance/reimbursements/my-reimbursements`, `/finance/reimbursements/search-employee`, `/employees/:employeeId/reimbursements` | [ReimbursementPeriodBar.tsx:39](../src/app/pages/employee/reimbursement/components/ReimbursementPeriodBar.tsx#L39) | Shared | Base UI | 12px side padding | `PeriodTabs` | **Migrated** (28 December 2026) |
| Company and contact analytics: Number, Amount | `/companies/:companyId/lead-reference`, `/companies/:companyId/references`, `/companies/:companyId/projects`, `/contacts/:contactId/lead-reference`, `/contacts/:contactId/company-references`, `/contacts/:contactId/projects` | [AnalyticsTab.tsx:126](../src/app/modules/common/components/AnalyticsTab.tsx#L126) | Shared | Base UI | 12px side padding | None | Audited. Done |
| Period filter on overview pages (also on the six pages above) | `/employees/attendance-and-leaves/overview`, `/my-team/overview/overview`, `/leads/overview`, `/recruitment/overview`, `/tasks/overview` | [PeriodFilter.tsx:254](../src/app/modules/common/components/PeriodFilter.tsx#L254) | Shared | Base UI | 12px side padding | None | Audited. Done |
| Leads and Projects tables: Daily to Custom | `/leads/leads`, `/projects/projects` | [LeadNewLead.tsx](../src/app/pages/employee/leads/lead/LeadNewLead.tsx), [ProjectTablePage.tsx](../src/app/pages/employee/projects/table/ProjectTablePage.tsx) | Shared | Base UI | 12px side padding | None | **Done** (28 December 2026). They use `PeriodTabs` directly; the `TimePeriodSelector` wrapper is deleted |
| Leads overview: Number, Amount | `/leads/overview` | [LeadsOverviewToggle.tsx:223](../src/app/pages/employee/leads/overview/components/LeadsOverviewToggle.tsx#L223) | Shared | Base UI | 12px side padding | None | Audited. Done |
| Projects overview: period; Number, Amount | `/projects/overview` | [ProjectOverview.tsx:374](../src/app/pages/employee/projects/overview/ProjectOverview.tsx#L374), [:464](../src/app/pages/employee/projects/overview/ProjectOverview.tsx#L464) | Shared | Base UI | 12px side padding | None | Audited. Done |
| Dashboard leaderboard: period | `/dashboard` | [DashboardLeaderboard.tsx:198](../src/app/pages/dashboard/DashboardLeaderboard.tsx#L198) | Shared | Base UI | 12px side padding | None | Audited. Done |
| KPI: period | `/dashboard`, `/employee/report/kpis/my-kpi`, `/employee/report/kpis/search-employees`, `/employees/:employeeId/kpi` | [KpiGraphicalToggle.tsx:248](../src/app/pages/employee/kpis/personal/views/my-kpi/KpiGraphicalToggle.tsx#L248) | Shared | Base UI | 12px side padding | None | Audited. Done |
| KPI leaderboard: period | `/employee/report/kpis/leaderboard` | [MaterialToggleLeaderboard.tsx:212](../src/app/pages/employee/kpis/MaterialToggleLeaderboard.tsx#L212) | Shared | Base UI | 12px side padding | None | Audited. Done |
| Attendance: period | `/employee/attendance-and-leaves/my-attendance`, `/employees/attendance-and-leaves/individual`, `/my-team/overview/individual`, `/employees/:employeeId/attendance` | [AttendanceGraphicalToggle.tsx:278](../src/app/pages/employee/attendance/personal/views/my-attendance/AttendanceGraphicalToggle.tsx#L278) | Shared | Base UI | 12px side padding. A dropdown replaces the tabs on phones | None | Audited. Done |
| Contacts calendar: All, Birthdays, Anniversaries | `/contacts/calendar` | [CalenderToggle.tsx:236](../src/app/pages/employee/companies/calender/component/CalenderToggle.tsx#L236) | Shared | Base UI | 12px side padding | None | Audited. Done |
| Increment: period | `/finance/increment/my-increment`, `/finance/increment/employee-increment`, `/employees/:employeeId/increment` | [IncrementView.tsx](../src/app/pages/employee/increment/IncrementView.tsx) | None any more | None | Only "Yearly" was left after "All Time" went, so the bar is removed | None | **Removed** (28 December 2026). Old `?view=alltime` links open the yearly view |
| Reimbursement details: period | `/finance/reimbursements/reimbursement-details` | [AllEmployee.tsx:406](../src/app/pages/employee/reimbursement/views/admin/AllEmployee.tsx#L406) | Shared | Base UI | 12px side padding | None | Audited. Done |
| Reimbursement payment: period | `/finance/reimbursements/payment` | [PaymentTab.tsx:337](../src/app/pages/employee/reimbursement/views/admin/PaymentTab.tsx#L337) | Shared | Base UI | 12px side padding | None | Audited. Done |
| Employee payrolls: period | `/finance/salary/employee-payrolls` | [SalaryPeriodToolbar.tsx:56](../src/app/pages/employee/salary/components/SalaryPeriodToolbar.tsx#L56) | Shared | Base UI | 12px side padding | None | Audited. Done |
| Salary report: period | `/finance/salary/my-salary`, `/finance/salary/employee-payrolls` (one employee's salary), `/employees/:employeeId/salary` | [SalaryReportToggle.tsx:103](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/SalaryReportToggle.tsx#L103) | Shared | Base UI | 12px side padding | None | Audited. Done |
| Timesheet: period | `/tasks/timesheet`, `/tasks/employee-timesheet`, `/employees/:employeeId/timesheets` | [MyTimeSheetToggle.tsx:229](../src/app/pages/employee/timesheet/mytimesheet/component/MyTimeSheetToggle.tsx#L229) | Shared | Base UI | 12px side padding. It has an extra scroll box that `pill` does not need | None | Audited. Small clean-up |

### A5. Unclear: pill-shaped, but not clearly tabs

None of these is in the migration. They filter or change what is already on the page, and the decision of 24 Dec 2026 keeps the design of filters and separate buttons.

| Control | Where | What it is | Why it is unclear |
|---|---|---|---|
| Leave types: branch, [LeaveTypesBalanceModal.tsx:236](../src/app/pages/employee/attendance/AttendanceConfig/component/LeaveTypesBalanceModal.tsx#L236) | Dialog on `/employees/attendance-and-leaves/configure` | A hand-built capsule with a filled blue selected pill, like `pill` | It is announced as tabs, but it filters the leave types by branch |
| Notifications, [Notifications.tsx:158](../src/app/pages/employee/notifications/Notifications.tsx#L158) | `/employees/notifications` | Seven separate pill buttons | Most filter the list, but "Tasks" and "Preferences" open another panel |
| Search result type, [SearchResultsPage.tsx:113](../src/app/pages/employee/search/SearchResultsPage.tsx#L113) and [GlobalSearch.tsx:371](../src/app/modules/common/components/GlobalSearch/GlobalSearch.tsx#L371) | `/search-results` and the search box in the header | Separate pill buttons, with counts on the results page | The code calls it a tab, but it filters one list |
| Unread filter, [NotificationFilters.tsx:43](../src/components/notifications/components/NotificationFilters.tsx#L43) | Notification panel, on every page | Rounded grey bar with a white selected option, like `AnalyticsTabs` | It filters one list |
| Inquiry or Received value, Compact or Digits, such as [MonthlyLeadsChart.tsx:448](../src/app/pages/employee/leads/overview/components/charts/MonthlyLeadsChart.tsx#L448) | Charts on `/leads/overview` | Two pill buttons in a capsule | It changes the value a chart shows. A separate decision on these is already open, so they are left to it |

### A6. Checked and left out

| Item | Reason |
|---|---|
| File details, Salary Master history, person picker, My Profile, Platform console | Underlined, not pill-shaped |
| Employee App Settings | A vertical list, not pill-shaped |
| Manager handover filter, attendance configuration scope | Boxes with small corners (6 to 8px), and they are filters |
| Fiscal year picker, Start and End | Part of date entry, not tabs |
| Billing trackers, `YearlyGrowthChart`, `RemindersTable`, `DomainApprovalQueue`, `TaskTimesheet`, `MediaGalleryPrototype` | Pill-shaped, but not shown on any live screen |

## B. Pill Variant Classification

Five looks are in use. Only the first is the target.

| Look | Implementation | Screens |
|---|---|---|
| 1. Shared `pill` | 15 files, listed in A2 to A4 | All rows in A2 to A4 |
| 2. Tall capsule | `UnderlineTabs` | Project, lead, company, contact and employee details |
| 3. White tab on a grey rounded bar | `AnalyticsTabs`, `ServiceCategoryTabs` | Leads overview, Projects overview |
| 4. Separate outlined pills | `PendingRequestsTable` | Dashboard |
| 5. Separate filled buttons | `TaskDetailPage` | Task details |

**Active and inactive states**

| Look | Active | Inactive |
|---|---|---|
| 1. Shared `pill` | Filled dark blue, bold white text | Grey text; blue tint on hover |
| 2. Tall capsule | Same colours in light mode, with a small shadow | Same as 1 |
| 3. White on grey | White fill, small shadow, dark or coloured text | Grey text; no hover style |
| 4. Outlined pills | Darker, slightly thicker border. Fill and text do not change | White fill, black text, light border |
| 5. Filled buttons | Blue gradient, bold white text | Dark text, no fill |

**Icons and counts**

| Look | Icons | Counts |
|---|---|---|
| 1. Shared `pill` | Supported | Built in, but no screen uses it yet. Screens show counts in three other ways: a grey badge, a red badge, or text in the label |
| 2. Tall capsule | On every tab | Round badge, on lead and project details only |
| 3. White on grey | `AnalyticsTabs` only | None |
| 4. Outlined pills | None | A red dot without a number |
| 5. Filled buttons | On every tab | Round badge, on Subtasks only |

**Responsive and scrolling behaviour**

| Look | On a narrow screen |
|---|---|
| 1. Shared `pill` | Scrolls sideways. It does not bring the selected tab into view by itself |
| 2. Tall capsule | Scrolls sideways, fades the cut-off edge and brings the selected tab into view |
| 3. White on grey | `AnalyticsTabs` shows only icons, except for the selected tab. `ServiceCategoryTabs` can scroll, but its card never lets it shrink, so it covers the title instead |
| 4. Outlined pills | Wraps to a second line |
| 5. Filled buttons | Scrolls sideways |

**Visual inconsistencies**

- Five heights for the same job: 36, 37, 40, 42 and 48px.
- Text sizes from 12.5 to 14px.
- The selected tab is blue on some screens, and white or only outlined on others.
- `AnalyticsTabs`, `ServiceCategoryTabs` and `PendingRequestsTable` keep their light colours in dark mode.

**Text contrast, measured.** 4.5 or more is required.

| Look | Light: other / selected | Dark: other / selected |
|---|---|---|
| Shared `pill` | 5.20 / 9.91 | 6.92 / 7.59 |
| `UnderlineTabs` | 5.20 / 10.36 | **4.36 / 3.28** |
| `AnalyticsTabs` | **4.23** / 10.36 | **4.23** / 10.36 |
| `ServiceCategoryTabs` | **4.34** / 17.85 | **4.34** / 17.85 |

Bold figures fail. The selected `AnalyticsTabs` figure uses its default blue; its real screens use a different colour for each tab, which was not measured. Moving to `pill` fixes all the failures.

## C. Duplicate Implementations

**Duplicate custom tab components**

| Component | What it repeats | Reuse instead |
|---|---|---|
| [`UnderlineTabs`](../src/app/modules/common/components/ui/patterns.tsx#L635) | The look of `pill`, with its own colours and sizes | Shared `pill` inside it |
| `AnalyticsTabs` and `ServiceCategoryTabs` | Each other's white-on-grey look | Shared `pill` |
| `PendingRequestsTable` | The same button, written three times | Shared `pill` |
| `TaskDetailPage` | Tab behaviour, added to plain buttons | Shared `pill` |
| `ReimbursementPeriodBar` | `PeriodTabs` | `PeriodTabs` |

**Repeated styles**

- `BAR_TAB = "px-3 py-1"` is written in both [MediaGalleryScreen.tsx:69](../src/app/modules/project-gallery/MediaGalleryScreen.tsx#L69) and [CompanyCatalogue.tsx:74](../src/app/pages/employee/companies/companies/components/CompanyCatalogue.tsx#L74).
- `ReimbursementConfiguration` and `MyTimeSheetToggle` add a scroll box around tabs that already scroll.
- Eleven files still use `ToggleList`, the old name of `TabsList`. Nine of them are on live screens.

**Unnecessary UI library use:** `UnderlineTabs` and `TaskDetailPage` build their tabs with MUI layout components. No pill tabs use MUI `Tabs` or Bootstrap.

**Existing shared components to reuse:** `Tabs` with `variant="pill"`, and `PeriodTabs` where it is already used.

**Keyboard:** none of the five hand-built bars supports the arrow keys. The shared Tabs do.

## D. Migration Mapping

Every row goes to the existing `pill` variant, with no change to the shared Tabs.

| Existing | What people will notice | What must keep working |
|---|---|---|
| `UnderlineTabs` | Depends on the size decision below. The selected count and the dark mode colours change either way | Sticky bar, faded edges, selected tab brought into view, buttons on the right, and "Audit" opening a side panel without becoming the selected tab. It has a test |
| `AnalyticsTabs` | Capsule bar with a blue selected tab. One colour instead of one per tab. On phones the labels stay and the bar scrolls | The last tab is remembered. The bar is placed in the toolbar at the top of both overview pages. Tabs without content stay hidden |
| `ServiceCategoryTabs` | Capsule bar with a blue selected tab. On phones the title is readable again, once the card header is fixed (see below) | Each tab's chart click-through |
| `PendingRequestsTable` | Capsule bar with a blue selected tab. A number instead of the red dot | The three request lists |
| `TaskDetailPage` | A bar appears behind the tabs, and they get smaller | Icons and the Subtasks count |
| `ReimbursementPeriodBar` | Each tab gets 8px narrower | Its month and year controls |

**Changing the tabs alone will not fix the phone fault in `ServiceCategoryTabs`.** The card header, [AnalyticsCard.tsx:97](../src/app/pages/dashboard/leadAnalytics/AnalyticsCard.tsx#L97), does not let its right side shrink or wrap. Other analytics charts use the same card, so check them when changing it.

## E. Migration Priority

The order follows the one already agreed in [FUTURE_ENHANCEMENTS.md](FUTURE_ENHANCEMENTS.md).

| Order | Screen | Work | Effort | Needs first |
|---|---|---|---|---|
| Done | Project and lead details, then company, contact and employee details | `UnderlineTabs`: one shared file | Medium | Nothing. It keeps its 48px |
| Deferred | Dashboard | `PendingRequestsTable`. `pill` would change its look, and on a 360px phone the bar scrolls sideways and hides the Reimbursements dot | Low | A new decision |
| Done | Leads overview and Projects overview | `ServiceCategoryTabs` and its card header, then `AnalyticsTabs` | Medium | Nothing |
| Done | Task details | `TaskDetailPage` | Low | Nothing |
| Optional | Screens marked "Small clean-up" | The second `BAR_TAB`, one extra scroll box (`MyTimeSheetToggle`), the missing `aria-label`, the one-off text size, one old comment | Low | Nothing |
| Optional | The ten files that use the old name | `ToggleList` to `TabsList`. Nothing changes on screen | Low | Nothing |

`UnderlineTabs`, `PeriodTabs`, `AnalyticsTabs` and `TaskDetailPage` each have a small test.

## F. Summary

| Measure | Count |
|---|---|
| Screens audited: distinct addresses in A1 to A4 | 56 |
| Pill tab implementations on live screens | 20 |
| Already on the shared `pill` | 15 |
| Requiring migration | 5, one of them deferred |
| Addresses affected by the migration | 9 |
| Duplicates: custom tab components to replace | 5 |
| Duplicates: other (`ReimbursementPeriodBar`, `BAR_TAB`) | 2 |
| Unclear controls, left out | 5 |

An implementation is one file that draws the tabs. `PeriodTabs` counts once, although 18 files use it. A detail page such as `/project/:id/*` counts as one address, and its inner pages count only where they have pill tabs of their own.

**Still open**

1. **A new look for the dashboard's `PendingRequestsTable`**, if it is ever to be migrated.
2. **The two optional clean-ups in section E.** Neither changes anything on screen.
