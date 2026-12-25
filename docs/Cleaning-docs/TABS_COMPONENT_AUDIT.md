# Tabs Component Audit

25 Dec 2026, branch `codebase-revamp`. This describes the shared Tabs as they are after the cleanup of the same day. How to use them is in [COMPONENT_USAGE.md](COMPONENT_USAGE.md). Open work is in [FUTURE_ENHANCEMENTS.md](../FUTURE_ENHANCEMENTS.md), under "Design system".

## 1. Summary

**Keep the component.** `src/ds/ui/tabs.tsx` is shadcn's Base UI Maia Tabs with a few deliberate WiseTech changes. It has no state or hooks of its own. New code uses two variants, `blue` and `pill`, and can draw its tabs from a list.

No screen has moved to the list API yet. The screens move together in a later phase.

## 2. The component

| Part | What it does |
|---|---|
| `Tabs` | Root. Draws the tab bar when it gets `tabs`; otherwise the parts are composed as children |
| `TabsList` | The bar, with `variant`: `blue`, `pill` (default) or `line` |
| `TabsTrigger` | One tab. Adds Title Case to its text, as other kit components do |
| `TabsContent` | Panel. Same as shadcn |
| `ToggleList` | The old name of `TabsList`, for the screens that import it |
| `PageTabs` (`src/ds/patterns/page-tabs.tsx`) | Module bar built on `Tabs`: sticky, icons, counts, hidden tabs, phone layouts |

| Variant | Look | When it does not fit |
|---|---|---|
| `blue` | The app's module bar: brand gradient, every tab is rounded, the selected one is filled | Scrolls sideways |
| `pill` | The app's detail pages: outlined grey track, filled selected tab | Scrolls sideways |
| `line` | Underline. Existing screens only | Does not scroll unless the screen adds it |

**Differences from shadcn, all intentional:**

- The motion comes from Animate UI's Base UI wrapper, as in the rest of the kit.
- The selected tab uses the brand colour instead of the page background.
- `line` tabs keep their natural width, and the underline sits inside the tab.
- `pill` has no sliding indicator: it made the label vanish for a moment on click.

## 3. Where it is used

### Already on the shared component

| Screen / feature | File | Implementation | Category |
|---|---|---|---|
| Configure pages (Attendance, Leads, Projects, Salary, Tasks, Calendar) | [ConfigPageLayout.tsx:77](../../src/app/modules/configuration/ConfigPageLayout.tsx#L77) | `line` | Content tabs |
| Billing document | [DocumentDetailPage.tsx:591](../../src/app/pages/billing/documents/DocumentDetailPage.tsx#L591) | `line` | Content tabs |
| Meeting details | [MeetingsAgendaHubTab.tsx:1554](../../src/app/pages/employee/meetings/tabs/MeetingsAgendaHubTab.tsx#L1554) | `line`; `pill` on phones | Content tabs |
| Reimbursement configuration | [ReimbursementConfiguration.tsx:29](../../src/app/pages/employee/reimbursement/views/admin/ReimbursementConfiguration.tsx#L29) | `pill` | Content tabs |
| Reimbursement payment: Queue / History | [PaymentTab.tsx:330](../../src/app/pages/employee/reimbursement/views/admin/PaymentTab.tsx#L330) | `pill` | Content tabs |
| Document editor: Page / Settings | [DocumentEditor.tsx:377](../../src/modules/document-editor/DocumentEditor.tsx#L377) | `pill` (`ToggleList`) | Content tabs |
| Company branding | [organization/Tabs.tsx:18](../../src/app/pages/company/organization/Tabs.tsx#L18) | `line`, one tab per route | Navigation |
| Billing, Reimbursements, Organization Profile | [BillingLayout.tsx:72](../../src/app/pages/billing/BillingLayout.tsx#L72), [AdminAndEmployeeReimbursementViewer.tsx:157](../../src/app/pages/employee/reimbursement/AdminAndEmployeeReimbursementViewer.tsx#L157), [OrganizationProfileMain.tsx](../../src/app/pages/company/organization/OrganizationProfileMain.tsx) | `PageTabs` | Module navigation |
| Calendars: Day / Week / Month / Year | [event-calendar-toolbar.tsx:55](../../src/ds/patterns/event-calendar-toolbar.tsx#L55) | `pill` (`ToggleList`) | View switcher |
| Project gallery: view, media type, layout, upload target | [MediaGalleryScreen.tsx:388](../../src/app/modules/project-gallery/MediaGalleryScreen.tsx#L388), [UploadPanel.tsx:266](../../src/app/modules/project-gallery/UploadPanel.tsx#L266) | `pill` (`ToggleList`) | View switcher, filter |
| Gallery: choose cover | [GalleryDialogs.tsx:272](../../src/app/modules/project-gallery/GalleryDialogs.tsx#L272) | `pill` | Filter |
| Catalogue: type, layout | [CompanyCatalogue.tsx:681](../../src/app/pages/employee/companies/companies/components/CompanyCatalogue.tsx#L681) | `pill` (`ToggleList`) | Filter, view switcher |
| Billing: trackers, bill path, deliverables filter, billing mode | [trackerKit.tsx:234](../../src/app/pages/billing/components/trackerKit.tsx#L234), [BillPath.tsx:255](../../src/app/pages/billing/project/BillPath.tsx#L255), [ProjectBillingToolbar.tsx:28](../../src/app/pages/billing/project/ProjectBillingToolbar.tsx#L28), [BillDialogs.tsx:362](../../src/app/pages/billing/project/BillDialogs.tsx#L362) | `pill` (`ToggleList`) | View switcher, filter, form choice |
| Document editor settings | [controls.tsx:43](../../src/modules/document-editor/controls.tsx#L43) | `pill` (`ToggleList`) | Form choice |
| My reimbursements period | [ReimbursementPeriodBar.tsx:39](../../src/app/pages/employee/reimbursement/components/ReimbursementPeriodBar.tsx#L39) | `pill` | Period selector |
| Period selectors, including the Leads and Projects tables (Daily to Custom) | [PeriodTabs.tsx](../../src/app/modules/common/components/PeriodTabs.tsx), used in 16 files | `pill` | Period selector |
| Number / Amount | [AnalyticsTab.tsx:126](../../src/app/modules/common/components/AnalyticsTab.tsx#L126), [ProjectOverview.tsx:464](../../src/app/pages/employee/projects/overview/ProjectOverview.tsx#L464), [LeadsOverviewToggle.tsx](../../src/app/pages/employee/leads/overview/components/LeadsOverviewToggle.tsx) | `PeriodTabs` | Value toggle |

### Not on the shared component

| Screen / feature | File | Implementation | Category | Shared component? |
|---|---|---|---|---|
| Module bars: Leads, Projects, Tasks, Salary, Companies, Meetings, Employees and others | [MaterialHeaderTab.tsx](../../src/app/modules/common/components/MaterialHeaderTab.tsx), used in 25 files | MUI Tabs on desktop, hand-built on phones | Module navigation | Yes: `PageTabs`, after its phone fix |
| Lead / project, company, contact and employee details (Leads, Projects, Commercial, Billing …) | [UnderlineTabs, patterns.tsx:635](../../src/app/modules/common/components/ui/patterns.tsx#L635), 4 screens | Hand-built on MUI | Content tabs | Yes: `pill` has the same look |
| Lead and project overview: Summary / Services & Insights / Sources / Location | [AnalyticsTabs.tsx:76](../../src/app/pages/dashboard/leadAnalytics/AnalyticsTabs.tsx#L76) | Hand-built, fixed light colours | Content tabs | Yes, but the look changes |
| Service / category breakdown card | [ServiceCategoryTabs.tsx:42](../../src/app/pages/dashboard/leadAnalytics/ServiceCategoryTabs.tsx#L42) | Hand-built, fixed light colours | Content tabs | Yes, but the look changes |
| Dashboard pending requests | [PendingRequestsTable.tsx:849](../../src/app/pages/dashboard/PendingRequestsTable.tsx#L849) | The same button copied three times, fixed white and black | Content tabs | Yes, but the look changes |
| Task details | [TaskDetailPage.tsx:444](../../src/app/pages/employee/tasks/TaskDetailPage.tsx#L444) | Kit buttons with tab roles | Content tabs | Yes, but the look changes |
| File details: Details / Timeline | [DocumentManagementCenter.tsx:114](../../src/app/pages/employee/leads/lead/components/dms/components/DocumentManagementCenter.tsx#L114) | Hand-built, no tab roles | Content tabs | Yes: `pill` |
| Person picker: Contacts / Employees | [PersonPicker.tsx:773](../../src/app/pages/employee/courtesy-desk/components/PersonPicker.tsx#L773) | MUI Tabs | Content tabs | Yes: `pill` |
| Employee app settings | [AppSettingsModal.tsx:401](../../src/app/pages/employee/components/AppSettingsModal.tsx#L401) | Hand-built vertical list | Content tabs | Yes: vertical tabs work |
| Manager handover filter | [ManagerHandoverDialog.tsx:180](../../src/app/modules/common/components/ManagerHandoverDialog.tsx#L180) | Hand-built | Filter with counts | No: kept by the 24 Dec decision |
| Attendance and leave scope (organization / branch) | [AttendanceConfig.tsx:454](../../src/app/pages/employee/attendance/AttendanceConfig/AttendanceConfig.tsx#L454), [LeaveTypesBalanceModal.tsx:236](../../src/app/pages/employee/attendance/AttendanceConfig/component/LeaveTypesBalanceModal.tsx#L236) | Hand-built | Filter | No: a scope filter; one of them wraps long names on purpose |
| My profile: Overview / Edit / Documents | [AccountHeader.tsx:193](../../src/app/modules/accounts/AccountHeader.tsx#L193) | Bootstrap nav with links | Navigation | No: real links |

None of the hand-built bars above supports the arrow keys. Each tab can still be reached with the Tab key.

**Not migration work:**

- **Never rendered in the app:** `RemindersTable`, `TaskDetails`, `ProjectTimeSheets`, `ProjectWorkspacePage`, `BuilderPage`.
- **Shown only when `EntityTablePage` is not a chart drill-down:** its own tab row. The only place that renders the page is the chart dialog.
- **Metronic template files:** `Toolbar2` and `TablesWidget4` to `TablesWidget8`. Whether they are used was not checked.

## 4. Which one to use

| Pattern | Use | Why |
|---|---|---|
| Content tabs | **Tabs**, `pill` | Each tab shows a different section |
| Module navigation | **`PageTabs`** | The tab is stored in the URL, but the page around it stays the same. It needs hidden tabs and phone layouts that plain Tabs should not carry |
| Separate pages (My Profile) | **Links** | People expect to open them in a new browser tab |
| Period selector | **Tabs**, `pill`. `PeriodTabs` stays for the screens that use it | Same look |
| Day / Week / Month / Year in calendars | **`pill`** as it is | Kept by the 24 Dec decision |
| New cards / list / board switch | **Toggle Group** | The rule in `DRY.md` and `COMPONENT_USAGE.md` |

**Accepted trade-off.** `PeriodTabs` and most `ToggleList` uses are announced as tabs but have no panel. A Toggle Group would describe them better. That was decided on 24 Dec 2026 ([TOGGLE_GROUP_MIGRATION_AUDIT.md](TOGGLE_GROUP_MIGRATION_AUDIT.md)), so this audit does not reopen it.

## 5. Design system check

| Check | Result |
|---|---|
| Base UI Maia style | Matches, apart from the intentional changes in section 2 |
| Light and dark | Both work |
| Keyboard | Arrow keys move the focus, also in vertical tabs; Enter or Space selects |
| ARIA | Correct tab, tab list and panel roles where a panel exists |
| Hover, focus, disabled | Present. Disabled tabs are faded and cannot be selected |
| Reduced motion | Handled by the Animate UI wrapper |
| Responsive | `blue` and `pill` scroll. Open: `line` on the billing document page, and `PageTabs` on phones |
| Extra library or styling system | None |

Lowest text contrast measured (4.5 or more is required):

| Variant | Light: other / selected | Dark: other / selected |
|---|---|---|
| `pill` | 5.20 / 9.91 | 6.92 / 7.59 |
| `blue` | 5.94 / 5.05 | 5.94 / 5.05 |
| `line` | 4.72 / 9.92 | 8.36 / 7.34 |

The light grey text on `line` only just passes. Do not make it lighter.

**Storybook:** _Navigation / Tabs_ has six stories: Text Only, With Icon and With Count for each of the two variants. _Patterns / Page Tabs_ covers the module bar.
