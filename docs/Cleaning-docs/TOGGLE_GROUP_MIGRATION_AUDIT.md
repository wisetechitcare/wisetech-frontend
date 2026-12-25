# Toggle Group Migration

Updated 24 Dec 2026 on `codebase-revamp`. Only genuine segmented controls use the shared [toggle-group.tsx](../../src/ds/ui/toggle-group.tsx). Tabs, filters and separate buttons that were converted by mistake have their original design back.

Rule: rows of buttons are not automatically a Toggle Group. Convert only a control that was already drawn as one joined, single-choice switch.

App (local): <http://localhost:5173>. Storybook (local): <http://localhost:6006>. Pages need a signed-in user; replace `:id` and similar with a real record's id.

## On Toggle Group: 32 files, 34 switches

What changed in each: the switch is now the shared Toggle Group, drawn as one joined outline with the chosen option in the brand colour. Options, labels and behaviour are the same. The view switches also use the kit's own icons.

The links work only with the local app running, because none of this is committed or deployed.

### Employees: Cards / table

- **URL:** <http://localhost:5173/employees/employees>
- **Before:** The old icon switch (`ViewModeSwitch`, MUI)
- **File:** [EmployeeListContent.tsx](../../src/app/pages/employee/EmployeeListContent.tsx)

### Public holidays: Cards / list

- **URL:** <http://localhost:5173/employees/calendar/holidays>
- **Before:** The old icon switch (`ViewModeSwitch`, MUI)
- **File:** [PublicHolidayListTwo.tsx](../../src/app/pages/employee/calendar/views/PublicHolidayListTwo.tsx)

### My Documents: Grid / list

- **URL:** <http://localhost:5173/my-documents>, `http://localhost:5173/employee/documents/:employeeId`
- **Before:** The old icon switch (`ViewModeSwitch`, MUI)
- **File:** [DocumentVaultView.tsx](../../src/app/pages/employee/documents/DocumentVaultView.tsx)

### File explorer: File layout

- **URL:** <http://localhost:5173/leads/files>, `http://localhost:5173/leads/:id/documents`, `http://localhost:5173/project/:id/documents`
- **Before:** The old icon switch (`ViewModeSwitch`, MUI)
- **File:** [ExplorerToolbar.tsx](../../src/app/pages/employee/leads/lead/components/dms/components/ExplorerToolbar.tsx)

### Recruitment, Candidates: Cards / list

- **URL:** <http://localhost:5173/recruitment/candidates>
- **Before:** The old icon switch (`ViewModeSwitch`, MUI)
- **File:** [CandidatesView.tsx](../../src/app/pages/employee/recruitment/CandidatesView.tsx)

### Recruitment, Pipeline: Board / list

- **URL:** <http://localhost:5173/recruitment/pipeline>
- **Before:** The old icon switch (`ViewModeSwitch`, MUI)
- **File:** [PipelineView.tsx](../../src/app/pages/employee/recruitment/PipelineView.tsx)

### Recruitment, Job Adverts: Cards / list

- **URL:** <http://localhost:5173/recruitment/job-adverts>
- **Before:** The old icon switch (`ViewModeSwitch`, MUI)
- **File:** [PostingsView.tsx](../../src/app/pages/employee/recruitment/PostingsView.tsx)

### Recruitment, Roles: Cards / list

- **URL:** <http://localhost:5173/recruitment/roles>
- **Before:** The old icon switch (`ViewModeSwitch`, MUI)
- **File:** [RequisitionsView.tsx](../../src/app/pages/employee/recruitment/RequisitionsView.tsx)

### Tasks: Kanban / table

- **URL:** <http://localhost:5173/tasks/tasks>
- **Before:** The old icon switch (`ViewModeSwitch`, MUI)
- **File:** [TasksWorkspace.tsx](../../src/app/pages/employee/tasks/TasksWorkspace.tsx)

### Tasks, Configure → Stages tab: Grid / list

- **URL:** <http://localhost:5173/tasks/configure>
- **Before:** The old icon switch (`ViewModeSwitch`, MUI)
- **File:** [TasksConfigure.tsx](../../src/app/pages/employee/tasks/configure/TasksConfigure.tsx)

### Task → Time tab: Grid / list

- **URL:** `http://localhost:5173/tasks/:taskId`
- **Before:** The old icon switch (`ViewModeSwitch`, MUI)
- **File:** [TaskTimePanel.tsx](../../src/app/pages/employee/tasks/components/TaskTimePanel.tsx)

The "Involvement chart" on/off button beside it is now the kit `Toggle`, because its old styles were part of `ViewModeSwitch`.

### Dashboard, To-do card: To-do filter

- **URL:** <http://localhost:5173/dashboard>
- **Before:** The old `SegmentedControl` (MUI)
- **File:** [Todo.tsx](../../src/app/pages/dashboard/Todo.tsx)

### Profile photo editor: Crop / Filter / Adjust

- **URL:** <http://localhost:5173/employees/create-new>, `http://localhost:5173/employees/edit/:employeeId`, <http://localhost:5173/recruitment/candidates/new>, `http://localhost:5173/recruitment/candidates/:applicantId/edit`
- **Before:** The old `SegmentedControl` (MUI)
- **File:** [PhotoEditorModal.tsx](../../src/app/pages/employee/wizard/forms/PhotoEditorModal.tsx)

### Project → Timesheet tab: Timesheet filter with counts

- **URL:** `http://localhost:5173/project/:id/timesheet`
- **Before:** The old `SegmentedControl` (MUI)
- **Now:** `SegmentedFilter`, the shared count filter built on Toggle Group. New look: a dot before each label, the count without brackets, 36px tall instead of 32px
- **File:** [ProjectTimesheetSection.tsx](../../src/app/pages/employee/entity/detail/sections/ProjectTimesheetSection.tsx)

### Contacts → Google import, after connecting an account: Import filter with counts

- **URL:** <http://localhost:5173/contacts/contacts>
- **Before:** The old `SegmentedControl` (MUI)
- **Now:** `SegmentedFilter`, the shared count filter built on Toggle Group. New look: a dot before each label, the count without brackets, 36px tall instead of 32px
- **File:** [GoogleContactsImportDialog.tsx](../../src/app/pages/employee/companies/contacts/components/GoogleContactsImportDialog.tsx)

### Contacts, once Google contacts were imported: Contact view with counts

- **URL:** <http://localhost:5173/contacts/contacts>
- **Before:** The old `SegmentedControl` (MUI)
- **File:** [ClientContactsMain.tsx](../../src/app/pages/employee/companies/contacts/ClientContactsMain.tsx)

### Dashboard, Upcoming card: Upcoming items filter

- **URL:** <http://localhost:5173/dashboard>
- **Before:** The old `SegmentedControl` (MUI)
- **File:** [UpcomingThings.tsx](../../src/app/pages/dashboard/UpcomingThings.tsx)

### Leads → Bulk import → review step: 9-option match filter

- **URL:** <http://localhost:5173/leads/leads>
- **Before:** The old `SegmentedControl` (MUI)
- **File:** [MatchReviewTable.tsx](../../src/app/pages/employee/leads/lead/legacy-migration/MatchReviewTable.tsx)

### Attendance correction dialog: Attendance request type

- **URL:** <http://localhost:5173/employee/attendance-and-leaves/overview>, <http://localhost:5173/employee/attendance-and-leaves/my-attendance>, <http://localhost:5173/employees/attendance-and-leaves/overview>
- **Before:** The old `SegmentedControl` (MUI)
- **File:** [AttendanceRequestFields.tsx](../../src/app/modules/common/components/attendance/AttendanceRequestFields.tsx)

### Schedule meeting dialog: Meeting form choice

- **URL:** <http://localhost:5173/employees/calendar/calendar>, <http://localhost:5173/employees/calendar/meetings>, <http://localhost:5173/employees/meetings/all-meetings>, <http://localhost:5173/employees/meetings/agenda>, <http://localhost:5173/leads/leads>, <http://localhost:5173/tasks/tasks>, `http://localhost:5173/project/:id/meetings`, `http://localhost:5173/contacts/:contactId/meetings`
- **Before:** The old `SegmentedControl` (MUI)
- **File:** [MeetingFormBody.tsx](../../src/app/pages/employee/MeetingFormBody.tsx)

### Companies overview: By Type / By Sub-service

- **URL:** <http://localhost:5173/companies/overview>
- **Before:** Buttons styled by hand in this file
- **File:** [CompaniesByTypeChart.tsx](../../src/app/pages/employee/companies/companyOverview/components/CompaniesByTypeChart.tsx)

### Projects overview: External team mode

- **URL:** <http://localhost:5173/projects/overview>
- **Before:** Buttons styled by hand in this file
- **File:** [ProjectTeamsSection.tsx](../../src/app/pages/employee/projects/overview/ProjectTeamsSection.tsx)

### Lead or project → Audit tab: Audit view mode

- **URL:** `http://localhost:5173/leads/:id/audit`, `http://localhost:5173/project/:id/audit`
- **Before:** Buttons styled by hand in this file
- **File:** [AuditSection.tsx](../../src/app/pages/employee/entity/detail/sections/AuditSection.tsx)

### Audit → Compare: Unified / Side by side

- **URL:** `http://localhost:5173/leads/:id/audit`, `http://localhost:5173/project/:id/audit`, <http://localhost:5173/recruitment/pipeline>, `http://localhost:5173/recruitment/jobs/:requisitionId/edit`
- **Before:** Buttons styled by hand in this file
- **File:** [DiffViewer.tsx](../../src/modules/audit/DiffViewer.tsx)

### Leads overview: Client analysis view

- **URL:** <http://localhost:5173/leads/overview>
- **Before:** Buttons styled by hand in this file
- **File:** [ClientAnalysisSection.tsx](../../src/app/pages/dashboard/leadAnalytics/ClientAnalysisSection.tsx)

### Settings → Appearance: Theme mode

- **URL:** <http://localhost:5173/admin/app-settings?area=appearance>
- **Before:** The old `SegmentedControl` (MUI)
- **File:** [AppearancePanel.tsx](../../src/app/pages/admin/settings/AppearancePanel.tsx)

### Settings → Appearance: Interface style (2)

- **URL:** <http://localhost:5173/admin/app-settings?area=appearance>
- **Before:** Toggle Group with separate buttons; now joined
- **File:** [SurfaceStyleSection.tsx](../../src/app/pages/admin/settings/SurfaceStyleSection.tsx)

### Settings → Date & Time: Time format (2)

- **URL:** <http://localhost:5173/admin/app-settings?area=date-time>
- **Before:** The old `SegmentedControl` (MUI)
- **File:** [DateTimePanel.tsx](../../src/app/pages/admin/settings/DateTimePanel.tsx)

### Announcement dialog: Announcement audience

- **URL:** <http://localhost:5173/company/announcements>, <http://localhost:5173/dashboard>
- **Before:** The old `SegmentedControl` (MUI)
- **File:** [AnnouncementFormDialog.tsx](../../src/app/pages/company/announcement/AnnouncementFormDialog.tsx)

### Roles & Permissions, and an employee's access tab: Access view

- **URL:** <http://localhost:5173/admin/roles-permissions>, Employee → access tab
- **Before:** The old `SegmentedControl` (MUI)
- **File:** [AccessControlTree.tsx](../../src/app/pages/employee/components/AccessControlTree.tsx)

### Notifications → assigned tasks: Assigned tasks filter

- **URL:** <http://localhost:5173/employees/notifications>
- **Before:** The old `SegmentedControl` (MUI)
- **File:** [AssignedTasksInbox.tsx](../../src/app/pages/employee/notifications/AssignedTasksInbox.tsx)

### Calendar → birthday card: Portrait / Landscape

- **URL:** <http://localhost:5173/employees/calendar/calendar>
- **Before:** MUI's toggle buttons
- **File:** [BirthdayCardDialog.tsx](../../src/app/pages/employee/components/birthdaycard/BirthdayCardDialog.tsx)

## Restored to the original design

| Switch | File | Original design | Screen URL |
|---|---|---|---|
| Period | [AnalyticsTab.tsx](../../src/app/modules/common/components/AnalyticsTab.tsx) | Tabs | `http://localhost:5173/companies/:companyId/lead-reference`<br>`http://localhost:5173/companies/:companyId/references`<br>`http://localhost:5173/companies/:companyId/projects`<br>`http://localhost:5173/contacts/:contactId/lead-reference`<br>`http://localhost:5173/contacts/:contactId/company-references`<br>`http://localhost:5173/contacts/:contactId/projects` |
| Period | [DashboardLeaderboard.tsx](../../src/app/pages/dashboard/DashboardLeaderboard.tsx) | Tabs | <http://localhost:5173/dashboard> |
| Period | [AttendanceGraphicalToggle.tsx](../../src/app/pages/employee/attendance/personal/views/my-attendance/AttendanceGraphicalToggle.tsx) | Tabs | <http://localhost:5173/employee/attendance-and-leaves/my-attendance><br><http://localhost:5173/employees/attendance-and-leaves/individual><br><http://localhost:5173/my-team/overview/individual><br>`http://localhost:5173/employees/:employeeId/attendance` |
| Period | [CalenderToggle.tsx](../../src/app/pages/employee/companies/calender/component/CalenderToggle.tsx) | Tabs | <http://localhost:5173/contacts/calendar> |
| Period | [IncrementView.tsx](../../src/app/pages/employee/increment/IncrementView.tsx) | Tabs | <http://localhost:5173/finance/increment/my-increment><br><http://localhost:5173/finance/increment/employee-increment><br>`http://localhost:5173/employees/:employeeId/increment` |
| Period | [MaterialToggleLeaderboard.tsx](../../src/app/pages/employee/kpis/MaterialToggleLeaderboard.tsx) | Tabs | <http://localhost:5173/employee/report/kpis/leaderboard> |
| Period | [KpiGraphicalToggle.tsx](../../src/app/pages/employee/kpis/personal/views/my-kpi/KpiGraphicalToggle.tsx) | Tabs | <http://localhost:5173/dashboard><br><http://localhost:5173/employee/report/kpis/my-kpi><br><http://localhost:5173/employee/report/kpis/search-employees><br>`http://localhost:5173/employees/:employeeId/kpi` |
| Period | [ProjectOverview.tsx](../../src/app/pages/employee/projects/overview/ProjectOverview.tsx) | Tabs | <http://localhost:5173/projects/overview> |
| Period | [ProjectOverview.tsx](../../src/app/pages/employee/projects/overview/ProjectOverview.tsx) | Tabs | <http://localhost:5173/projects/overview> |
| Period | [AllEmployee.tsx](../../src/app/pages/employee/reimbursement/views/admin/AllEmployee.tsx) | Tabs | <http://localhost:5173/finance/reimbursements/reimbursement-details> |
| Period | [SalaryPeriodToolbar.tsx](../../src/app/pages/employee/salary/components/SalaryPeriodToolbar.tsx) | Tabs | <http://localhost:5173/finance/salary/employee-payrolls> |
| Period | [SalaryReportToggle.tsx](../../src/app/pages/employee/salary/personal/views/my-salary/Toggle/SalaryReportToggle.tsx) | Tabs | <http://localhost:5173/finance/salary/my-salary><br>`http://localhost:5173/employees/:employeeId/salary` |
| Period | [MyTimeSheetToggle.tsx](../../src/app/pages/employee/timesheet/mytimesheet/component/MyTimeSheetToggle.tsx) | Tabs | <http://localhost:5173/tasks/timesheet><br><http://localhost:5173/tasks/employee-timesheet><br>`http://localhost:5173/employees/:employeeId/timesheets` |
| Shared period filter | [PeriodFilter.tsx](../../src/app/modules/common/components/PeriodFilter.tsx) | Tabs | <http://localhost:5173/dashboard><br><http://localhost:5173/employees/attendance-and-leaves/overview><br><http://localhost:5173/my-team/overview/overview><br><http://localhost:5173/recruitment/overview><br><http://localhost:5173/tasks/overview><br><http://localhost:5173/leads/overview> |
| Shared period filter | [TimePeriodSelector.tsx](../../src/app/modules/common/components/TimePeriodSelector.tsx) | Tabs | <http://localhost:5173/leads/leads><br><http://localhost:5173/projects/projects> |
| Period | [PaymentTab.tsx](../../src/app/pages/employee/reimbursement/views/admin/PaymentTab.tsx) | Tabs | <http://localhost:5173/finance/reimbursements/payment> |
| Media type | [MediaGalleryScreen.tsx](../../src/app/modules/project-gallery/MediaGalleryScreen.tsx) | Tabs | `http://localhost:5173/project/:id/gallery` |
| Grid / List | [MediaGalleryScreen.tsx](../../src/app/modules/project-gallery/MediaGalleryScreen.tsx) | Tabs | `http://localhost:5173/project/:id/gallery` |
| Upload destination | [UploadPanel.tsx](../../src/app/modules/project-gallery/UploadPanel.tsx) | Tabs | `http://localhost:5173/project/:id/gallery` |
| All / PDFs / Images | [CompanyCatalogue.tsx](../../src/app/pages/employee/companies/companies/components/CompanyCatalogue.tsx) | Tabs | <http://localhost:5173/catalogues><br>`http://localhost:5173/companies/:companyId/catalogue` |
| Grid / List | [CompanyCatalogue.tsx](../../src/app/pages/employee/companies/companies/components/CompanyCatalogue.tsx) | Tabs | <http://localhost:5173/catalogues><br>`http://localhost:5173/companies/:companyId/catalogue` |
| Deliverables filter | [ProjectBillingToolbar.tsx](../../src/app/pages/billing/project/ProjectBillingToolbar.tsx) | Tabs | `http://localhost:5173/project/:id/billing` |
| Billing document type | [BillPath.tsx](../../src/app/pages/billing/project/BillPath.tsx) | Tabs | `http://localhost:5173/project/:id/billing` |
| Bill a total / Pick stages | [BillDialogs.tsx](../../src/app/pages/billing/project/BillDialogs.tsx) | Tabs | `http://localhost:5173/project/:id/billing` |
| Document setting | [controls.tsx](../../src/modules/document-editor/controls.tsx) | Tabs | `http://localhost:5173/billing/documents/:id/edit`<br><http://localhost:5173/employees/meetings/agenda> |
| Result type with counts | [SearchResultsPage.tsx](../../src/app/pages/employee/search/SearchResultsPage.tsx) | Separate rounded buttons | <http://localhost:5173/search-results> |
| Search type | [GlobalSearch.tsx](../../src/app/modules/common/components/GlobalSearch/GlobalSearch.tsx) | Separate rounded buttons | Every page after sign-in |
| Read state | [NotificationFilters.tsx](../../src/components/notifications/components/NotificationFilters.tsx) | Filter buttons | Every page after sign-in |
| Project filter with counts | [ManagerHandoverDialog.tsx](../../src/app/modules/common/components/ManagerHandoverDialog.tsx) | Tab filter with counts | `http://localhost:5173/employees/edit/:employeeId` |
| All / International | [Map.tsx](../../src/app/pages/employee/companies/companyOverview/components/Map.tsx) | Separate rounded buttons | <http://localhost:5173/companies/map><br><http://localhost:5173/contacts/map><br><http://localhost:5173/projects/map> |
| From preset / Custom name | [TaskFormDialog.tsx](../../src/app/pages/employee/tasks/components/TaskFormDialog.tsx) | Separate rounded buttons | <http://localhost:5173/dashboard><br><http://localhost:5173/tasks/tasks><br>`http://localhost:5173/tasks/:taskId`<br>`http://localhost:5173/project/:id/tasks` |
| Notification filter | [Notifications.tsx](../../src/app/pages/employee/notifications/Notifications.tsx) | Separate rounded buttons | <http://localhost:5173/employees/notifications> |
| Meeting format | [MeetingFormBody.tsx](../../src/app/pages/employee/MeetingFormBody.tsx) | Separate rounded buttons | <http://localhost:5173/employees/calendar/calendar><br><http://localhost:5173/employees/calendar/meetings><br><http://localhost:5173/employees/meetings/all-meetings><br><http://localhost:5173/employees/meetings/agenda><br><http://localhost:5173/leads/leads><br><http://localhost:5173/tasks/tasks><br>`http://localhost:5173/project/:id/meetings`<br>`http://localhost:5173/contacts/:contactId/meetings` |
| Period | [ReimbursementPeriodBar.tsx](../../src/app/pages/employee/reimbursement/components/ReimbursementPeriodBar.tsx) | Tabs | <http://localhost:5173/finance/reimbursements/my-reimbursements><br><http://localhost:5173/finance/reimbursements/search-employee> |
| Photos from | [GalleryDialogs.tsx](../../src/app/modules/project-gallery/GalleryDialogs.tsx) | Tabs | `http://localhost:5173/project/:id/gallery` → Choose Cover |
| Category filter | [DeductionMaster.tsx](../../src/app/pages/employee/salary/admin/views/salary-configuration/DeductionMaster.tsx) | Separate rounded buttons (MUI) | Salary configuration → deductions |
| Meal preference | [CandidateMealSection.tsx](../../src/app/pages/employee/recruitment/CandidateMealSection.tsx) | Separate Toggle Group buttons that wrap | `http://localhost:5173/recruitment/candidates/:applicantId/edit` |

## Still to decide

| Switch | File | Why it waits |
|---|---|---|
| Inquiry / Received | `MonthlyLeadsChart.tsx` | Joined track; uncommitted edits from other work |
| Inquiry / Received | `YearlyPerformanceAnalytics.tsx` | Joined track; uncommitted edits from other work |
| Compact / Digits | `MonthlyBarWithTarget.tsx` | Joined track; uncommitted edits from other work |

## Not on any screen

These five have a hand-built switch but no URL, because nothing in the app renders them.
They were not migrated; decide separately whether to delete them.

| Switch | Location | Why it has no URL |
|---|---|---|
| Approval status | [DomainApprovalQueue.tsx:899](../../src/app/pages/my-team/Approvals/DomainApprovalQueue.tsx#L899) | Only used by five approval pages that nothing imports |
| Billable filter | [TaskTimesheet.tsx:353](../../src/app/pages/employee/tasks/tasks/components/TaskTimesheet.tsx#L353) | Only used by TaskDetails, which no route renders |
| Billable filter | [ProjectTimeSheets.tsx:96](../../src/app/pages/employee/projects/project/components/ProjectTimeSheets.tsx#L96) | Only used by TaskDetails, which no route renders |
| Received / Sent | [RemindersTable.tsx:165](../../src/app/pages/dashboard/RemindersTable.tsx#L165) | Nothing imports it |
| Volume / Value | [YearlyGrowthChart.tsx:132](../../src/app/pages/dashboard/leadAnalytics/YearlyGrowthChart.tsx#L132) | Exported, but never rendered |

## Removed

`SegmentedControl`, `ViewModeSwitch` with its six presets, `StatusToggle` and `DensityToggle`: nothing used them any more. `PeriodTabs` stays; 16 files use it.
