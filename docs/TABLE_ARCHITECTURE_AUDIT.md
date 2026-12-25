# Table Architecture Audit

**Date:** 2026-12-22 · **Scope:** `wisetech-frontend`, branch `codebase-revamp` at commit `9e2f12b4` · **Status:** audit only, nothing was changed. Waiting for approval before any implementation.

## 1. Executive Summary

Most of the standardisation on the Shadcn Table is already done. Of the 124 tables in the product, 107 (86%) use the design system's table components, and 17 tables in 14 files still have to move. Nothing new has to be built or installed for this.

| Measure | Count |
|---|---|
| Tables in the product | 124 |
| Already on the Shadcn Table | 107 (98 `DataTable`, 8 direct shadcn `Table`, 1 `TreeTable`) |
| **Tables to migrate** | **17, in 14 files, on 13 pages** |
| Pages with at least one table | 50 |
| Unused tables that can be deleted | 20, in 18 files |

The findings that matter most:

1. **The Tasks list probably hides tasks.** A global style left over from the old table library hides the page controls on the task list, so only the first 25 tasks can be reached (section 15).
2. **Failed loads look like empty tables.** 48 of the 98 `DataTable`s show a loading state but never an error state.
3. **Our own rule needs a decision.** The handbook allows only `DataTable`, yet 8 good screens use the plain shadcn `Table`, and most of the remaining 17 fit it better. Section 12 has the proposed wording.
4. **One old table library can go.** `react-table` v7 is used only by a Metronic demo page.

## 2. Audit Objectives

- Find every table in the application and record how it is built.
- Show what is shared, what is written per feature and what is duplicated.
- List the table libraries and say which stay.
- Define what "standardised on the Shadcn Table" means here, and the work left to reach it.

## 3. Audit Scope & Methodology

**How this was checked.** A script read the source with the TypeScript parser, found every element that renders a table, and followed each one from its component to a route. A component counts as live only if something reachable from the app's routes renders it. An import alone is not enough. Table files outside the kit were then read to confirm their features.

**What counts as one table.** One place in live code where a table is written. A shared table component is counted where a feature uses it, not again inside itself.

| Term | Meaning | Count |
|---|---|---|
| Table | A table written in product code | 124 |
| Component | A component that contains one or more of those tables | 117 |
| Rendered usage | A place in the code where one of those components is rendered; a table in a component used three times counts three times | 153 |
| Page | A different routed page. Tabs and dialogs belong to their page. Lead details and Project details are one page, because they share one component | 50 |

**Counted separately, not in the 124:** the Metronic demo (24 tables), code nothing reaches (26 tables), stories and tests.

**Not counted as tables:** calendars and date pickers, PDF documents built with `@react-pdf/renderer`, and table-like layouts built from plain `div`s (listed in section 8).

**Not verified.** The app and Storybook were not run and no tests were needed. Anything about how a screen looks or behaves comes from reading the code.

## 4. Current Table Architecture

The kit has two layers. They work together and do not compete.

| Layer | What it does | Where |
|---|---|---|
| Shadcn `Table` | Look and markup: header, rows, cells, footer, horizontal scroll | [table.tsx](../src/ds/ui/table.tsx) |
| TanStack Table v9 | Logic only: sorting, filtering, grouping, paging, selection. It draws nothing | Used inside `DataTable` |
| `DataTable` | Joins the two, and adds search, tools, states and phone cards | [data-table.tsx](../src/ds/patterns/data-table.tsx) |

So a screen that uses `DataTable` is already on the Shadcn Table. Removing TanStack Table would mean writing its logic by hand.

Outside the kit, three older ways of building a table remain:

| Way | Tables | Files |
|---|---|---|
| Native `<table>` (some with Bootstrap classes) | 11 | 8 |
| MUI `Table` | 4 | 4 |
| MUI `Box` drawn as a table | 2 | 2 |

Material React Table was removed on 2026-11-26.

## 5. Existing Shared Table Components

| Component | File | Use it for | Used by | Story |
|---|---|---|---|---|
| `DataTable` | [data-table.tsx](../src/ds/patterns/data-table.tsx) | Any list of records | 98 tables | `Patterns/Data Table` |
| `Table` and its parts | [table.tsx](../src/ds/ui/table.tsx) | Small, fixed, nested or editable tables | 8 tables | `Components/Table` |
| `TreeTable` | [tree-table.tsx](../src/ds/patterns/tree-table.tsx) | Hierarchies | 1 table | `Patterns/Tree Table` |

Helpers to reuse with `DataTable`:

| Helper | File | What it does |
|---|---|---|
| `DataTableExport` | [data-table-export.tsx](../src/ds/patterns/data-table-export.tsx) | Export button |
| `dateColumn`, `textColumn`, `actionsColumn` | [columns.tsx](../src/app/modules/common/components/table/columns.tsx) | Ready-made columns |
| `dateSort` | [dateSort.ts](../src/app/modules/common/components/table/dateSort.ts) | Sorts date columns correctly |
| `usePermittedRows` | [usePermittedRows.ts](../src/app/modules/common/components/table/usePermittedRows.ts) | Shows only the rows a person may see |

**Built into every `DataTable`** (called "Standard" in the inventory): sorting, search, column filters, show, hide, reorder, resize and pin columns, row density, full screen, paging (10, 25, 50, 100), loading skeleton, empty state and error state with Retry.

What the 98 live `DataTable`s switch on:

| Feature | DataTables using it |
|---|---|
| Remembers layout, search and sort (`stateKey`) | 94 |
| Loading state (`loading`) | 51 |
| Error state (`error`) | 3 |
| Own toolbar content (`toolbar`) | 34 |
| Row click | 32 |
| Row colours (`rowTone`) | 22 |
| Row selection (`selectable`) | 12 |
| Phone cards (`renderCard`) | 11 |
| Virtual rows (`virtualized`) | 11 |
| Own empty state (`empty`) | 9 |
| Preset filters (`filters`) | 7 |
| Server paging (`rowCount`) | 6 |
| Expandable row details (`renderDetail`) | 2 |
| Drag to reorder rows (`rowReorder`) | 0 |
| Export (`DataTableExport` in the same file) | 31 |
| Tool strip turned off (`tools={false}`) | 17 |

## 6. Table Library & Dependency Analysis

Checked in `package.json` and the lockfile.

| Library | Version (declared / installed) | Where it is used | Decision |
|---|---|---|---|
| `@tanstack/react-table` | 9.3.1 / 9.3.1 | 2 kit files, plus 2 app files that import a type | **Keep.** Logic behind 98 tables |
| `@tanstack/react-virtual` | ^3.14.22 / 3.14.22 | `data-table.tsx`, for long lists | **Keep** |
| `react-table` (v7) and `@types/react-table` | ^7.7.0 / 7.8.0 and ^7.7.9 / 7.7.20 | 6 files of the Metronic user-management demo | **Remove** once the demo is deleted |
| `@mui/material` (`Table`, `Box`) | ^5.16.7 | 6 live tables, 2 unused ones | Stop using it for tables. The package stays: 367 files import it |
| `react-bootstrap` (`Table`) | ^2.10.9 | 0 live tables, 4 unused ones | Delete the unused files. The package stays: 21 files import it |
| `jspdf-autotable` | ^5.0.8 / 5.0.8 | PDF export of gift runs | **Keep.** It writes PDFs, not screens |
| `react-window` | ^1.8.10 / 1.8.11 | `WtSelect`, `NotificationList` | Not a table library here. Out of scope |

Not installed: Material React Table, MUI X DataGrid, AG Grid, react-data-table-component. The ESLint rule `wisetech/no-legacy-ui` already blocks new use of the old libraries.

No other table library is needed.

## 7. Complete Table Inventory

All 125 live tables outside the Metronic widget page: 124 in the product and 1 in the demo.

How to read it:

- **Target** is the Shadcn Table for every row. The Migration column says which form of it to use.
- **Shared component path**: `DataTable` is `src/ds/patterns/data-table.tsx`, shadcn `Table` is `src/ds/ui/table.tsx`, `TreeTable` is `src/ds/patterns/tree-table.tsx`.
- **Standard** means the built-in features listed in section 5.
- **Duplicate** gives the group number from section 10.

### Dashboard (5)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Employees on Leave | Dashboard (`/dashboard`) | `DashboardDailyAttendanceOverview` [DashboardDailyAttendanceOverview.tsx:723](../src/app/pages/dashboard/DashboardDailyAttendanceOverview.tsx#L723) | DataTable | Yes | Standard + no tool strip | One page | No | No |  |
| 2 | Dashboard Tasks | Dashboard (`/dashboard`) | `DashboardTasks` [DashboardTasks.tsx:467](../src/app/pages/dashboard/DashboardTasks.tsx#L467) | DataTable | Yes | Standard + row colours | One page | Yes (group 1) | No |  |
| 3 | Pending Attendance Requests | Dashboard (`/dashboard`) | `PendingRequestsTable` [PendingRequestsTable.tsx:936](../src/app/pages/dashboard/PendingRequestsTable.tsx#L936) | DataTable | Yes | Standard + virtual rows, no tool strip | One page | Potential (group 10) | No |  |
| 4 | Pending Leave Requests | Dashboard (`/dashboard`) | `PendingRequestsTable` [PendingRequestsTable.tsx:955](../src/app/pages/dashboard/PendingRequestsTable.tsx#L955) | DataTable | Yes | Standard + virtual rows, no tool strip | One page | Potential (group 11) | No |  |
| 5 | Pending Reimbursement Batches | Dashboard (`/dashboard`) | `PendingRequestsTable` [PendingRequestsTable.tsx:974](../src/app/pages/dashboard/PendingRequestsTable.tsx#L974) | DataTable | Yes | Standard + row click, no tool strip | One page | No | No |  |

### Platform (3)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 6 | Platform Operators | Platform home (`/platform`) | `PlatformHomePage` [PlatformHomePage.tsx:441](../src/app/modules/platform/PlatformHomePage.tsx#L441) | DataTable | Yes | Standard + layout not remembered | One page | No | No |  |
| 7 | Support Sessions | Platform support (`/platform/support`) | `PlatformSupportPage` [PlatformSupportPage.tsx:391](../src/app/modules/platform/PlatformSupportPage.tsx#L391) | DataTable | Yes | Standard + layout not remembered | One page | No | No |  |
| 8 | Customer Tenants | Platform tenants (`/platform/tenants`) | `PlatformTenantsPage` [PlatformTenantsPage.tsx:197](../src/app/modules/platform/PlatformTenantsPage.tsx#L197) | DataTable | Yes | Standard + row click, layout not remembered | One page | No | No |  |

### Billing (3)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 9 | Billing Tracker | Billing tracker (`/billing/tracker`) | `BillingTrackerPage` [BillingTrackerPage.tsx:537](../src/app/pages/billing/billing-tracker/BillingTrackerPage.tsx#L537) | DataTable | Yes | Standard + server paging, virtual rows, row click, row colours | One page | No | No |  |
| 10 | Bill Invoice Tracker | Bill invoice tracker (`/billing/payments`) | `BillInvoiceTrackerPage` [BillInvoiceTrackerPage.tsx:125](../src/app/pages/billing/invoice-tracker/BillInvoiceTrackerPage.tsx#L125) | DataTable | Yes | Standard + row click, row colours | One page | No | No |  |
| 11 | Project billing stages | Lead / Project details (`/leads/:id/*, /project/:id/*`) | `ProjectBillingTree` [ProjectBillingTree.tsx:146](../src/app/pages/billing/project/ProjectBillingTree.tsx#L146) | shadcn Table | Yes | Expandable rows | One page | No | No | Rows come from `StageTable.tsx` |

### Attendance and leave (9)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 12 | Attendance Report | My attendance and leaves (`/employee/attendance-and-leaves/*`)<br>Employees attendance and leaves (`/employees/attendance-and-leaves/*`)<br>My Team overview (`/my-team/overview/*`)<br>Employee details (`/employees/:employeeId/*`) | `StatisticsTable` [Graphs.tsx:1800](../src/app/modules/common/components/Graphs.tsx#L1800) | DataTable | Yes | Standard + row colours, own toolbar, export | Rendered in 5 places, 4 pages | Potential (group 10) | No |  |
| 13 | Attendance Requests | My attendance and leaves (`/employee/attendance-and-leaves/*`)<br>Employees attendance and leaves (`/employees/attendance-and-leaves/*`)<br>My Team overview (`/my-team/overview/*`)<br>Employee details (`/employees/:employeeId/*`) | `ReportsTable` [Graphs.tsx:2293](../src/app/modules/common/components/Graphs.tsx#L2293) | DataTable | Yes | Standard + own toolbar, export | Rendered in 5 places, 4 pages | Potential (group 10) | No |  |
| 14 | All Leave Requests | Employees attendance and leaves (`/employees/attendance-and-leaves/*`)<br>My Team overview (`/my-team/overview/*`) | `AllLeaveRequest` [AllLeaveRequest.tsx:402](../src/app/pages/employee/attendance/admin/views/overview/AllLeaveRequest.tsx#L402) | DataTable | Yes | Standard + server paging | 1 place, 2 pages | Potential (group 11) | No |  |
| 15 | Daily Attendance | Employees attendance and leaves (`/employees/attendance-and-leaves/*`)<br>My Team overview (`/my-team/overview/*`) | `DailyAttendance` [DailyAttendance.tsx:812](../src/app/pages/employee/attendance/admin/views/overview/DailyAttendance.tsx#L812) | DataTable | Yes | Standard + phone cards, row colours | 1 place, 2 pages | No | No |  |
| 16 | Pending Leave Management Requests | Employees attendance and leaves (`/employees/attendance-and-leaves/*`)<br>My Team overview (`/my-team/overview/*`) | `LeaveManagementRequests` [LeaveManagementRequests.tsx:365](../src/app/pages/employee/attendance/admin/views/overview/LeaveManagementRequests.tsx#L365) | DataTable | Yes | Standard | 1 place, 2 pages | Yes (group 3) | No |  |
| 17 | All Attendance Requests | Employees attendance and leaves (`/employees/attendance-and-leaves/*`)<br>My Team overview (`/my-team/overview/*`) | `OpenAttendanceRequests` [OpenAttendanceRequests.tsx:536](../src/app/pages/employee/attendance/admin/views/overview/OpenAttendanceRequests.tsx#L536) | DataTable | Yes | Standard + server paging | 1 place, 2 pages | Potential (group 10) | No |  |
| 18 | Attendance Summary | Employees attendance and leaves (`/employees/attendance-and-leaves/*`)<br>My Team overview (`/my-team/overview/*`) | `PeriodAttendanceSummary` [PeriodAttendanceSummary.tsx:438](../src/app/pages/employee/attendance/admin/views/overview/PeriodAttendanceSummary.tsx#L438) | DataTable | Yes | Standard + phone cards | 1 place, 2 pages | No | No |  |
| 19 | Leaves | Employees attendance and leaves (`/employees/attendance-and-leaves/*`)<br>My Team overview (`/my-team/overview/*`)<br>My attendance and leaves (`/employee/attendance-and-leaves/*`)<br>Employee details (`/employees/:employeeId/*`) | `Leaves` [Leaves.tsx:309](../src/app/pages/employee/attendance/personal/views/my-leaves/Leaves.tsx#L309) | DataTable | Yes | Standard + row click | Rendered in 2 places, 4 pages | No | No |  |
| 20 | My Leave Management Requests | My attendance and leaves (`/employee/attendance-and-leaves/*`) | `MyLeaveManagementRequests` [MyLeaveManagementRequests.tsx:170](../src/app/pages/employee/attendance/personal/views/my-leaves/MyLeaveManagementRequests.tsx#L170) | DataTable | Yes | Standard | One page | Yes (group 3) | No |  |

### Employees and employee documents (3)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 21 | Employee Documents | Employee documents (`/company/documents/:employeeId`)<br>My profile, Documents (`/employee/profile/documents`)<br>Company media (`/company/media/*`) | `EmployeeDocumentTable` [EmployeeDocumentTable.tsx:292](../src/app/modules/accounts/components/documents/EmployeeDocumentTable.tsx#L292) | DataTable | Yes | Standard + row click, own toolbar, export | Rendered in 3 places, 3 pages | No | No |  |
| 22 | Employees | Employees (`/employees`) | `EmployeeListContent` [EmployeeListContent.tsx:836](../src/app/pages/employee/EmployeeListContent.tsx#L836) | DataTable | Yes | Standard + server paging, row select, row click, own toolbar, export | One page | No | No |  |
| 23 | Documents Directory | Documents directory (`/employee/documents`) | `DocumentsDirectory` [DocumentsDirectory.tsx:320](../src/app/pages/employee/documents/DocumentsDirectory.tsx#L320) | DataTable | Yes | Standard + row click, own toolbar, export | One page | No | No |  |

### Company and administration (9)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 24 | Biometric devices | Branches (`/company/branches`)<br>Organization profile (one) (`/company/organization-profile/:orgId`) | `BiometricDevicesModal` [index.tsx:615](../src/app/modules/common/components/BiometricDevicesModal/index.tsx#L615) | DataTable | Yes | Standard + phone cards, own toolbar, export, layout not remembered | 1 place, 2 pages | No | No |  |
| 25 | Organization tree | Organization profile (`/company/organization-profile`) | `OrgTree` [index.tsx:146](../src/app/modules/common/components/OrgTree/index.tsx#L146) | TreeTable | Yes | Expand and collapse | One page | No | No | A hierarchy, not a flat list |
| 26 | System PIN MFA roster | App settings (`/admin/app-settings`) | `DeveloperMfaPanelBody` [DeveloperMfaPanel.tsx:372](../src/app/pages/admin/settings/DeveloperMfaPanel.tsx#L372) | DataTable | Yes | Standard + row colours | One page | No | No |  |
| 27 | Departments | Departments (`/company/departments`) | `Departments` [Departments.tsx:225](../src/app/pages/company/Departments.tsx#L225) | DataTable | Yes | Standard + own toolbar, export | One page | No | No |  |
| 28 | Designations | Designations (`/company/designations`) | `Designations` [Designation.tsx:215](../src/app/pages/company/Designation.tsx#L215) | DataTable | Yes | Standard + own toolbar, export | One page | No | No |  |
| 29 | Onboarding Documents | Onboarding documents (`/company/onboardingdocs`) | `OnBoardingDocs` [OnboardingDocs.tsx:258](../src/app/pages/company/OnboardingDocs.tsx#L258) | DataTable | Yes | Standard + own toolbar, export | One page | No | No |  |
| 30 | Admin Folders | Company media (`/company/media/*`) | `AdminFolderList` [AdminFolderList.tsx:72](../src/app/pages/company/components/AdminFolderList.tsx#L72) | DataTable | Yes | Standard + own toolbar, export | One page | No | No |  |
| 31 | Media Admin Employees | Company media (`/company/media/*`) | `EmployeeList` [EmployeeList.tsx:110](../src/app/pages/company/components/EmployeeList.tsx#L110) | DataTable | Yes | Standard + own toolbar, export | One page | No | No |  |
| 32 | Role conflicts | Roles and permissions (`/admin/roles-permissions`) | `RoleAccessEditor` [RoleAccessEditor.tsx:245](../src/app/pages/company/settings/RoleAccessEditor.tsx#L245) | Native `<table>` | No | Checkbox select, row click | One page | No | **Yes** → shadcn Table; keep the checkbox column | In a dialog |

### Employees calendar (2)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 33 | Public Holidays List | Employees calendar (`/employees/calendar/*`) | `RenameHoliday` [RenameHoliday.tsx:554](../src/app/pages/employee/calendar/views/RenameHoliday.tsx#L554) | DataTable | Yes | Standard + own toolbar, export | One page | No | No |  |
| 34 | Weekends And Working Days | Employees calendar (`/employees/calendar/*`) | `WeekendsAndWorkingDays` [WeekendsAndWorkingDays.tsx:252](../src/app/pages/employee/calendar/views/WeekendsAndWorkingDays.tsx#L252) | DataTable | Yes | Standard + no tool strip | One page | No | No |  |

### CRM: companies, contacts, catalogues (13)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 35 | Catalogues | Catalogues (`/catalogues`) | `CataloguesTable` [CataloguesPage.tsx:97](../src/app/pages/employee/catalogues/CataloguesPage.tsx#L97) | DataTable | Yes | Standard + row click | One page | No | No |  |
| 36 | Calendar Contacts | Contacts (`/contacts`) | `CalenderToggle` [CalenderToggle.tsx:265](../src/app/pages/employee/companies/calender/component/CalenderToggle.tsx#L265) | DataTable | Yes | Standard | One page | No | No |  |
| 37 | Client Companies (and drill-downs) | Companies (`/companies`)<br>Contacts (`/contacts`) | `ClientCompaniesMain` [ClientCompaniesMain.tsx:568](../src/app/pages/employee/companies/companies/ClientCompaniesMain.tsx#L568) | DataTable | Yes | Standard + server paging, virtual rows, row click, row colours, own toolbar, export | Rendered in 2 places, 2 pages | Potential (group 9) | No |  |
| 38 | Client Contacts | Company details (`/companies/:companyId/*`) | `ClientContacts` [ClientContacts.tsx:218](../src/app/pages/employee/companies/companies/components/ClientContacts.tsx#L218) | DataTable | Yes | Standard + row colours | One page | Yes (group 4) | No |  |
| 39 | Client Branches | Company details (`/companies/:companyId/*`) | `CompaniesBranch` [CompaniesBranch.tsx:202](../src/app/pages/employee/companies/companies/components/CompaniesBranch.tsx#L202) | DataTable | Yes | Standard + row click | One page | Potential (group 9) | No |  |
| 40 | Company Leads | Company details (`/companies/:companyId/*`) | `CompaniesLeads` [CompaniesLeads.tsx:149](../src/app/pages/employee/companies/companies/components/CompaniesLeads.tsx#L149) | DataTable | Yes | Standard + row colours | One page | No | No |  |
| 41 | Company catalogue | Company details (`/companies/:companyId/*`) | `CatalogueTable` [CompanyCatalogue.tsx:279](../src/app/pages/employee/companies/companies/components/CompanyCatalogue.tsx#L279) | shadcn Table | Yes | Preview, row actions | One page | Potential (group 12) | No |  |
| 42 | Lead References | Contact details (`/contacts/:contactId/*`)<br>Company details (`/companies/:companyId/*`) | `CompanyLeadReferences` [CompanyLeadReferences.tsx:119](../src/app/pages/employee/companies/companies/components/CompanyLeadReferences.tsx#L119) | DataTable | Yes | Standard + row click, row colours, no tool strip | Rendered in 2 places, 2 pages | Potential (group 13) | No |  |
| 43 | Company References | Contact details (`/contacts/:contactId/*`)<br>Company details (`/companies/:companyId/*`) | `CompanyReferences` [CompanyReferences.tsx:111](../src/app/pages/employee/companies/companies/components/CompanyReferences.tsx#L111) | DataTable | Yes | Standard + no tool strip | Rendered in 2 places, 2 pages | No | No |  |
| 44 | Sub Companies | Company details (`/companies/:companyId/*`) | `SubCompanies` [SubCompanies.tsx:317](../src/app/pages/employee/companies/companies/components/SubCompanies.tsx#L317) | DataTable | Yes | Standard + row click | One page | Potential (group 9) | No |  |
| 45 | Top Companies by Rating | Companies (`/companies`) | `TopCompaniesByRating` [TopCompaniesByRating.tsx:198](../src/app/pages/employee/companies/companyOverview/components/TopCompaniesByRating.tsx#L198) | DataTable | Yes | Standard + no tool strip | One page | No | No |  |
| 46 | Upcoming Contacts Birthdays | Companies (`/companies`) | `UpcomingContactsBirthdays` [UpcomingContactsBirthdays.tsx:118](../src/app/pages/employee/companies/companyOverview/components/UpcomingContactsBirthdays.tsx#L118) | DataTable | Yes | Standard + no tool strip | One page | No | No |  |
| 47 | Client Contacts (and drill-downs) | Contacts (`/contacts`)<br>Companies (`/companies`) | `ClientContactsMain` [ClientContactsMain.tsx:528](../src/app/pages/employee/companies/contacts/ClientContactsMain.tsx#L528) | DataTable | Yes | Standard + server paging, virtual rows, row colours, own toolbar, export | Rendered in 2 places, 2 pages | Yes (group 4) | No |  |

### Gift management (3)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 48 | Gift Run Recipients | Gift run details (`/gift-management/drives/:driveId`) | `DriveDetail` [DriveDetail.tsx:1762](../src/app/pages/employee/courtesy-desk/components/DriveDetail.tsx#L1762) | DataTable | Yes | Standard + row select, row colours, own toolbar, export | One page | No | No |  |
| 49 | Gift runs | Gift management (`/gift-management`) | `DrivesList` [DrivesList.tsx:404](../src/app/pages/employee/courtesy-desk/components/DrivesList.tsx#L404) | DataTable | Yes | Standard + row click, row colours, own toolbar, export | One page | No | No |  |
| 50 | People Groups | Gift management (`/gift-management`) | `PeopleGroupsList` [PeopleGroupsList.tsx:280](../src/app/pages/employee/courtesy-desk/components/PeopleGroupsList.tsx#L280) | DataTable | Yes | Standard + row click, row colours, own toolbar, export | One page | No | No |  |

### Leads and projects (17)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 51 | Project media list | Lead / Project details (`/leads/:id/*, /project/:id/*`) | `MediaTable` [MediaCard.tsx:429](../src/app/modules/project-gallery/MediaCard.tsx#L429) | shadcn Table | Yes | Row select, preview, row actions | Rendered in 2 places, 1 page | Potential (group 12) | No |  |
| 52 | Leads & Projects | Projects (`/projects`)<br>Leads (`/leads`) | `EntityTablePage` [EntityTablePage.tsx:2073](../src/app/pages/employee/entity/EntityTablePage.tsx#L2073) | DataTable | Yes | Standard + row click, row colours, own toolbar, export | 1 place, 2 pages | No | No |  |
| 53 | Commercials breakdown | Lead / Project details (`/leads/:id/*, /project/:id/*`) | `Breakdown` [CommercialsSection.tsx:55](../src/app/pages/employee/entity/detail/sections/CommercialsSection.tsx#L55) | Native `<table>` | No | Read only, total row, blurred amounts | Rendered in 2 places, 1 page | Potential (group 14) | **Yes** → shadcn Table with `TableFooter` | Colours are inline hex |
| 54 | Minutes of Meeting Register | Lead / Project details (`/leads/:id/*, /project/:id/*`)<br>Contact details (`/contacts/:contactId/*`) | `ProjectMomRegister` [ProjectMomRegister.tsx:136](../src/app/pages/employee/entity/detail/sections/ProjectMomRegister.tsx#L136) | DataTable | Yes | Standard + virtual rows, row click, row colours, own toolbar, export | 1 place, 2 pages | No | No |  |
| 55 | Site Visits | Lead / Project details (`/leads/:id/*, /project/:id/*`)<br>Contact details (`/contacts/:contactId/*`) | `ProjectSiteVisits` [ProjectSiteVisits.tsx:122](../src/app/pages/employee/entity/detail/sections/ProjectSiteVisits.tsx#L122) | DataTable | Yes | Standard + own toolbar, export | 1 place, 2 pages | No | No |  |
| 56 | Project Time Logs | Lead / Project details (`/leads/:id/*, /project/:id/*`) | `ProjectTimesheetSection` [ProjectTimesheetSection.tsx:280](../src/app/pages/employee/entity/detail/sections/ProjectTimesheetSection.tsx#L280) | DataTable | Yes | Standard + row click, no tool strip | One page | Potential (group 2) | No |  |
| 57 | Internal Team | Lead / Project details (`/leads/:id/*, /project/:id/*`) | `TeamsSection` [TeamsSection.tsx:882](../src/app/pages/employee/entity/detail/sections/TeamsSection.tsx#L882) | DataTable | Yes | Standard + no tool strip | One page | No | No |  |
| 58 | External Team | Lead / Project details (`/leads/:id/*, /project/:id/*`) | `TeamsSection` [TeamsSection.tsx:1173](../src/app/pages/employee/entity/detail/sections/TeamsSection.tsx#L1173) | DataTable | Yes | Standard + no tool strip | One page | No | No |  |
| 59 | Meeting schedule | Lead wizard (`/leads/wizard-beta[/:id]`)<br>Lead / Project details (`/leads/:id/*, /project/:id/*`)<br>Leads (`/leads`)<br>Company details (`/companies/:companyId/*`)<br>Projects (`/projects`) | `MeetingScheduleSelector` [MeetingScheduleSelector.tsx:171](../src/app/pages/employee/forms/lead/MeetingScheduleSelector.tsx#L171) | shadcn Table | Yes | Read only | 1 place, 5 pages | No | No |  |
| 60 | Commercials grid | Lead wizard (`/leads/wizard-beta[/:id]`)<br>Lead / Project details (`/leads/:id/*, /project/:id/*`)<br>Leads (`/leads`)<br>Company details (`/companies/:companyId/*`)<br>Projects (`/projects`) | `CommercialsGrid` [CommercialsGrid.tsx:100](../src/app/pages/employee/forms/shared/CommercialsGrid.tsx#L100) | shadcn Table | Yes | Editable cells | 1 place, 5 pages | Potential (group 14) | No | Uses arbitrary widths, against `AGENTS.md` |
| 61 | Bulk import preview | Leads (`/leads`)<br>Projects (`/projects`) | `LeadBulkImport` [LeadBulkImport.tsx:448](../src/app/pages/employee/leads/lead/LeadBulkImport.tsx#L448) | MUI Table | No | Sticky header, wide scroll | Rendered in 3 places, 2 pages | No | **Yes** → DataTable with `virtualized` | 675-line file |
| 62 | Leads | Leads (`/leads`) | `LeadNewLead` [LeadNewLead.tsx:1619](../src/app/pages/employee/leads/lead/LeadNewLead.tsx#L1619) | DataTable | Yes | Standard + virtual rows, row click, row colours, own toolbar, export | One page | Potential (group 13) | No |  |
| 63 | Project Media | Lead / Project details (`/leads/:id/*, /project/:id/*`) | `ProjectFiles` [ProjectFlies.tsx:109](../src/app/pages/employee/projects/project/components/ProjectFlies.tsx#L109) | DataTable | Yes | Standard | One page | No | No |  |
| 64 | Project Reimbursements | Lead / Project details (`/leads/:id/*, /project/:id/*`) | `ProjectReimbursements` [ProjectReimbursements.tsx:446](../src/app/pages/employee/projects/project/components/ProjectReimbursements.tsx#L446) | DataTable | Yes | Standard | One page | No | No |  |
| 65 | Projects | Employee details (`/employees/:employeeId/*`)<br>Contact details (`/contacts/:contactId/*`)<br>Company details (`/companies/:companyId/*`) | `ProjectListTable` [ProjectListTable.tsx:149](../src/app/pages/employee/projects/table/ProjectListTable.tsx#L149) | DataTable | Yes | Standard + row click | Rendered in 3 places, 3 pages | No | No | Shares `ProjectColumns` with the Projects page |
| 66 | Projects | Projects (`/projects`) | `ProjectTablePage` [ProjectTablePage.tsx:712](../src/app/pages/employee/projects/table/ProjectTablePage.tsx#L712) | DataTable | Yes | Standard + row click, own toolbar, export | One page | No | No | Shares `ProjectColumns` |
| 67 | Category revision history | Lead wizard (`/leads/wizard-beta[/:id]`)<br>Lead / Project details (`/leads/:id/*, /project/:id/*`)<br>Leads (`/leads`)<br>Company details (`/companies/:companyId/*`)<br>Projects (`/projects`) | `RowBlock` [CategoryRevisionHistory.tsx:165](../src/modules/audit/CategoryRevisionHistory.tsx#L165) | MUI `Box` as table | No | Read only, version rows, one column per figure, masked amounts | 1 place, 5 pages | No | **Yes** → shadcn Table |  |

### KPIs and increments (3)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 68 | Increment History | Increments (`/finance/increment/*`)<br>Employee details (`/employees/:employeeId/*`) | `IncrementTable` [IncrementTable.tsx:108](../src/app/pages/employee/increment/components/IncrementTable.tsx#L108) | DataTable | Yes | Standard + no tool strip | 1 place, 2 pages | No | No |  |
| 69 | KPI factors (per module) | KPIs (`/employee/report/kpis/*`)<br>Employee details (`/employees/:employeeId/*`) | `KpiStatisticsTable` [KpiStatisticsTable.tsx:143](../src/app/pages/employee/kpis/personal/components/KpiStatisticsTable.tsx#L143) | DataTable | Yes | Standard + no tool strip | Rendered in 5 places, 2 pages | No | No |  |
| 70 | KPI factors by section | KPIs (`/employee/report/kpis/*`) | `KpiSettings` [KPISettings.tsx:369](../src/app/pages/employee/loans/admin/views/KPISettings.tsx#L369) | Native `<table>` | No | One table per section, row actions, total row | One page | No | **Yes** → shadcn Table | File sits in `loans/admin` but belongs to KPIs; row hover is set in JavaScript |

### Loans (12)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 71 | Installment and Payments | Loans (`/finance/loans`) | `InstallmentPayments` [InstallmentPayments.tsx:138](../src/app/pages/employee/loans/admin/views/InstallmentPayments.tsx#L138) | DataTable | Yes | Standard | One page | No | No |  |
| 72 | Application Requests | Loans (`/finance/loans`) | `LoanApplicationRequests` [LoanApplicationRequests.tsx:196](../src/app/pages/employee/loans/admin/views/LoanApplicationRequests.tsx#L196) | DataTable | Yes | Standard | One page | Potential (group 7) | No |  |
| 73 | Ongoing Loans | Loans (`/finance/loans`) | `OngoingLoans` [OngoingLoans.tsx:151](../src/app/pages/employee/loans/admin/views/OngoingLoans.tsx#L151) | DataTable | Yes | Standard | One page | Potential (group 7) | No |  |
| 74 | Payment Requests | Loans (`/finance/loans`) | `PaymentChangeRequests` [PaymentChangeRequests.tsx:235](../src/app/pages/employee/loans/admin/views/PaymentChangeRequests.tsx#L235) | DataTable | Yes | Standard | One page | Yes (group 7) | No |  |
| 75 | Previous Loans | Loans (`/finance/loans`) | `PreviousLoans` [PreviousLoans.tsx:165](../src/app/pages/employee/loans/admin/views/PreviousLoans.tsx#L165) | DataTable | Yes | Standard | One page | Potential (group 7) | No |  |
| 76 | Ongoing Loan Data | Loans (`/finance/loans`)<br>Employee details (`/employees/:employeeId/*`) | `OngoingLoan` [OngoingLoan.tsx:138](../src/app/pages/employee/loans/personal/components/OngoingLoan.tsx#L138) | DataTable | Yes | Standard | 1 place, 2 pages | Potential (group 7) | No |  |
| 77 | Payment Change Request | Loans (`/finance/loans`)<br>Employee details (`/employees/:employeeId/*`) | `PaymentChangeRequest` [PaymentChangeRequest.tsx:197](../src/app/pages/employee/loans/personal/components/PaymentChangeRequest.tsx#L197) | DataTable | Yes | Standard | 1 place, 2 pages | Yes (group 7) | No |  |
| 78 | Pending Loan Data | Loans (`/finance/loans`)<br>Employee details (`/employees/:employeeId/*`) | `PendingLoanTable` [PendingLoanTable.tsx:137](../src/app/pages/employee/loans/personal/components/PendingLoanTable.tsx#L137) | DataTable | Yes | Standard | 1 place, 2 pages | Yes (group 7) | No |  |
| 79 | Previous Loan Data | Loans (`/finance/loans`)<br>Employee details (`/employees/:employeeId/*`) | `PreviousLoanTable` [PreviousLoanTable.tsx:135](../src/app/pages/employee/loans/personal/components/PreviousLoanTable.tsx#L135) | DataTable | Yes | Standard | 1 place, 2 pages | Yes (group 7) | No |  |
| 80 | Loan Detail Installments | Loan details (`/finance/loans/:loanId`) | `LoanDetails` [LoanDetails.tsx:460](../src/app/pages/employee/loans/personal/views/LoanDetails.tsx#L460) | DataTable | Yes | Standard | One page | Potential (group 7) | No |  |
| 81 | Loan Detail Payment Changes | Loan details (`/finance/loans/:loanId`) | `LoanDetails` [LoanDetails.tsx:473](../src/app/pages/employee/loans/personal/views/LoanDetails.tsx#L473) | DataTable | Yes | Standard | One page | Potential (group 7) | No |  |
| 82 | Monthly Installments | Loans (`/finance/loans`) | `Monthly` [Monthly.tsx:291](../src/app/pages/employee/loans/personal/views/monthly/Monthly.tsx#L291) | DataTable | Yes | Standard | One page | No | No |  |

### Meetings (3)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 83 | Points discussed | Meetings (`/employees/meetings`)<br>Employee details (`/employees/:employeeId/*`)<br>Employees calendar (`/employees/calendar/*`)<br>Lead / Project details (`/leads/:id/*, /project/:id/*`)<br>Contact details (`/contacts/:contactId/*`) | `MomPanel` [MeetingsAgendaHubTab.tsx:2651](../src/app/pages/employee/meetings/tabs/MeetingsAgendaHubTab.tsx#L2651) | DataTable | Yes | Standard + phone cards, row colours, own toolbar, no tool strip | Rendered in 2 places, 5 pages | No | No |  |
| 84 | Meeting agenda | Meetings (`/employees/meetings`) | `AgendaPanel` [MeetingsAgendaHubTab.tsx:2954](../src/app/pages/employee/meetings/tabs/MeetingsAgendaHubTab.tsx#L2954) | MUI `Box` as table | No | Select all, checkbox select, row menu | One page | No | **Yes** → shadcn Table; keep the checkbox column | 3,035-line file |
| 85 | Meetings | Employee details (`/employees/:employeeId/*`)<br>Employees calendar (`/employees/calendar/*`)<br>Meetings (`/employees/meetings`)<br>Lead / Project details (`/leads/:id/*, /project/:id/*`)<br>Contact details (`/contacts/:contactId/*`) | `MeetingsTable` [MeetingsTable.tsx:394](../src/components/meetings/MeetingsTable.tsx#L394) | DataTable | Yes | Standard + row colours, preset filters, own toolbar, export | 1 place, 5 pages | No | No |  |

### Recruitment (8)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 86 | Applications by stage or source | Recruitment (`/recruitment/*`) | `ApplicationsDrillDown` [ApplicationsDrillDown.tsx:118](../src/app/pages/employee/recruitment/ApplicationsDrillDown.tsx#L118) | DataTable | Yes | Standard + virtual rows, row click | One page | No | No |  |
| 87 | Recruitment archive | Recruitment (`/recruitment/*`) | `ArchiveView` [ArchiveView.tsx:340](../src/app/pages/employee/recruitment/ArchiveView.tsx#L340) | DataTable | Yes | Standard + row select | One page | No | No |  |
| 88 | Recruitment Candidates | Recruitment (`/recruitment/*`) | `CandidatesView` [CandidatesView.tsx:579](../src/app/pages/employee/recruitment/CandidatesView.tsx#L579) | DataTable | Yes | Standard + row select, row click | One page | No | No |  |
| 89 | Import preview | Recruitment (`/recruitment/*`) | `ImportView` [ImportView.tsx:351](../src/app/pages/employee/recruitment/ImportView.tsx#L351) | DataTable | Yes | Standard + virtual rows, no tool strip | One page | No | No |  |
| 90 | Recruitment Pipeline | Recruitment (`/recruitment/*`) | `PipelineView` [PipelineView.tsx:467](../src/app/pages/employee/recruitment/PipelineView.tsx#L467) | DataTable | Yes | Standard + row select, row click | One page | No | No |  |
| 91 | Recruitment Adverts | Recruitment (`/recruitment/*`) | `PostingsView` [PostingsView.tsx:253](../src/app/pages/employee/recruitment/PostingsView.tsx#L253) | DataTable | Yes | Standard + row select, row click | One page | No | No |  |
| 92 | Recruitment Roles | Recruitment (`/recruitment/*`) | `RequisitionsView` [RequisitionsView.tsx:198](../src/app/pages/employee/recruitment/RequisitionsView.tsx#L198) | DataTable | Yes | Standard + row select, row click | One page | No | No |  |
| 93 | Recruitment Rubric Compare | Recruitment (`/recruitment/*`) | `RubricComparisonSection` [RubricComparisonSection.tsx:143](../src/app/pages/employee/recruitment/RubricComparisonSection.tsx#L143) | DataTable | Yes | Standard + no tool strip | One page | No | No |  |

### Reimbursements (12)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 94 | Reimbursement request inbox | Reimbursements (`/finance/reimbursements/*`) | `PendingReimbursementsPage` [PendingReimbursementsPage.tsx:662](../src/app/pages/employee/reimbursement/PendingReimbursementsPage.tsx#L662) | DataTable | Yes | Standard + row select, phone cards, row colours, own toolbar, export | One page | No | No |  |
| 95 | Payment details | Reimbursements (`/finance/reimbursements/*`)<br>Employee details (`/employees/:employeeId/*`) | `PaymentDetailPanel` [PaymentDetailPanel.tsx:63](../src/app/pages/employee/reimbursement/components/PaymentDetailPanel.tsx#L63) | shadcn Table | Yes | Nested in a DataTable row | 1 place, 2 pages | No | No |  |
| 96 | Payment history (employee) | Reimbursements (`/finance/reimbursements/*`)<br>Employee details (`/employees/:employeeId/*`) | `ReimbursementPaymentHistoryTable` [ReimbursementPaymentHistoryTable.tsx:293](../src/app/pages/employee/reimbursement/components/ReimbursementPaymentHistoryTable.tsx#L293) | DataTable | Yes | Standard + row select, row details, phone cards, row click, own toolbar, export | 1 place, 2 pages | No | No |  |
| 97 | Change summary | My Team approvals (`/my-team/approvals/*`)<br>Reimbursements (`/finance/reimbursements/*`)<br>Employee details (`/employees/:employeeId/*`) | `ChangeSummaryTable` [VersionHistoryDialog.tsx:56](../src/app/pages/employee/reimbursement/components/VersionHistoryDialog.tsx#L56) | shadcn Table | Yes | Read only | Rendered in 2 places, 3 pages | No | No | Uses arbitrary text sizes, against `AGENTS.md` |
| 98 | Payment history (admin) | Reimbursements (`/finance/reimbursements/*`) | `PaymentHistoryTable` [PaymentHistoryTable.tsx:196](../src/app/pages/employee/reimbursement/components/payment/PaymentHistoryTable.tsx#L196) | DataTable | Yes | Standard + phone cards, preset filters, own toolbar, export | One page | No | No |  |
| 99 | Payment queue | Reimbursements (`/finance/reimbursements/*`) | `PaymentQueueTable` [PaymentQueueTable.tsx:169](../src/app/pages/employee/reimbursement/components/payment/PaymentQueueTable.tsx#L169) | DataTable | Yes | Standard + row select, row details, phone cards, row click, preset filters, own toolbar, export | One page | No | No |  |
| 100 | Payment queue row details | Reimbursements (`/finance/reimbursements/*`) | `QueueRowDetail` [PaymentQueueTable.tsx:232](../src/app/pages/employee/reimbursement/components/payment/PaymentQueueTable.tsx#L232) | shadcn Table | Yes | Nested in a DataTable row | One page | No | No |  |
| 101 | Expenses in a submission | Reimbursements (`/finance/reimbursements/*`)<br>Employee details (`/employees/:employeeId/*`) | `SubmissionDetailModal` [SubmissionsTable.tsx:423](../src/app/pages/employee/reimbursement/views/SubmissionsTable.tsx#L423) | DataTable | Yes | Standard + row select, row colours, own toolbar, export | 1 place, 2 pages | No | No |  |
| 102 | Submissions | Reimbursements (`/finance/reimbursements/*`)<br>Employee details (`/employees/:employeeId/*`) | `SubmissionsTable` [SubmissionsTable.tsx:1036](../src/app/pages/employee/reimbursement/views/SubmissionsTable.tsx#L1036) | DataTable | Yes | Standard + row select, phone cards, row click, row colours, own toolbar, export | 1 place, 2 pages | No | No |  |
| 103 | Reimbursements by employee | Reimbursements (`/finance/reimbursements/*`) | `AllEmployee` [AllEmployee.tsx:468](../src/app/pages/employee/reimbursement/views/admin/AllEmployee.tsx#L468) | DataTable | Yes | Standard + phone cards, row click, preset filters, own toolbar, export | One page | No | No |  |
| 104 | Reimbursements by project | Reimbursements (`/finance/reimbursements/*`) | `ByProject` [ByProject.tsx:163](../src/app/pages/employee/reimbursement/views/admin/ByProject.tsx#L163) | DataTable | Yes | Standard + phone cards, own toolbar, export | One page | No | No |  |
| 105 | Reimbursement employee limits | Reimbursements (`/finance/reimbursements/*`) | `ReimbursementEmployeeLimit` [ReimbursementEmployeeLimit.tsx:272](../src/app/pages/employee/reimbursement/views/admin/ReimbursementEmployeeLimit.tsx#L272) | DataTable | Yes | Standard + preset filters | One page | No | No |  |

### Salary and payroll (10)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 106 | Monthly Salary | Salary (`/finance/salary/*`) | `MonthlySalary` [MonthlySalary.tsx:507](../src/app/pages/employee/salary/admin/MonthlySalary.tsx#L507) | DataTable | Yes | Standard + virtual rows, row click, preset filters, own toolbar | One page | Yes (group 5) | No |  |
| 107 | Yearly Salary | Salary (`/finance/salary/*`) | `YearlySalary` [YearlySalary.tsx:194](../src/app/pages/employee/salary/admin/YearlySalary.tsx#L194) | DataTable | Yes | Standard + virtual rows, preset filters, own toolbar | Rendered in 2 places, 1 page | Yes (group 5) | No |  |
| 108 | ecustom Rules Schema | Salary (`/finance/salary/*`) | `CustomRules` [CustomRules.tsx:237](../src/app/pages/employee/salary/admin/views/salary-configuration/CustomRules.tsx#L237) | DataTable | Yes | Standard | One page | No | No | Caption typo: "ecustom Rules Schema" |
| 109 | Gross Pay Distribution | Salary (`/finance/salary/*`) | `GrossPayDistribution` [GrossPayDistribution.tsx:308](../src/app/pages/employee/salary/admin/views/salary-configuration/GrossPayDistribution.tsx#L308) | DataTable | Yes | Standard | One page | No | No |  |
| 110 | Yearly salary breakdown | Salary (`/finance/salary/*`)<br>Employee details (`/employees/:employeeId/*`) | `SalaryBreakdownTable` [SalaryBreakdownTable.tsx:345](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/components/salary/SalaryBreakdownTable.tsx#L345) | MUI Table | No | Columns depend on data | 1 place, 2 pages | No | **Yes** → DataTable | Heading typo "Salary Statu"; 55 hex colours in the file |
| 111 | Deductions | Salary (`/finance/salary/*`)<br>Employee details (`/employees/:employeeId/*`) | `DeductionPanel` [DeductionPanel.tsx:188](../src/modules/payroll/components/common/DeductionPanel.tsx#L188) | Native `<table>` | No | Read only, separate phone list | 1 place, 2 pages | Yes (group 6) | **Yes** → shadcn Table | Bootstrap `.table`; its own `renderPhoneList` |
| 112 | Deduction components | Salary (`/finance/salary/*`)<br>Employee details (`/employees/:employeeId/*`) | `DeductionPanel` [DeductionPanel.tsx:319](../src/modules/payroll/components/common/DeductionPanel.tsx#L319) | Native `<table>` | No | Read only, separate phone list | 1 place, 2 pages | Yes (group 6) | **Yes** → shadcn Table | Bootstrap `.table` |
| 113 | Payroll breakdown | Salary (`/finance/salary/*`)<br>Employee details (`/employees/:employeeId/*`) | `BreakdownTable` [BreakdownTable.tsx:158](../src/modules/payroll/components/table/BreakdownTable.tsx#L158) | Native `<table>` | No | Read only, separate phone list | 1 place, 2 pages | Yes (group 6) | **Yes** → shadcn Table | Bootstrap `.table`; same markup as DeductionPanel |
| 114 | Payroll breakdown components | Salary (`/finance/salary/*`)<br>Employee details (`/employees/:employeeId/*`) | `BreakdownTable` [BreakdownTable.tsx:222](../src/modules/payroll/components/table/BreakdownTable.tsx#L222) | Native `<table>` | No | Read only, separate phone list | 1 place, 2 pages | Yes (group 6) | **Yes** → shadcn Table | Bootstrap `.table` |
| 115 | Payout details | Salary (`/finance/salary/*`)<br>Employee details (`/employees/:employeeId/*`) | `PaymentDetailsTable` [PaymentDetailsTable.tsx:247](../src/modules/payroll/components/table/PaymentDetailsTable.tsx#L247) | Native `<table>` | No | 8 columns, row actions, separate phone cards | 1 place, 2 pages | No | **Yes** → DataTable with `renderCard` | Empty row spans 9 columns, table has 8 |

### Tasks and timesheets (8)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 116 | Team card members | Tasks calendar (`/tasks/calendar`) | `TeamCard` [TasksMainCalenderPage.tsx:151](../src/app/pages/employee/tasks/calender/TasksMainCalenderPage.tsx#L151) | Native `<table>` | No | Read only, 7 columns | One page | Yes (group 8) | **Yes** → shadcn Table |  |
| 117 | Team members | Tasks calendar (`/tasks/calendar`) | `TeamForm` [TeamForm.tsx:592](../src/app/pages/employee/tasks/calender/component/TeamForm.tsx#L592) | Native `<table>` | No | Row actions | One page | Yes (group 8) | **Yes** → shadcn Table | 1,040-line file |
| 118 | Employee picker | Tasks calendar (`/tasks/calendar`) | `TeamForm` [TeamForm.tsx:834](../src/app/pages/employee/tasks/calender/component/TeamForm.tsx#L834) | Native `<table>` | No | Search, checkbox select, sticky header | One page | No | **Yes** → DataTable with `selectable` | Raw checkboxes and its own search |
| 119 | Task list | Tasks (`/tasks`)<br>Employee details (`/employees/:employeeId/*`) | `TaskTable` [TaskTable.tsx:99](../src/app/pages/employee/tasks/components/TaskTable.tsx#L99) | MUI Table | No | Server sort and paging, loading and error states, columns hide on small screens | 1 place, 2 pages | Potential (group 1) | **Yes** → DataTable with `rowCount` | **Paging is hidden by a global CSS rule**, see section 15 |
| 120 | Task time log (list view) | Task details (`/tasks/:taskId`) | `TaskTimePanel` [TaskTimePanel.tsx:730](../src/app/pages/employee/tasks/components/TaskTimePanel.tsx#L730) | MUI Table | No | Read only | One page | Potential (group 2) | **Yes** → DataTable | 835-line file |
| 121 | Tasks | Lead / Project details (`/leads/:id/*, /project/:id/*`) | `TasksMainTable` [TasksMainTable.tsx:343](../src/app/pages/employee/tasks/tasks/TasksMainTable.tsx#L343) | DataTable | Yes | Standard + row click | One page | Yes (group 1) | No |  |
| 122 | Team time logs | Employee timesheet (`/tasks/employee-timesheet`)<br>Employee details (`/employees/:employeeId/*`) | `MyEmployeesTimeSheetPorject` [MyEmployeesTimeSheetPorject.tsx:378](../src/app/pages/employee/timesheet/employeetimesheet/component/MyEmployeesTimeSheetPorject.tsx#L378) | DataTable | Yes | Standard | 1 place, 2 pages | Yes (group 2) | No |  |
| 123 | Time logs | My timesheet (`/tasks/timesheet`)<br>Employee timesheet (`/tasks/employee-timesheet`)<br>Employee details (`/employees/:employeeId/*`) | `MyTimeSheetProject` [MyTimeSheetPorject.tsx:409](../src/app/pages/employee/timesheet/mytimesheet/component/MyTimeSheetPorject.tsx#L409) | DataTable | Yes | Standard | 1 place, 3 pages | Yes (group 2) | No |  |

### My Team delegations (1)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 124 | Delegations | Delegations (`/my-team/delegations/*`) | `DelegationsTable` [DelegationsTable.tsx:412](../src/app/pages/my-team/Delegations/DelegationsTable.tsx#L412) | DataTable | Yes | Standard | Rendered in 2 places, 1 page | No | No |  |

### Metronic demo (1)

| # | Table | Page and route | Component | Now | Shared | Features | Reuse | Duplicate | Migration | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 125 | Users list (demo) | Users (demo) (`/apps/user-management/users`) | `UsersTable` [UsersTable.tsx:25](../src/app/modules/apps/user-management/users-list/table/UsersTable.tsx#L25) | Native `<table>` | No | Row select, react-table v7 | One page | No | Delete with the demo | Not a WiseTech screen |

### Metronic widget demo (23 tables)

`/crafted/widgets/*` shows 23 native tables from 13 files, `src/_metronic/partials/widgets/tables/TablesWidget1.tsx` to `TablesWidget13.tsx`. They are template samples with no WiseTech data. Delete them with the demo; do not migrate them.

### Tables nothing reaches (26 tables)

| Status | Tables | Files | What to do |
|---|---|---|---|
| Switched off on purpose (billing tabs hidden 2026-11-13) | 5 | [InvoiceTrackerPage.tsx](../src/app/pages/billing/invoice-tracker/InvoiceTrackerPage.tsx) (3), [ProformaTrackerPage.tsx](../src/app/pages/billing/proforma-tracker/ProformaTrackerPage.tsx) (2) | Keep. Already on `DataTable` |
| Used only by a story | 1 | [MediaGalleryPrototype.tsx](../src/app/modules/project-gallery/MediaGalleryPrototype.tsx) | Keep |
| Unused | 20 | 18 files, listed in section 17 | Delete |

## 8. Module-wise Table Breakdown

| Module | Tables | On the kit | To migrate | Pages |
|---|---|---|---|---|
| Dashboard | 5 | 5 | 0 | 1 |
| Platform | 3 | 3 | 0 | 3 |
| Billing | 3 | 3 | 0 | 3 |
| Attendance and leave | 9 | 9 | 0 | 4 |
| Employees and employee documents | 3 | 3 | 0 | 5 |
| Company and administration | 9 | 8 | 1 | 9 |
| Employees calendar | 2 | 2 | 0 | 1 |
| CRM: companies, contacts, catalogues | 13 | 13 | 0 | 5 |
| Gift management | 3 | 3 | 0 | 2 |
| Leads and projects | 17 | 14 | 3 | 7 |
| KPIs and increments | 3 | 2 | 1 | 3 |
| Loans | 12 | 12 | 0 | 3 |
| Meetings | 3 | 2 | 1 | 5 |
| Recruitment | 8 | 8 | 0 | 1 |
| Reimbursements | 12 | 12 | 0 | 3 |
| Salary and payroll | 10 | 4 | 6 | 2 |
| Tasks and timesheets | 8 | 3 | 5 | 7 |
| My Team delegations | 1 | 1 | 0 | 1 |
| **Total** | **124** | **107** | **17** | **50 different pages** |

A page can appear under more than one module, so the Pages column does not add up to 50.

Twelve modules are finished. The work left is in Salary and payroll (6), Tasks and timesheets (5), Leads and projects (3), and one table each in Company, KPIs and Meetings.

**Table-like layouts built from `div`s.** These are not in the counts. Screen readers do not announce them as tables, so the first two rows are worth a later look.

| Layout | File |
|---|---|
| Permission matrix | `src/app/pages/employee/components/AccessControlTable.tsx` |
| Organization rules (4 files: deductions, leave allowance, professional tax, salary distribution) | `organizationInfo/rule/components/*Table.tsx` |
| Leave balance rows | `src/app/pages/company/settings/LeavesAndBlance.tsx` |
| Version compare, bill path | `src/app/pages/billing/documents/VersionCompare.tsx`, `src/app/pages/billing/project/BillPath.tsx` |
| Other rows and cards | `DeliverablesSection.tsx`, `AgendaRowsEditor.tsx`, `ManagerHandoverDialog.tsx`, `StageNumberingFormatsEditor.tsx`, `CompaniesByTypeChart.tsx`, `MatchReviewTable.tsx` |

## 9. Shared vs Feature-specific vs Direct Implementations

| Kind | Tables | Share |
|---|---|---|
| Shared kit component (`DataTable`, `Table`, `TreeTable`) | 107 | 86% |
| Third-party UI (MUI `Table`, MUI `Box`) | 6 | 5% |
| Direct native `<table>` | 11 | 9% |
| **Total** | **124** | **100%** |

The 124 tables sit in 117 feature components, across 113 files. Of these, 17 components are rendered in more than one place and 42 appear on more than one page, for example `ProjectListTable`, `KpiStatisticsTable` and `MeetingsTable`.

A feature component that sets up columns for a `DataTable` is normal and should stay. The problem is a feature that draws its own table.

## 10. Duplication & Code Reuse Analysis

Tables were compared by their column headings. 44 tables fall into 14 groups: 20 are clear duplicates and 24 are potential ones.

| Group | Tables | Matching columns | Verdict |
|---|---|---|---|
| 1. Task lists | `DashboardTasks`, `TasksMainTable`, `TaskTable` | 15 of 15 for the first two | Duplicate. `TaskTable` is a third version |
| 2. Time logs | `MyEmployeesTimeSheetPorject`, `MyTimeSheetProject`, `ProjectTimesheetSection`, `TaskTimePanel` | 11 of 12 for the first two | Duplicate. The other two are potential |
| 3. Leave management requests | `LeaveManagementRequests`, `MyLeaveManagementRequests` | 6 of 6 | Duplicate |
| 4. Client contacts | `ClientContacts`, `ClientContactsMain` | 12 of 12 | Duplicate |
| 5. Salary lists | `MonthlySalary`, `YearlySalary` | 23 of 23 | Duplicate |
| 6. Payroll breakdowns | `DeductionPanel`, `BreakdownTable` | 4 of 4, same markup | Duplicate, including the phone list |
| 7. Loans | `PaymentChangeRequest` and `PaymentChangeRequests` (9 of 10), `PendingLoanTable` and `PreviousLoanTable` (5 of 6), and the other personal, admin and detail loan tables | See left | The two named pairs are duplicates, the rest potential |
| 8. Team members | `TeamForm`, `TeamCard` | 4 of 5 | Duplicate |
| 9. Company lists | `ClientCompaniesMain`, `SubCompanies`, `CompaniesBranch` | 11 of 14, 9 of 12 | Potential |
| 10. Attendance requests | `ReportsTable`, `StatisticsTable`, `OpenAttendanceRequests`, `PendingRequestsTable` | 7 of 9 | Potential |
| 11. Leave requests | `PendingRequestsTable`, `AllLeaveRequest` | 5 of 8 | Potential |
| 12. Media lists | `MediaTable`, `CatalogueTable` | 4 of 6 | Potential |
| 13. Lead lists | `CompanyLeadReferences`, `LeadNewLead` | 7 of 9 | Potential |
| 14. Commercials | `CommercialsGrid` (editing), `Breakdown` (reading) | Same figures | Potential. Different jobs, probably keep both |

Most of these already use `DataTable`, so only the column definitions are repeated. The simplest fix is one shared column list per group, as `ProjectColumns` already does for the two project tables. Merging whole components is not needed.

## 11. Usage Statistics & Metrics

Section 3 explains how each figure is counted.

| Measure | Count |
|---|---|
| Tables in the product | 124 |
| Rendered usages of those tables | 153 |
| Pages with tables | 50 |
| Shared table components | 3 (`Table`, `DataTable`, `TreeTable`) |
| Pages using a shared table component | 46 (43 use `DataTable`) |
| Feature components containing a table | 117 |
| `DataTable` (shadcn look, TanStack logic) | 98 tables, 122 usages |
| Shadcn `Table` used directly | 8 tables, 10 usages |
| `TreeTable` | 1 table, 1 usage |
| Native `<table>` | 11 tables, 12 usages |
| MUI `Table` | 4 tables, 6 usages |
| MUI `Box` as a table | 2 tables, 2 usages |
| MUI X DataGrid, react-bootstrap `Table`, other libraries | 0 live tables |
| Tables in a duplicate group | 44 (20 clear, 24 potential) |
| **Tables to migrate** | **17, in 14 files** |
| Files to modify, delete, create | See section 17 |

## 12. Shadcn Table Standardization Strategy

**Target:** every table is drawn by the shadcn `Table`, either directly or through `DataTable`.

**Proposed rule:**

| If the table is | Use |
|---|---|
| A list of records that people sort, search, filter, page or export | `DataTable` |
| Small and fixed, nested in a row or dialog, editable, or a summary with totals | shadcn `Table` |
| A hierarchy | `TreeTable` |

Never use a native `<table>`, MUI `Table`, `Box component="table"` or react-bootstrap `Table` in feature code.

**This changes a written rule.** [HANDBOOK.md](HANDBOOK.md) and [DRY.md](DRY.md) currently say `DataTable` only, never a one-off `<Table>`. A 3-row total does not need search, column tools and paging, and 8 live tables already use the plain `Table` well. If the rule stays as it is, those 8 become extra migration work.

## 13. Migration Scope & Impact Analysis

| # | Table | File | Now | Move to |
|---|---|---|---|---|
| 1 | Role conflicts | [RoleAccessEditor.tsx:245](../src/app/pages/company/settings/RoleAccessEditor.tsx#L245) | Native `<table>` | shadcn Table; keep the checkbox column |
| 2 | Commercials breakdown | [CommercialsSection.tsx:55](../src/app/pages/employee/entity/detail/sections/CommercialsSection.tsx#L55) | Native `<table>` | shadcn Table with `TableFooter` |
| 3 | Bulk import preview | [LeadBulkImport.tsx:448](../src/app/pages/employee/leads/lead/LeadBulkImport.tsx#L448) | MUI Table | DataTable with `virtualized` |
| 4 | KPI factors by section | [KPISettings.tsx:369](../src/app/pages/employee/loans/admin/views/KPISettings.tsx#L369) | Native `<table>` | shadcn Table |
| 5 | Meeting agenda | [MeetingsAgendaHubTab.tsx:2954](../src/app/pages/employee/meetings/tabs/MeetingsAgendaHubTab.tsx#L2954) | MUI `Box` as table | shadcn Table; keep the checkbox column |
| 6 | Yearly salary breakdown | [SalaryBreakdownTable.tsx:345](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/components/salary/SalaryBreakdownTable.tsx#L345) | MUI Table | DataTable |
| 7 | Team card members | [TasksMainCalenderPage.tsx:151](../src/app/pages/employee/tasks/calender/TasksMainCalenderPage.tsx#L151) | Native `<table>` | shadcn Table |
| 8 | Team members | [TeamForm.tsx:592](../src/app/pages/employee/tasks/calender/component/TeamForm.tsx#L592) | Native `<table>` | shadcn Table |
| 9 | Employee picker | [TeamForm.tsx:834](../src/app/pages/employee/tasks/calender/component/TeamForm.tsx#L834) | Native `<table>` | DataTable with `selectable` |
| 10 | Task list | [TaskTable.tsx:99](../src/app/pages/employee/tasks/components/TaskTable.tsx#L99) | MUI Table | DataTable with `rowCount` |
| 11 | Task time log (list view) | [TaskTimePanel.tsx:730](../src/app/pages/employee/tasks/components/TaskTimePanel.tsx#L730) | MUI Table | DataTable |
| 12 | Category revision history | [CategoryRevisionHistory.tsx:165](../src/modules/audit/CategoryRevisionHistory.tsx#L165) | MUI `Box` as table | shadcn Table |
| 13 | Deductions | [DeductionPanel.tsx:188](../src/modules/payroll/components/common/DeductionPanel.tsx#L188) | Native `<table>` | shadcn Table |
| 14 | Deduction components | [DeductionPanel.tsx:319](../src/modules/payroll/components/common/DeductionPanel.tsx#L319) | Native `<table>` | shadcn Table |
| 15 | Payroll breakdown | [BreakdownTable.tsx:158](../src/modules/payroll/components/table/BreakdownTable.tsx#L158) | Native `<table>` | shadcn Table |
| 16 | Payroll breakdown components | [BreakdownTable.tsx:222](../src/modules/payroll/components/table/BreakdownTable.tsx#L222) | Native `<table>` | shadcn Table |
| 17 | Payout details | [PaymentDetailsTable.tsx:247](../src/modules/payroll/components/table/PaymentDetailsTable.tsx#L247) | Native `<table>` | DataTable with `renderCard` |

Pages affected (13): Roles and permissions, Lead / Project details, Leads, Projects, Lead wizard, Company details, KPIs, Meetings, Salary, Employee details, Tasks, Task details, Tasks calendar.

**What people will notice:** the migrated tables take on the kit's look and dark mode. Those moved to `DataTable` also gain search, sorting and column tools. Each table's data, permissions and actions must stay the same.

## 14. Recommended Shared Architecture

Keep the three components that exist. Do not add a wrapper, a second table component or a new library.

| Need | Recommendation |
|---|---|
| Primitives | `src/ds/ui/table.tsx` stays the only place that draws a table |
| Composition | The feature owns its columns and data; the kit owns the look and behaviour |
| Sorting, filtering, column visibility | Built into `DataTable`. Reuse `dateColumn`, `textColumn` and `actionsColumn` |
| Pagination | Built in. For server paging pass `rowCount` and keep the page in the feature, as the Employees list does |
| Row selection | `selectable` with `selectionActions`, and always `getRowId` |
| Loading, empty and error states | Pass `loading`, `error` and, where useful, `empty`. Treat `error` as required on any table that loads from the API |
| Phones | `renderCard` for tables with many columns; otherwise the built-in horizontal scroll. Replace the hand-made phone lists in payroll |
| Styling and design tokens | Theme tokens only. No hex colours, no arbitrary sizes, no MUI overrides |
| Storybook | Coverage is good: 37 `DataTable` stories plus the export, `Table` and `TreeTable` stories. Add one `Table` story with a total row when the first summary table moves |

**One kit problem to plan for.** `data-table.tsx` has 1,701 lines and its stories file 1,103, both over the 600-line limit in `AGENTS.md`. The split is already tracked in [FUTURE_ENHANCEMENTS.md](FUTURE_ENHANCEMENTS.md) and does not block this migration.

## 15. Migration Risks & Considerations

**Problems that exist today**

| Problem | Where | Effect |
|---|---|---|
| Page controls hidden by a global rule | [main.css:675](../src/main.css#L675) hides every `.MuiTablePagination-root`; [TaskTable.tsx:229](../src/app/pages/employee/tasks/components/TaskTable.tsx#L229) still relies on it | In the Tasks list view and Employee details → Tasks, only the first 25 tasks can be reached. Confirm in the browser, then fix first |
| Old styles with `!important` | [main.css:586](../src/main.css#L586) to about line 815 | Light-only colours on the MUI tables, so dark mode does not work there |
| No error state | 48 `DataTable`s pass `loading` but not `error` | A failed load looks like an empty table |
| Text mistakes | "Salary Statu" at [SalaryBreakdownTable.tsx:359](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/components/salary/SalaryBreakdownTable.tsx#L359); "ecustom Rules Schema" at [CustomRules.tsx:238](../src/app/pages/employee/salary/admin/views/salary-configuration/CustomRules.tsx#L238) | The first is visible. The second is the table's caption |
| Layout not remembered | 4 `DataTable`s have no `stateKey`: `BiometricDevicesModal`, `PlatformHomePage`, `PlatformSupportPage`, `PlatformTenantsPage` | Column choices are lost on reload |

**Risks while migrating**

| Risk | How to handle it |
|---|---|
| Salary and payroll tables show money and hide some amounts | Keep the masking exactly. Compare figures before and after on the same employee |
| `TaskTable` sorts and pages on the server | Use `rowCount` with controlled sorting and paging. Do not let the browser sort one page only |
| `SalaryBreakdownTable` and the revision history build columns from data | Build the columns from the same source and test with different years and revisions |
| Selection tables (role conflicts, employee picker, agenda) | Keep the selected ids and the "select all" behaviour the same |
| Very large files: `MeetingsAgendaHubTab` 3,035 lines, `TeamForm` 1,040, `TaskTimePanel` 835, `TasksMainCalenderPage` 818, `KPISettings` 792, `LeadBulkImport` 675 | Move the table into its own file as part of the change, so the big file shrinks |
| `DataTable` also remembers selected rows between visits when `stateKey` is set | Fine for most lists. Check it is wanted before adding bulk actions to payments |

## 16. Recommended Migration Phases

| Phase | Work | Tables |
|---|---|---|
| 0. Decide and fix | Agree the rule in section 12. Confirm and fix the hidden Tasks page controls | 0 |
| 1. Record lists to `DataTable` | Task list, task time log, bulk import preview, payout details, yearly salary breakdown, employee picker | 6 |
| 2. Small tables to shadcn `Table` | Payroll breakdowns (4), commercials, KPI factors, role conflicts, team tables (2), agenda, revision history | 11 |
| 3. Clean up | Delete unused files, the old table styles, and the Metronic demo with `react-table` | 0 |
| 4. Optional | Shared column lists for the duplicate groups, `error` on every loading table, `div` tables from section 8 | 0 |

Phase 3 removes the old styles only after phase 1, because the four MUI tables use them until then. Each table should be its own small change, checked on desktop, on a phone and in dark mode.

## 17. Files to Modify / Create / Delete

| Work | Modify | Delete | Create |
|---|---|---|---|
| Migration (17 tables) | 14 | 0 | 0 |
| Clean-up | 7 | 27 | 0 |
| Metronic demo, if approved | 6 | 43 | 0 |
| Documentation | 5 | 0 | 0 |
| **Total** | **32** | **70** | **0** |

Splitting the very large files would add a few new files. That is a choice made during the work, so it is not counted.

**Modify for the migration (14):** the files in the section 13 table.

**Modify for the clean-up (7):**

- `src/main.css`: remove the old table styles.
- `src/app/pages/employee/calendar/views/RenameHoliday.tsx`: remove the old MUI overrides.
- `src/app/pages/employee/companies/crmListRowSx.ts`: remove two functions nobody calls. Its constants are used.
- `src/app/routing/PrivateRoutes.tsx`, `src/app/pages/employee/companies/contacts/contactsNavbar.tsx`, `src/app/pages/employee/loans/personal/views/LoanDetails.tsx`: remove imports of unused files.
- `.eslint-legacy-ui-baseline.cjs`: regenerate with its script.

**Delete in the clean-up (27):**

| Folder | Files |
|---|---|
| `src/app/pages/approvals/` | `ApprovalAuditPanel.tsx` |
| `src/app/pages/company/masters/` | `EmployeeTypes.tsx` |
| `src/app/pages/dashboard/` | `RemindersTable.tsx` |
| `src/app/pages/my-team/Approvals/` | `DomainApprovalQueue.tsx`, and 5 wrappers around it: `AttendanceApprovals.tsx`, `LeaveApprovals.tsx`, `OtherApprovals.tsx`, `ReimbursementApprovals.tsx`, `TaskApprovals.tsx` |
| `src/app/pages/employee/` | `PublicHolidaysList.tsx` |
| `src/app/pages/employee/attendance/admin/views/overview/` | `HRPendingAttendanceRequests.tsx`, `HRPendingLeaveRequests.tsx`, `OpenLeaveRequests.tsx` |
| `src/app/pages/employee/attendance/views/` | `Today.tsx` |
| `src/app/pages/employee/companies/contacts/components/` | `ContactLeadsOverview.tsx` |
| `src/app/pages/employee/leads/lead/components/` | `FeeBreakupTable.tsx`, `MeetingConfigurationTable.tsx`, `PercentageConfigurationTable.tsx` |
| `src/app/pages/employee/loans/personal/components/` | `InstallmentAndPayment.tsx` |
| `src/app/pages/employee/projects/project/components/` | `ProjectsOverviewById.tsx` |
| `src/app/pages/employee/salary/admin/` | `MonthlySalaryEmployData.tsx` |
| `src/app/pages/employee/salary/personal/views/my-salary/Toggle/` | `DetailedReports.tsx` |
| `src/app/pages/employee/tasks/tasks/components/` | `TaskTimesheet.tsx`, `TaskDetails.tsx` |
| `src/hooks/` | `useTablePreferences.ts` |
| `scripts/` | `_patch_mrt_search.mjs`, `_probe_mrt.mjs` |

Check each file again just before deleting it, in case someone has started using it.

**Metronic demo, if approved:**

- Delete 43 files: the 13 `TablesWidget` files, `src/app/modules/widgets/components/Tables.tsx`, and the 29 files in `src/app/modules/apps/user-management/`.
- Modify 6 more files: `src/_metronic/partials/widgets/index.ts`, `WidgetsPage.tsx`, `package.json`, the lockfile, `vite.config.ts` and `pnpm-workspace.yaml`. `PrivateRoutes.tsx` changes too, and is already counted above.

**Documentation (5):** `HANDBOOK.md` and `DRY.md` (the rule), `docs/Cleaning-docs/COMPONENT_USAGE.md` (has no table section yet), `src/app/modules/common/components/ui/README.md` (still mentions MaterialTable), and the Storybook kit map (its `DataTable` feature list is out of date).

## 18. ProjectInventory Updates

[PROJECT-INVENTORY.md](PROJECT-INVENTORY.md) had no table entry. One row, **Table / Data Table**, was added in the existing format. It records the shared components, where tables are used, the libraries, the 17 tables to migrate, the target and a link to this audit.

Update that row as each phase finishes: move the migrated files from "To migrate" to the shared component they now use, and change the date.

## 19. Final Recommendations

1. **Confirm and fix the hidden Tasks page controls first.** It affects daily work and does not need to wait for the migration.
2. **Accept the rule in section 12:** `DataTable` for lists of records, shadcn `Table` for small and fixed tables.
3. **Migrate the 17 tables in two phases,** lists first, one table per change.
4. **Delete the 27 unused files** once the team confirms none are planned work.
5. **Delete the Metronic demo and `react-table`** if nobody uses those pages.
6. **Do not build anything new.** The three shared components cover every table found.

**Decisions needed before work starts:** the rule wording (2), the unused files (4) and the demo pages (5).
