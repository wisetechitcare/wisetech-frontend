# Blue Tabs Migration Audit

25 Dec 2026, branch `feat/mustafa/tabs-migration`. **Status: approved and migrated the same day.** All 23 bars use the shared Tabs. The component was then renamed from `MaterialHeaderTab` to `ModuleTabBar`, and its last MUI code was removed. Later the same day the three `PageTabs` bars (rows 24 to 26) moved to `ModuleTabBar` too, and `PageTabs` was deleted. The signed-in screens still need a look by eye.

**Update, 28 Dec 2026:** phones use the same shared `blue` Tabs as desktop, with the phone look kept in Tailwind classes: icon beside the name when every tab fits on one line, otherwise icon above the name. The bar scrolls only when that does not fit either (Loans, Reimbursements, Recruitment). The separate phone bar and its width calculations are gone. The gradient lives only in `ModuleTabBar`, and `blue` has no background of its own.

The target is the shared [tabs.tsx](../../src/ds/ui/tabs.tsx) with `variant="blue"` (Storybook: _Navigation / Tabs_, the three Blue stories). The other tab bars of the app are in [TABS_COMPONENT_AUDIT.md](TABS_COMPONENT_AUDIT.md).

App (local): <http://localhost:5173>. Pages need a signed-in user. Replace `:taskId` and similar with a real record's id.

## 1. Summary

| | Bars | Status |
|---|---|---|
| Drawn by `ModuleTabBar` | 23 | Migrated |
| Drawn by `PageTabs` | 3 | Moved to `ModuleTabBar` afterwards |
| **Blue bars in the app** | **26** | |
| In the code, but no route opens it | 1 | Not counted |

**All 23 bars come from one component**, [ModuleTabBar.tsx](../../src/app/modules/common/components/ModuleTabBar.tsx). It used to draw MUI Tabs from 600px up. It now draws the shared Tabs there, and no screen file had to change. Phones kept a separate bar until 28 Dec 2026.

## 2. Blue bars migrated

- **App URL** is the screen's base path, then the last part of each tab's URL. Example: `/leads` with `files` is `/leads/files`. Some tabs show only with the right permission.
- **Current component** is the one before the migration, the same for every row: `MaterialHeaderTab` (MUI Tabs). The link is the screen that renders it.
- **Migration target** is the same for every row: shared `Tabs`, `variant="blue"`, inside `ModuleTabBar`.

| Sr. No. | Module / Screen | App URL | Current Tabs Component | Blue Variant Usage | Migration Target |
|---|---|---|---|---|---|
| 1 | Attendance: Personal | `/employee/attendance-and-leaves`: `overview`, `my-attendance`, `my-leaves`, `rules`, `faqs` | `MaterialHeaderTab` in [PersonalAttendanceView.tsx](../../src/app/pages/employee/PersonalAttendanceView.tsx) | Icon and label | `Tabs` `blue` |
| 2 | Attendance: Employees | `/employees/attendance-and-leaves`: `overview`, `individual`, `configure`, `faqs` | `MaterialHeaderTab` in [EmployeesAttendanceView.tsx](../../src/app/pages/employee/EmployeesAttendanceView.tsx) | Icon and label | `Tabs` `blue` |
| 3 | Employees | `/employees`: `employees`, `configure` | `MaterialHeaderTab` in [EmployeesList.tsx](../../src/app/pages/employee/EmployeesList.tsx) | Icon and label | `Tabs` `blue` |
| 4 | Calendar | `/employees/calendar`: `calendar`, `meetings`, `holidays`, `configure` | `MaterialHeaderTab` in [Calendar.tsx](../../src/app/pages/employee/calendar/Calendar.tsx) | Icon and label | `Tabs` `blue` |
| 5 | Meetings | `/employees/meetings`: `overview`, `all-meetings`, `agenda` (shown as "MOM"), `configure` | `MaterialHeaderTab` in [MeetingsMain.tsx](../../src/app/pages/employee/meetings/MeetingsMain.tsx) | Icon and label | `Tabs` `blue` |
| 6 | Leads | `/leads`: `overview`, `leads`, `files`, `configure` | `MaterialHeaderTab` in [LeadsMain.tsx](../../src/app/pages/employee/leads/LeadsMain.tsx) | Icon and label | `Tabs` `blue` |
| 7 | Projects | `/projects`: `overview`, `projects`, `map`, `configure` | `MaterialHeaderTab` in [ProjectsMain.tsx](../../src/app/pages/employee/projects/ProjectsMain.tsx) | Icon and label | `Tabs` `blue` |
| 8 | Companies | `/companies`: `overview`, `companies`, `map`, `configure` | `MaterialHeaderTab` in [CompaniesMain.tsx](../../src/app/pages/employee/companies/CompaniesMain.tsx) | Icon and label | `Tabs` `blue` |
| 9 | Contacts | `/contacts`: `overview`, `contacts`, `calendar`, `map`, `configure` | `MaterialHeaderTab` in [contactsNavbar.tsx](../../src/app/pages/employee/companies/contacts/contactsNavbar.tsx) | Icon and label | `Tabs` `blue` |
| 10 | Catalogue | `/catalogues` | `MaterialHeaderTab` in [CataloguesPage.tsx](../../src/app/pages/employee/catalogues/CataloguesPage.tsx) | One tab, icon and label | `Tabs` `blue` |
| 11 | Gift Management | `/gift-management`: `overview`, `people-groups`, `drives` (shown as "Gift Runs"), `configure` | `MaterialHeaderTab` in [CourtesyDeskMain.tsx](../../src/app/pages/employee/courtesy-desk/CourtesyDeskMain.tsx) | Icon and label; show/hide amounts button on the right | `Tabs` `blue` |
| 12 | Gift Management: people group and gift run pages | `/gift-management/groups/new`, `/gift-management/groups/:groupId`, `/gift-management/drives/:driveId` | `MaterialHeaderTab` in [GiftManagementTabBar.tsx](../../src/app/pages/employee/courtesy-desk/GiftManagementTabBar.tsx) | Icon and label; show/hide amounts button on gift runs | `Tabs` `blue` |
| 13 | Tasks | `/tasks`: `overview`, `tasks`, `configure` | `MaterialHeaderTab` in [TasksMain.tsx](../../src/app/pages/employee/tasks/TasksMain.tsx) | Icon and label | `Tabs` `blue` |
| 14 | Task details | `/tasks/:taskId` | `MaterialHeaderTab` in [TasksSectionBar.tsx](../../src/app/pages/employee/tasks/TasksSectionBar.tsx) | Icon and label | `Tabs` `blue` |
| 15 | Recruitment | `/recruitment`: `overview`, `roles`, `job-adverts`, `pipeline`, `candidates`, `import`, `archive`, `configure` | `MaterialHeaderTab` in [RecruitmentMain.tsx](../../src/app/pages/employee/recruitment/RecruitmentMain.tsx) | Icon and label; organization filter on the right | `Tabs` `blue` |
| 16 | Salary | `/finance/salary`: `my-salary`, `employee-payrolls`, `configure` | `MaterialHeaderTab` in [Salary.tsx](../../src/app/pages/employee/salary/Salary.tsx) | Icon and label; lock and show/hide buttons on the right | `Tabs` `blue` |
| 17 | Increment | `/finance/increment`: `my-increment`, `employee-increment` | `MaterialHeaderTab` in [Increment.tsx](../../src/app/pages/employee/increment/Increment.tsx) | Icon and label; lock button on the right | `Tabs` `blue` |
| 18 | Loans | `/finance/loans`: `personal-loans`, `personal-installments`, `overview`, `installments`, `search-employees`, `configure` | `MaterialHeaderTab` in [PersonalLoanMain.tsx](../../src/app/pages/employee/loans/personal/PersonalLoanMain.tsx) | Icon and label | `Tabs` `blue` |
| 19 | KPI report | `/employee/report/kpis`: `my-kpi`, `search-employees`, `leaderboard`, `configure` | `MaterialHeaderTab` in [PersonalKpiMain.tsx](../../src/app/pages/employee/kpis/personal/PersonalKpiMain.tsx) | Icon and label | `Tabs` `blue` |
| 20 | Organization Info (no menu link; opens by URL) | `/company/organization-info`: `rule`, `faqs` | `MaterialHeaderTab` in [OrganizationInfoProfileMain.tsx](../../src/app/pages/company/organizationInfo/OrganizationInfoProfileMain.tsx) | Icon and label | `Tabs` `blue` |
| 21 | My Team | `/my-team/overview`: `overview`, `individual` | `MaterialHeaderTab` in [my-team/Overview.tsx](../../src/app/pages/my-team/Overview.tsx) | Icon and label | `Tabs` `blue` |
| 22 | My Inbox (Approvals) | `/my-team/approvals`: `waiting-for-you`, `with-someone-else`, `finished` | `MaterialHeaderTab` in [my-team/Approvals/index.tsx](../../src/app/pages/my-team/Approvals/index.tsx) | Icon, label and count | `Tabs` `blue` |
| 23 | Delegations | `/my-team/delegations`: `my-delegations`, `delegated-to-me` | `MaterialHeaderTab` in [my-team/Delegations/index.tsx](../../src/app/pages/my-team/Delegations/index.tsx) | Icon and label | `Tabs` `blue` |

## 3. Blue bars moved afterwards

These were drawn by `PageTabs`, already on the shared Tabs, in one flat brand colour instead of the gradient. `ModuleTabBar` draws them now.

| Sr. No. | Module / Screen | App URL | Current Tabs Component | Blue Variant Usage | Migration Target |
|---|---|---|---|---|---|
| 24 | Billing | `/billing`: `tracker`, `payments`, `configure` | `PageTabs` in [BillingLayout.tsx](../../src/app/pages/billing/BillingLayout.tsx) | Flat blue; organization filter on the right | `ModuleTabBar` |
| 25 | Reimbursements | `/finance/reimbursements`: `my-reimbursements`, `reimbursement-details`, `search-employee`, `payment`, `configure` | `PageTabs` in [AdminAndEmployeeReimbursementViewer.tsx](../../src/app/pages/employee/reimbursement/AdminAndEmployeeReimbursementViewer.tsx) | Flat blue; count on Payment; show/hide amounts button | `ModuleTabBar` |
| 26 | Organization Profile | `/company/organization-profile`: `organizations` | `PageTabs` in [OrganizationProfileMain.tsx](../../src/app/pages/company/organization/OrganizationProfileMain.tsx) | Flat blue, one tab | `ModuleTabBar` |

**Left out:**

- [EmployeesLoanMain.tsx](../../src/app/pages/employee/loans/admin/EmployeesLoanMain.tsx) renders `ModuleTabBar`, but no route opens it.
- The wizard progress card and the dashboard announcement banner have the same gradient, but they are not tabs.
- Every other tab bar in the app is grey, white or underlined, so it is not the blue variant.

## 4. Compatibility

Checked in the code, and measured in the running app at 1280px, before and after.

**Stays the same:** bar height (52px), tab height (34px), icon size (23px), the gap between icon and label, the gradient, labels, icons, order, URLs, permissions, the sticky position, the buttons on the right, and which content is mounted. The arrow keys work in both. A selected tab that does not fit is scrolled into view. The `<` and `>` arrows still appear when the tabs do not fit.

**Changes that people will see:**

| | Before | Now |
|---|---|---|
| Selected and hovered tab | 8px corners | Fully rounded |
| Label | 13px | 14px |
| Selected fill | Switches at once | Switches at once (it slid until 28 Dec 2026) |
| Count | 11px | 12px |

The arrows were kept because of **Recruitment** and **Loans**. Their tabs need about 1020px and 1005px. A 1280px screen has about 1015px beside the open menu, and Recruitment also shows its organization filter there. Calendar, Meetings, Gift Management and My Inbox hide the arrows, as before.

**How each point was handled. The shared Tabs did not change:**

1. **Icons.** The `tabs` list takes icon components, but 22 of the 23 bars pass icon names such as `bi-gear`. So the bar composes `TabsList` and `TabsTrigger` with the existing `IconSlot`, which accepts both.
2. **Buttons on the right** (rows 11, 12, 15, 16, 17). The whole row paints the gradient; `blue` has no background. Otherwise a seam shows.
3. **Count** (row 22). The bar keeps its own count, which stops at "99+". The shared `count` has no limit.
4. **Panels.** The content stays where it was. `TabsContent` would set 14px text on every page.
5. **Tests.** `ModuleTabBar.test.tsx` checks icons, selection, counts, hidden tabs, live access changes, the button on the right, and that a selected tab past the edge is scrolled into view.
6. **Earlier plan.** `TABS_COMPONENT_AUDIT.md` and `FUTURE_ENHANCEMENTS.md` said these bars should move to `PageTabs`. The opposite was done, and both are updated.

## 5. Decisions

1. **The change is inside `ModuleTabBar`.** Putting `Tabs` into each of the 23 screens would copy the sticky bar, phone layout and permission handling 23 times, which `DRY.md` forbids.
2. **The three `PageTabs` bars use `ModuleTabBar` too**, so the app has one module bar. They were first left as they were.
3. ~~**Phones (under 600px) keep their bar**, with the icon above a short name.~~ Since 28 Dec 2026 phones (under 640px) keep this look on the shared Tabs, without the arrows; the icon-only layouts are gone.
4. **The visible changes in section 4 are accepted**, but the arrows stay: without them a mouse cannot easily reach the last Recruitment tabs.
