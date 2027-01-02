# Future enhancements register

One place for improvements found while doing other work, so nobody rediscovers them. The UI/UX
migration keeps app behaviour as it is; anything that would change behaviour, data or the backend is
written here instead of being done in passing. Add an entry when you find something; remove it when
it ships (link the PR). Security findings do not go here.

Format: **what** — evidence (file / screen) — suggested fix.

Backend-only items are in `wisetech-backend/docs/FUTURE_ENHANCEMENTS.md`.

## Payroll — Unified Pay Type (Phase 2 / 3)

- **Phase 2: Backend PayType column** — Phase 1 (2026-12-02, `payTypeMap.ts`) unified the FE UX into
  a single Pay Type dropdown but still writes two backend configs (`payBasis` + `paymentMode`). Phase 2
  adds a `pay_type` column in the NestJS+PostgreSQL migration, a single API field, and migrates all
  display sites (`EmployeeDetailsCard`, `salarySlipExport`, `formatPayRate`) to read `payType` directly
  from the API instead of deriving it client-side. The MONTHLY pay basis gap (no PayType equivalent)
  must be resolved at this stage — either drop MONTHLY as user-selectable or add `SALARIED_MONTHLY`.
  Spec: `summary/architecture/PAY_TYPE_360_ARCHITECTURE.md` sections 1–2.

- **Phase 3: Turborepo shared PayType package** — Extract `payTypeMap.ts` and its types into a shared
  Turborepo package consumed by both frontend and NestJS backend, eliminating the dual-definition.
  Spec: `summary/architecture/PAY_TYPE_360_ARCHITECTURE.md` section 6.

## Frontend: request fan-out (do with the backend work)

- **`GET api/company/overview` runs 5 times per page load**, not deduped — ColorModeProvider, useHomeBrand,
  HeaderWrapper, useNavigation, HeaderToolbar. — One React Query key shared by all five.
- **`GET api/employee?employeeId=` twice per load** (AsideMenuMain, HeaderToolbar), result unused.
- **Notifications refetch on every route change** (NotificationsBell) although the socket pushes
  `newNotification`. — Fetch once, update from the socket.
- **The routed tree remounts** when time format or currency resolves after first render (App keys the
  Outlet on `${timeFormat}:${currency}`), re-firing every shell request. — Resolve both before mounting.

## DataTable kit: deferred UX improvements (2026-12-07)

- **Horizontal scrollbar not visible for tall tables** — `src/ds/patterns/data-table.tsx`. The Card
  scroll container has no `max-height`, so for tables with many rows the horizontal scrollbar sits
  below the last row — off-screen until the user scrolls to the very bottom of the table. Fixed:
  single scroll container (Card owns horizontal, inner `div.table-container` is now `overflow-visible`);
  column sizing seeds from column def `size` on first render (hidden-container / tab tables no longer
  stay squished). **Still deferred**: add a non-virtual `maxHeight` prop so the table area scrolls
  vertically and keeps the horizontal scrollbar always in the viewport. Reference: Linear / Jira pattern
  (table area is bounded, pagination sits below the viewport scrollport).

- **Column filter: `ColumnFilterCombobox` is single-select only** — `data-table.tsx:133–185`. The
  combobox reads only `filterValue[0]` and sends `string[] | undefined`. Multi-select in the filter row
  (like the facet chip strip) would require a `ComboboxChips` variant. Deferred pending UX spec.

- **Sticky header breaks inside hidden-container tables** — `overflow-x: auto` on `div.table-container`
  coerces `overflow-y` to `auto` per CSS spec, making the div the containing block for
  `position: sticky`. Move to `overflow-visible` (done above) on the inner div fixes this — the Card's
  scroll context is correct for sticky.

- **Column filter row shows `DebouncedFilterInput` (text box) for facet columns on empty data** — when
  `data=[]`, `facetColumns()` returns no options for `meta.facet: true` columns → `comboOptions = null`
  → text input renders instead of combobox. Add a loading/skeleton state or fall back to explicit
  options when available even on empty data. (Explicit `meta.facet.options` now always render the
  combobox, even while the list is still loading — 2026-12-07.)

- **Per-screen column sweep (110 DataTable screens besides Leads)** — IN PROGRESS. Move columns onto the
  shared factories in `src/app/modules/common/components/table/columns.tsx`: `dateColumn` (company date
  SSOT, chronological sort, filters by the shown date) and `textColumn` (one `text(row)` drives cell, sort,
  filter, search, export; `options` = the FULL lookup → dropdown filter). Never hand-write `exportValue` +
  `facet` + "N/A" per column again. Leads (`LeadNewLead.tsx`) is the reference. Server-paged screens also
  need the Leads pattern for columns the server cannot sort or filter (load every matching row, then
  sort/filter in the browser). The factories import app formatters (`@utils/dateFormats`) and
  `EmployeeIdentityCell`, so they live in the app layer for now; promote them into `src/ds` once the kit
  owns a date formatter and Person Cell is the identity cell.
  Done: Leads; Projects (`buildProjectColumns` — Projects page + Company/Contact → Projects tabs); Entity.
  Project column factories (`lookupNamesColumn`, `projectStatusColumn`, `projectEndDateColumn`,
  `managerNamesLookup`) live in `pages/employee/projects/table/ProjectColumns.tsx` — reuse them on any
  table listing projects. Multi-valued cells (categories, managers): return a list from `text`; client
  tables pass `options: "rows"`.
- ~~**Configuration changes are not live for other users**~~ — DONE 2026-12-07. A backend Prisma middleware
  (`db/configChangeNotifier.ts`, registry `utils/configSync.ts`) sends `config:changed { kind, action }` after
  every successful configuration write; `useRealtimeSync` drops the cached list, invalidates React Query,
  re-emits the existing `EVENT_KEYS` and refetches lead / project tables (`src/utils/configSync.ts`). A new
  configuration table needs one entry on each side.
- ~~**Configuration tables are global, not per tenant**~~ — DONE 2026-12-07 (backend). The lists have an
  owner, the tenant guard always filters them, and live sync goes to the owning family only. Existing rows stay
  shared until `pnpm run config:split` runs in that environment (backend `docs/multi-tenancy.md`). A write
  carrying another tenant's list id is refused (403), nested writes included. Still open: nested `include` and
  raw SQL are not filtered; `Service` / `SubService` are separate; before PostgreSQL RLS the lists need
  `organization_id NOT NULL` and their child tables their own tenant column.
- **Leads and Entity toolbars still MUI** (`Box`, `useMediaQuery`, inline styles, hex colours). Projects was
  rebuilt from FilterToolbar + Toggle Group + Period Navigator + Stat Card; the three toolbars also each carry
  their own copy of the period state (day/week/month/fiscal-year navigation) — fold them onto `PeriodFilter`
  (the shared period control) and the same kit toolbar.
- **`ToneChip` still renders an MUI Chip** (`ui/chips.tsx`). KitMap maps it to the kit Badge; convert it to a
  thin adapter like `StatusPill` (many callers — check soft/solid tints against the Badge variants first).
- **`PeriodTabs` stays on kit Tabs** (user, 2026-12-24): do not move it to Toggle Group.
- **MUI removal, whole codebase** (user, 2026-12-07: "I don't want these anymore"): 391 files / 619 imports /
  ~4,150 `sx` props at the start. Sequence: legacy shared components → thin kit adapters (largest reach per
  change), then screens module by module, then theme/shell, then uninstall (ADR-001 Phases 2–5). The
  legacy-ui ESLint ratchet keeps the count from growing; remove a file from `.eslint-legacy-ui-baseline.cjs`
  when it is migrated (do not regenerate the whole baseline from a working tree holding others' uncommitted edits).
- **Projects "Timeline" sorts as text** (`"10 days"` before `"9 days"`). The row stores the formatted string;
  store the day count and format in the cell so it sorts numerically.

- **Org-level Date Format setting** (decided 2026-12-07: later, separate decision). Tables now render dates
  through `formatDate` (`YYYY.MM.DD`). An org/branch/personal Date Format preference would be the second
  consumer of the deferred preference cascade (the 12/24h time setting is the first). Default must stay
  unambiguous (never `DD/MM` vs `MM/DD` numerics); `DD MMM YYYY` is the most readable candidate.

- **Backend: `lead_po_statuses.name` has no uniqueness** (`LeadPoStatusRepository.getAllLeadPoStatuses`
  returns every active row, and `ensureBuiltins` seeds on read). Duplicate names reached the PO Status
  filter as repeated options; the kit combobox now de-duplicates by value, but the master itself should
  not hold duplicates (unique index + cleanup of existing duplicates).

## Frontend: bugs found in passing

- **`platformTowns()` has no caller** — `src/services/platformTenants.ts` fetches `/api/platform/tenants/towns`, but
  the tenant wizard no longer asks for a town (branch `townId` is optional; locality lives in the address). The towns
  master is retired (backend register, found 2026-12-10). — Remove it together with the backend towns cleanup.

- **`.bg-slate-50 { … !important }` in `src/main.css`** — the `!important` beats every `dark:` override on an
  element that also carries `bg-slate-50`, so it stays light in dark mode. (found 2026-11-09) — Drop the
  `!important` (or the rule: it equals Tailwind's own slate-50) after checking its users.

- **KPI page mounts the `KpiStatistics` table twice** sharing one preferences bucket, so they overwrite
  each other's columns and sorting (`[useTablePreferences]` console error on `/employee/report/kpis`).
- **My Profile `Overview` list is missing `key`s** (React warning on `/employee/profile/overview`).

- **Two load-sensitive unit tests** — `DepartmentDesignationFields` ("a configured department offers only its
  designations") and `InterviewsPanel` ("a booked interview can be opened for edit") pass alone but time out in the
  full parallel run on a busy machine: both wait with the default 1s `waitFor` / `findBy*`. — Give those waits an
  explicit timeout, or mock the slow fetch they wait on.

- **Leave Management Requests (Convert Leaves admin list) is still on the legacy look** —
  `admin/views/overview/LeaveManagementRequests.tsx` imports `GlassDialog`, `WtButton`, `WtIconButton` (frozen),
  `IconBox`, `TRIO` and `KTIcon`. (found 2026-12-10, while making a refused revoke show the server's reason —
  LE-7 in `summary/audits/LEAVE_360_2026-12-10.md`.) — Move it to the kit Dialog, the shared `Button` /
  `IconButton` and Lucide icons in one pass, with a story for the refused-revoke state. Its delete path has no
  UI caller today, so check whether the service function is dead before keeping it.

- **All Leave Requests (admin list) is still on the legacy look** —
  `admin/views/overview/AllLeaveRequest.tsx` renders its row actions with `WtIconButton` (frozen), `KTIcon` and
  `TRIO`. (found 2026-12-11, leave GTM wave 1: "Track Approval" now opens a grouped request's approval, keyed by
  its request group, and the backend flags grouped rows; edits now send new attachments into the owner's folder.)
  — Move the row actions to the shared `IconButton` (`TINTED`, Lucide, kit Tooltip) with a story. LF-7 is done
  (wave 3): Revoke opens the kit `ConfirmDialog` with a required reason (story *Feedback & Overlays / Modal /
  Confirm Dialog With Reason*), the reason reaches the audit row and the employee's bell, and the double success
  alert is gone.

- **Leave GTM wave 3 leftovers: bulk reject and Convert Leaves errors** — (found 2026-12-11, leave GTM wave 3:
  apply/update show the server's reason instead of "Bad request" (LF-6), a failed preview lookup warns instead of
  silently using zero (LF-8), My Leaves shows a retry state instead of an empty table (LF-18) and its deletes report
  failures (LF-1).) LF-5 done: bulk reject opens the queue's reason dialog (`Approvals/RejectModal.tsx`, moved out
  of `DomainApprovalQueue.tsx` with a story, *Screens / Approvals / Reject Modal*) and sends the one reason with
  every decision; the server now refuses a reason-less bulk reject too. LF-4 done: `ConvertLeavesModal.tsx` showed
  nothing when the server refused (now a toast with its reason), reported a duplicate as "submitted", and
  confirmed the browser's estimate; both it and `EncashTransferLeavesModal.tsx` now confirm the amount the server
  froze, label the in-dialog figure as an estimate, stop sending the ignored `totalAmount`, and emit the created
  id (they read `data.id`, which does not exist). Still open: the two modals are near-duplicates (salary fetch,
  counts, submit) on the legacy `GlassDialog` look with inline styles and no story; merge them into one kit
  `FormDialog` with a story when Convert Leaves moves to the kit. "Approve selected"
  still runs without a confirmation step (not destructive, but not reversible either: decide with the product
  owner). `DomainApprovalQueue.tsx` is still ~1,050 lines (over the 600 rule); `ExpandedDetail` and the columns are
  the next pieces to move out.

- **Convert Leaves still gets "available" from five fixed type keys and a client formula** —
  `calculateTotalAvailableLeaves` (`utils/balanceProgressUtils.ts`) returns `annualLeaves` / `casualLeaves` / …
  computed as total − taken − being-transferred, and `ConvertLeavesModal` / `EncashTransferLeavesModal` read those
  keys. (found 2026-12-10, fixing LF-2: the balance card now renders the server's `leaveTaken` per type, from
  `leavesSummary` + `unpaidSummary`, for every type the server returns, and the browser recount is deleted.) A
  tenant's own paid type still cannot be converted, and the figure ignores pending days, which the server's
  `availableBalance` nets out. — With LF-4 in `summary/audits/LEAVE_360_2026-12-10.md`: drive both modals from
  `leavesSummary[].availableBalance`, keyed by type, and validate the amount on the server.

- **Leave Policy modal (Auto-Allocation Policy) is still MUI + glass kit, and 684 lines** —
  `AttendanceConfig/component/LeavePolicyModal.tsx` (MUI `Grid`/`TextField`/`Popover`, `GlassDialog`, `WtButton`,
  `KTIcon`, `sx` font sizes). (found 2026-12-10, fixing LF-3: a failed load no longer opens the form with defaults
  that Save would write over the real policy; the load-failed state is the kit `EmptyState` error recipe with the
  shared `Button`.) — Move it to the kit `FormDialog` + `SettingsSection` in one pass and split it under 600 lines
  (one file per section); keep `LeavePolicyModal.test.tsx` green, and add a story for the load-failed state.

- **Custom repeat panel cannot be reopened by keyboard** — in `MeetingRepeatField.tsx` the summary line that
  reopens it is a `<p onClick>`: no focus stop, no button role. (found 2026-12-07) — Make it the shared `Button`
  with `ButtonVariant.LINK`, after checking its title-casing leaves the sentence readable.

## Design system (ADR-001)

- **Attendance and leave screens are only partly on the kit** (2026-11-30) — admin Overview, the stat dialog,
  its employee cards, the period summary, the individual profile card, the information tab, the limit-reset
  table, the Appearance / attendance-settings / daily-shift dialog shells, the year attendance summary, and
  the punch-identity dialog, the all-time records, and the calendar day detail render `src/ds`. The forms
  inside those three settings dialogs, and the Amplify face detector, are still the old screens. Still MUI:
  the calendar day cell, mark-attendance dialog, the statistics cards, the graphical attendance toggle
  (MUI X date picker), Attendance Config’s
  page layout and the leave/shift/appearance forms, Personal Leaves, and `DashboardDailyAttendanceOverview`
  (`Box`, `CircularProgress`, inline styles; it does not pass a date subtitle into the shared dialog). The file
  list is `summary/plans/ATTENDANCE_LEAVES_V2_UI_2026-11-30.md`. — Convert those files onto the kit recipes
  already in KitMap. Do not add a one-off card.

- **Absent-dialog date is a local override of Brand Header** (2026-11-30) — `StatDetailModal` renders the period
  (“2 November 2026”) as a `DialogDescription` at the title size and weight, with no `line-clamp`. Patterns/Brand Header
  still uses `text-[12.5px]` and `line-clamp-2` (story WithClose, title “Absent Employees”). — Leave the
  catalogue subtitle as it is until a spec change says every dialog subtitle matches the title. The override
  stays in `StatDetailModal` only. The people in that dialog use Person `layout="card"` (bold name, wrapping
  code and role). Table cells stay `layout="cell"` and still ellipsize.

- ~~**Stat Card `size="sm"` truncates the label**~~ **Done (2026-11-30):** the one-row caption wraps
  (`text-balance`) so “Working Employees”, “Check-out Missing” and “Early Check-out” stay whole. The period
  navigator label does the same, and the stepper grows to the date instead of stopping at “Monday, 30 Nove…”.

- **Admin working-location colours are not on the Overview working card** (2026-11-30) — Office / Hybrid /
  On-site used `customColors.workingLocation`. The kit swap maps them to info / warning / success text.
  Appearance still stores the hex. — When Appearance moves to the kit, pass the stored value through
  `toneStyle()` so the label keeps the admin colour. Same rule as the configurable-colour entry below.

- ~~**The amounts eye on the navy tab bar is still a hand-rolled button**~~ **Done (2026-11-30):**
  `SensitiveDataHeaderToggle` uses `onBrandBarButtonClass` and the kit Tooltip. Amounts showing adds
  `onBrandBarButtonPressedClass` (inset ring). The light-surface twin `SensitiveDataBarToggle` is kit
  `outline` too.

- ~~**Phone tab-bar actions are sized in MUI `sx`**~~ **Fixed 2026-12-25:** `ModuleTabBar` (was `MaterialHeaderTab`)
  sizes them in Tailwind. Original note (2026-11-30) — `MaterialHeaderTab` forces every
  `headerAction` button to a square (width, height, radius) via Emotion, so the kit radius and padding lose
  on a phone. — When that bar moves to the kit, size the action in Tailwind and drop the `sx`.

- **Form Dialog `tone` no longer colours the header** (2026-11-30) — callers still pass `tone`
  (`cyan`, `purple`, `amber`) but `BrandHeader` is always the navy band and the crimson rule
  (Patterns / Brand Header). — Remove the prop once those callers stop passing it.

- **`<style>{KEYFRAMES}</style>` is pasted into the DOM by 17 files** (2026-11-20) — the configuration
  animations (`cfgFadeIn`, `cfgSlideIn`, `cfgPulse`) and the `.cfg-tab-btn` focus rules ride along in a
  `<style>` block injected by every Configure page, by `ConfigPageLayout` and by `ErrorBoundary`. They are
  load-order dependent by accident: `Departments.tsx` deleted its own copy on the grounds that the layout
  already injects one, so that page's fade now depends on which component mounted first. A `<style>` block is
  banned by the UI rules, and this is 17 copies of one. — Replace `.cfg-fade-in` / `.cfg-slide-in` with a
  Tailwind animation (or `src/ds/effects`) and the focus rules with the kit's own `focus-visible`, then delete
  all 17 injections. `cfgPulse` goes last: `ConfigSettingsRow` and `ConfigStatsCards` still draw their
  skeletons with it, and both should move to the kit `Skeleton` as `ConfigSectionCard` has.

- **Billing's own files are kit-only; its dependency GRAPH is not** (2026-11-20; table gate cleared
  2026-11-26) — every `.tsx` under `src/app/pages/billing` is free of MUI / KTIcon / Metronic imports, and
  billing tables are on kit `DataTable` (MaterialTable removed). `legacy-ui-reach` still reports chains into
  legacy adapters (`ModuleOrgFilter`, `WtField`, `ConfigPageLayout`, …) plus
  `tasks/TaskFormDialog`. — Convert those adapters (KitMap rows); then billing can join `MUI_FREE_ROOTS`.

- ~~**`BillingLayout` still uses Metronic `PageTitle` and `MaterialHeaderTab`**~~ **Partial (2026-11-26):**
  tab bar → kit `PageTabs` (since 2026-12-25 `ModuleTabBar`, which has no MUI). `PageTitle` kept as app-wide breadcrumb context (same as Reimbursement /
  Org Profile). Full Metronic breadcrumb retirement stays with the app-shell wave.

- **Tax-rate "retired" rail changed shade** (2026-11-20) — `TaxRateSections` painted its retired-row rail
  `#cbd5e1` (Tailwind slate-300), which has no token equivalent; it now takes the SSOT's `inkFaint` (`#97A1AF`),
  slightly darker. Live rails are untouched: `vivid.blue` / `vivid.amber` are character-for-character the hexes that
  had been inlined. All three stay hex STRINGS because `ConfigColorChip` feeds the value through `toneAlpha()`,
  which parses six hex digits and returns its input untouched on failure — a `var(--token)` would paint a
  fully-opaque fill instead of a 16% hover tint. — The indirection dies with the Master List move.

- ~~**Column reorder has no keyboard path yet**~~ **Done (2026-11-26):** Columns panel Move Left / Right
  (`data-table-columns.tsx`), announced on the table live region like row ↑ / ↓.

- ~~**Kit DataTable: sort, page size and search text are not remembered**~~ **Done (2026-11-26):**
  `stateKey` already writes `sorting`, `pageSize` and `globalFilter` with layout (see `SavedTableState` /
  `writeTableState` in `data-table.tsx`). Story coverage extended under RemembersWidths / remount.

- ~~**Kit DataTable: faceted filters**~~ **Done (2026-11-26):** `meta.facet` multi-select chips, active-filter
  chips + Clear all, range line names the sort, shift-click range select; `employeeColumn` defaults
  `meta.pin: "start"`, `actionsColumn` defaults `pin: "end"`.
- **Kit DataTable: nested sub-rows are not built** — expandable nested rows (`getSubRows`) are not.
  — Add `getSubRows` when the first screen needs them. (found 2026-11-09, narrowed 2026-11-26)

- ~~**`ExportButton` (14 users) still draws an MUI menu and MUI icons**~~ **Already fixed (checked 2026-11-17):**
  `ExportButton` renders the kit `DropdownMenu` + lucide icons and reaches no legacy UI
  (`node scripts/legacy-ui-reach.mjs src/app/modules/common/components/table` lists nothing for it).
- **Reimbursement: two colour maps left to fold into `STATUS_TONE`** — `PAYMENT_TONE` in
  `utils/reimbursementFormat.ts` is a hex palette (light-only) used by `PaymentQueueTable`; `BatchWorkflowPanel`
  keeps its own status map (Needs info = cyan "Query"). — Replace both with the tone tokens when the Payment
  tables and the batch panel move to the kit. (found 2026-11-09)
- **Reimbursement migration — what is still legacy** (tracking, 2026-11-09; tables cleared 2026-11-26):
  Submission / payment / admin lists are on kit `DataTable`. Still legacy: Submission detail modal chrome
  (`<style>`, hex backgrounds — FormDialog wave cleared `UnsavedChangesModal` app-wide 2026-11-30).

- ~~**App content background stays light in dark mode**~~ **Fixed 2026-11-09 (`ae4e95ed`):** dark `.content` now uses the kit `--background` token (src/main.css). Original note — `#kt_content` (`.content`, `$content-background:
#F6F9FC` in `_metronic/.../layout/_content.scss`) has no dark override, so it shows through wherever a page
  has no surface of its own (measured on Reimbursement → Payment and Company → Branches). Light-on-light text
  is the symptom. — Give `.content` a `[data-bs-theme="dark"]` background from the `--gh-*` palette, then re-run
  the whole visual suite: it changes every page's dark mode.
- **Tabs: move the hand-built tab bars to the shared `Tabs`, together in one phase** (user, 2026-12-25) — screens and files are
  listed in `docs/Cleaning-docs/TABS_COMPONENT_AUDIT.md` section 3; none of the hand-built bars supports the arrow keys. —
  Suggested order:
  1. `UnderlineTabs`: draw its inside with the kit `pill` and keep its props, sticky bar, edge fade and `actions` area, so its
     four screens do not change.
  2. `PendingRequestsTable`, `AnalyticsTabs`, `ServiceCategoryTabs`: fixed light colours that ignore dark mode.
  3. ~~`MaterialHeaderTab` → `PageTabs`, one module at a time~~ **Done differently (2026-12-25):** it draws the shared `Tabs`
     `blue` inside, so all 23 module bars moved at once. It is now called `ModuleTabBar` and has no MUI left; `PageTabs` is deleted. See `docs/Cleaning-docs/TABS_BLUE_MIGRATION_AUDIT.md`.
  4. `TaskDetailPage`, `DocumentManagementCenter`, `PersonPicker`, `AppSettingsModal`; and `ReimbursementPeriodBar.tsx:38-44`,
     which rebuilds `PeriodTabs` by hand.
  5. Then rename the last `ToggleList` uses to `TabsList` and retire `line`. Correct two old comments on the way:
     `TimePeriodSelector.tsx:24` (describes a removed look) and `ui/patterns.tsx:625` (four call sites, not six).
- **Billing document tabs are cut off on narrow screens** — `DocumentDetailPage.tsx:591`: the four `line` tabs need 356px; in a
  328px card they do not scroll and "Email" is cut off. — Add `max-w-full justify-start` to that `TabsList`. (found 2026-12-25)
- ~~**`PageTabs` is clipped on phones**~~ **Gone (2026-12-25):** `PageTabs` is deleted; its three screens use `ModuleTabBar`.
- ~~**Kit `Tabs` "line" variant draws no underline**~~ **Fixed** (checked 2026-12-25: 2px underline, light and dark). Original note — `src/ds/ui/tabs.tsx` positions the active underline with
  `group-data-horizontal/tabs:*`, but the Base UI root sets `data-orientation="horizontal"`, not
  `data-horizontal`, so the `::after` is zero-sized. Reimbursement → Payment uses the default (pill) variant
  until this is fixed. — Key the variants on `data-[orientation=horizontal]`, with a story test.
- ~~**Shared table in dark mode**~~ **Superseded (2026-11-26):** MaterialTable removed; kit DataTable owns
  light/dark via tokens. Re-check reimbursement payment tables visually if any residual contrast issues.

- **One calendar for the whole app** — date, time and month inputs are done (2026-12-03: every one is a kit field from `COMPONENT_USAGE.md`;
  MUI X, Flatpickr and their wrappers are gone). ~~Still separate: Apply Leave's `LeaveCalendar` and FullCalendar.~~ Decided 2026-10-28:
  the **v2 kit Calendar (React Aria)** is the single engine; month + year jump by **clicking the title**
  (month grid → year grid); continuous range band and brand tokens (already in the kit); time entry by
  **typing + quick slots, with an optional clock dial**; the fiscal picker's Start/End header, keyboard
  toggle and Apr–Mar preset become a kit `FiscalYearRangePicker`; ~~Apply Leave's day markers (holidays,
  off-days, sandwich preview, booked, tooltips, legend) become a generic day-decorations API while the
  leave rules stay in Apply Leave. Remaining rollout: `LeaveCalendar` behind its existing props, checked with `pnpm visual:check`.~~
  **Superseded 2026-12-10 for calendar interfaces, revised 2026-12-11:** see `docs/CALENDAR_ARCHITECTURE_AUDIT.md` and
  `docs/CALENDAR_IMPLEMENTATION_PLAN.md`. The date-entry part of this entry is unchanged.
- **Retire `src/_metronic` (ADR-001 Phase 5)** — the Metronic template: theme SCSS (loaded in `main.tsx`), app shell
  (header, aside, toolbar, MasterLayout), helpers (`KTIcon`, `toAbsoluteUrl`), i18n and demo widgets/modals.
  **First increment done 2026-12-09:** built a repo-relative import-graph BFS from `src/main.tsx` (tsconfig-alias-aware,
  barrel-following, follows `import()`/`lazy()`) and found 23 of 199 `_metronic` code files genuinely unreached —
  an orphaned old aside/header layout shell (`Sidebar.tsx`, `AsideFooter/AsideTabs/AsideToolbar`, the whole `aside/Tabs/`
  set, `header/{Header,MegaMenu,MenuInner*,MenuItem,Topbar}.tsx`), `Dropdown3.tsx`, `Languages.tsx`, `HelpDrawer.tsx`,
  a dead `assets/ts/index.ts` barrel, and `helpers/icons-config/icons.ts` (the old per-glyph duotone path-count table;
  dead since `KTIcon` was rewritten this session to proxy through `AppIcon`/Lucide instead of reading it — see the
  icon migration entry above). Caught and fixed a path-separator bug in the analysis script itself (Windows mixed
  `/`+`\` broke string-equality checks against barrel `index.ts` resolutions, producing ~8 false positives) before
  trusting its output; cross-verified every candidate with a plain-text grep for its export name across the rest of
  `src` (zero real importers for any of the 23) and confirmed no `import.meta.glob` exists anywhere that could pull
  them in dynamically. Re-ran the same BFS after deleting them: **0 unreached files remain** — no cascading orphans
  left behind. `tsc --noEmit` clean before and after (0 new errors). — **Next increment:** the remaining 176 reached
  files are reached because the app shell (`AsideDefault`, `MasterLayout`, `HeaderWrapper`, etc.) still actively
  renders them; retiring those needs the kit's own app-shell equivalent first (not yet built), then demo
  widgets/modals once their barrels are trimmed, then the SCSS/icon fonts, then the `_metronic` folder itself. The
  import-graph script is saved — ask to re-run it after any further deletion pass to re-check for new orphans.
  **Second increment done 2026-12-09:** per-name verification (not just per-file reach) of every `partials/`
  barrel export surfaced several components reached only because `export *` keeps everything in the same barrel
  "alive" even when a specific export has zero real importers. Deleted 23 more dead files: the whole
  `modals/{create-app-stepper,invite-users,select-location,upgrade-plan}` tree, `layout/{quick-links,SearchModal,
InboxCompose,activity-drawer,user-menu,create-app}`, `layout/header-menus/HeaderNotificationsMenu.tsx`
  (superseded by the live `NotificationBell` in `HeaderToolbar.tsx`), `content/{dropdown/Dropdown3,editor,
code-highlight,portal}` — then found via `tsc` that `HeaderUserMenu`, `ThemeModeSwitcher` and `Dropdown2` were
  still live (imported by the real `HeaderToolbar.tsx` and the still-routed demo widget `FeedsWidget3.tsx`),
  restored exactly those three from git, and cleaned the barrel to re-export only what's truly consumed. Also
  deleted the resulting cascading orphans, `content/activity/Item1-8.tsx` (only ever imported by the now-deleted
  `ActivityDrawer.tsx`). Confirmed `Dropdown1` and `chat/ChatInner.tsx` are genuinely live (the real, routed
  `app/modules/apps/chat` feature uses them) — not demo code despite living under `_metronic/partials`. Trimmed
  two fully-dead exports from otherwise-live files: `AlertModel`/`defaultAlerts`/`LogModel`/`defaultLogs` from
  `helpers/dataExamples.ts` (the chat demo-data models `MessageModel`/`UserInfoModel`/`defaultMessages`/
  `defaultUserInfos`/`messageFromClient` stay — real chat uses them), and un-exported `getCurrentUrl` in
  `helpers/RouterHelpers.ts` (still used internally by `checkIsActive`, which the live `AsideMenuItem(WithSub)`
  uses). Confirmed `helpers/crud-helper/*` and `i18n/*` are fully live (`ID`, `QUERIES`, `initialQueryState`, etc.
  all have real external consumers) — not cleanup targets, left alone. **Hazard discovered and worked around:**
  while verifying, a `git stash` taken to get a clean `tsc` baseline scooped up ~140 files of a _different_,
  unrelated, concurrently in-flight change (another session's `TasksMainTable.tsx`/`primitives.tsx`/
  `TaskDetailPage.tsx` Button+Badge migration and a separate birthday/`PartialDateField` feature) because they
  were sitting uncommitted in the same working tree; recovered by a three-way compare (stash vs. the stash's base
  commit vs. current `HEAD`) per path, restoring only files where the base was unchanged since and leaving alone
  the one file (`TasksMainTable.tsx`) the other session had since committed — zero work lost on either side.
  `tsc --noEmit` and `eslint --quiet` clean on every file touched both increments; the reachability script
  reports 0 unreached / 0 orphans after each.
  **Third increment done 2026-12-09:** per-name check of the `assets/ts/components` barrel (same blind spot as
  `partials/index.ts` — `export *` hides a dead specific export behind a live barrel) found `FeedbackComponent`,
  `ImageInputComponent` and `PasswordMeterComponent` each used only inside their own file, nowhere else in the
  whole tree (not even dynamically via `createInstances`-style self-bootstrap calls elsewhere). Deleted all 3 and
  removed their barrel lines; confirmed the barrel's other exports (`DrawerComponent`, `ScrollComponent`,
  `ScrollTopComponent`, `StepperComponent`, `StickyComponent`, `ToggleComponent`, `SwapperComponent`,
  `MenuComponent`, `SearchComponent`) are genuinely live — real call sites in `MasterInit.tsx`, `ScrollTop.tsx`,
  `AsideMenu.tsx`, `Search.tsx`, and `app/modules/wizards/components/{Horizontal,Vertical}.tsx` — and left them.
  `assets/ts/_utils/*` left untouched: tightly-coupled internals of those live components, not worth the risk for
  the size of the win. `tsc --noEmit` clean (the one error present, `PercentageConfigurationTable.tsx`, is a
  live uncommitted edit by a different, concurrent session, unrelated to this file). `eslint --quiet` clean.
  Reachability script: 128 files, 0 unreached. — **Remaining safe surface is now thin**: `helpers/`,
  `crud-helper/`, `i18n/`, and the rest of `assets/ts` are confirmed live. What's left needing a decision rather
  than more static analysis: the live app shell (needs the kit's own shell built first), the demo
  `widgets/`+`WidgetsPage` route (a product call, not dead code), and `assets/{sass,keenicons,
miscellaneousicons,sidepanelicons,defaultAvatar}` (icon/asset removal is gated on the icon migration's Phase 2
  design sign-off — see that entry above).
- **WtIconButton `size={34}` call sites now render at 34px** (`LeavesAndBlance.tsx`, `Leaves.tsx`) — the prop was
  silently ignored before (they rendered 44px). Check those rows still align; drop the prop if 44px was intended.
- **Two Motion versions in the bundle** — the app's `framer-motion` 12 (43 files) and `motion` 14 (brought by
  Animate UI, adopted 2026-10-28). — Move the 43 files to `motion/react` 14 and drop `framer-motion`.
- **Animate UI is young** (package created 2026-10-18; MIT + Commons Clause) — re-check accessibility of the
  wrapped primitives on every upgrade (Storybook a11y runs at error level); keep it pinned.
- **One field family** — `WtField` (162), raw MUI `TextField` (76 files), Bootstrap `form-control`
  (87 files), raw MUI `Checkbox` (11 files): move behind the kit Field/Input/Checkbox with the same API.
- **Documented non-button controls onto kit primitives** — the button migration (2026-10-29, 0 legacy buttons left)
  marked 199 controls with `data-wt-control` (docs/BUTTONS.md): tabs, segmented controls, toggles, option cards,
  swatches, calendar cells, accordions, menu items, rows. They keep their old look. — Move each family onto a kit
  primitive when it exists: `tab`/`segmented` → kit Tabs / a ToggleGroup, `accordion` → an Accordion, `menuitem` →
  DropdownMenu, `row`/`option` → kit `Item` rendered as a button.
- **Dead CSS left by the button migration** — class rules for buttons that now render the kit: `.wt-btn*`
  (`crmWizardTheme.css`, `forms/shared/Workspace.css`), `.report-ghost-btn` / `.primary-go-btn` / `.mf-btn-*`
  (company overview Map), `.ob-photo-action-btn`, `.ob-file-upload-view/-clear`, `.wt-card__actbtn`, `.wt-iconbtn`
  (notifications), `.wt-textbtn`. — Delete each rule once a grep shows no element still carries the class.
- **Header user name is dark-on-dark in dark mode** — the avatar pill in the top bar (`HeaderEmployee`) renders the
  name in a dark ink on the dark header (also in the pre-migration baseline). — Give it the header text token.
- **KPI test panel ships in the production bundle** — `attendance/personal/views/overview/KPITestPanel.tsx` (raw
  dev buttons, marked `data-wt-control="dev"`), and `pages/MenuTestPage.tsx`. — Gate behind a dev flag or remove.
- **Buttons whose old submit default was kept as `type="submit"`** — the migration gave every native `<button>`
  that had no `type` an explicit `type="submit"` (its old default), including many outside any form, where it is
  harmless. — When a screen is next touched, set `type="button"` on those that are not form submits.
- **WtButton call sites that restyle the button through `sx`** — Approvals `InboxItem.tsx` (approve/reject:
  own border, 8px corners, 11px text), `CsvUploadStep` / `MatchReviewTable` (danger text colour),
  `AddAnotherBtn` (dashed). They win over the kit by design, so they are not pills. — Replace each with a
  kit variant (`outline` / `destructive`, or a new tinted variant if approve/reject needs one) and drop the sx.
- ~~**Data Table MaterialTable parity**~~ **Done (2026-11-26)** — Waves A–H complete;
  `MaterialTable` / `MaterialTableImpl` and `material-react-table` removed. Plan:
  `summary/plans/2026-11-26-materialtable-datatable-waves.md`.
- **`DataTableExport` kit move (done 2026-11-26)** — `src/ds/patterns/data-table-export.tsx` +
  `registerDataTableExportButton`; thin adapter under `components/table` still wires ExportButton.
- **Legacy `ui/ConfirmDialog.tsx` still draws its own GlassDialog** — used by `IdleLogoutGuard`,
  `ConfirmDiscardDialog`, `useConfirmDialog` and `usePromptDialog`, while `DialogServiceHost` (every
  `showDialog` / `errorConfirmation` call) already renders the kit Confirm Dialog. — Turn it into a thin adapter
  over `@/ds/patterns/confirm-dialog` (old prop names only), then retire it with its last caller. (found 2026-11-17)
- **Organization module → kit: what is still legacy** (tracking, 2026-11-17; phases 1–5a merged into
  `feat/multi-tenancy`, `18e3dc8a`; phase 5b moved the Biometric Devices dialog onto the kit Data Table and the
  profile page's Branches frame onto the kit Form Dialog). **2026-11-17: `FormSchemaManager` (Manage form fields)
  moved to a kit Form Dialog, which cut the last legacy chain; `pages/company/organization` and
  `FormSchemaManager` are locked in `MUI_FREE_ROOTS`.** Still legacy elsewhere:
  - `PerOrgPrefixSettings` (inside the New Organization dialog) still renders MUI fields.
  - `PrefixSettingsForm` (Companies → Configure → Company prefix) still lays out with Bootstrap `col-md-*`
    classes, the legacy `TextInput` and the frozen `@/ds/ui/button` Button. — Move it to kit fields, a Tailwind
    grid and the shared Button (`components/common/button`). (found 2026-12-11)
  - `MeetingsConfigureTab` (Meetings → Configure) is still MUI (`Box`, `Typography`, `Dialog`, `TextField`,
    `Alert`), confirms with `window.confirm`, and types its rows `any`. — Move it to the kit Form Dialog,
    Confirm Dialog and typed rows. (found 2026-12-11, while gating its writes on `settings.manage.all`)
  - ~~`UnsavedChangesModal` (~47 screens)~~ **Cleared 2026-11-30** — live screens are on FormDialog /
    `FullscreenWizardModal` + `useDiscardConfirm`; adapter remains for unit tests only. Legacy
    `ui/ConfirmDialog` (MUI) still remains → kit Confirm Dialog.
  - ~~**`FullscreenWizardModal` under `forms/shared`**~~ **Done 2026-11-30** — Patterns/Fullscreen Wizard
    (`src/ds/patterns/fullscreen-wizard` + story); app path is a thin re-export. Enterprise wizard layout
    CSS remains in `Workspace.css` (loaded by `EnterpriseFormWizard`).
  - ~~Overview chart Bootstrap `Card` shells~~ **Done 2026-11-30 (wave 11)** — leads/projects/companies/tasks
    overview charts on kit `Card` `variant="panel"`.
  - ~~personal-rules / TaskOverview / TaskTimesheet / loans Rules Cards~~ **Done 2026-11-30 (wave 12)**.
  - ~~personal-rules child Row/Col~~ **Done 2026-11-30 (wave 13)**.
  - ~~loans/KPI layout shells~~ **Done 2026-11-30 (wave 14)**.
  - ~~LeaderBoard / Graphs cards / contact form grids~~ **Done 2026-11-30 (wave 15)**. Still Bootstrap: LeadWizard
    Form/Row/Col/Dropdown; attendance `.row` hosts around Graphs; TaskTimesheet `Table` for a table wave.
  - ~~FE features from `codebase-revamp` (selective, 2026-11-30)~~ — Storybook catalogue, Calendar/Date Picker Field,
    FiscalYearRangeField overhaul, MeetingFormBody/Agenda. **Not** pulled: full towns master deletion (this BE still
    has `towns_list` + nullable `town_id`; Masters keeps Towns as optional legacy). Do **not** merge whole
    `codebase-revamp` — it reintroduces MaterialTable / InlineNotice vs this branch.
  - `SmartLocationPicker` (Leaflet map + search) still renders MUI; its Nominatim calls now live in
    `services/geocoding.ts`, so the picker only needs its UI moved.
  - `organizationInfo/` (Rules, FAQs) still uses Metronic classes and `bi-*` icons.
  - Branding tab: Save is a `console.log` stub (decision pending: build or remove).
  - `DropdownInput` (17 users) should become an adapter over the kit `SearchSelect`.
  - Biometric Devices: deleting a device no longer fades its row to 50% while the request runs (the kit Data Table
    has no per-row opacity); the row's More button shows the spinner instead. — If the fade is wanted, add a
    `rowBusy` predicate to the Data Table (with a story) rather than styling the row in the screen.
  - ~~Organization profile edit form width~~ done 2026-11-17: `size="2xl"` + `AutoGrid stretch` field rows.
- **Stale lint rule removed (2026-11-17)** — `no-restricted-syntax` matched any `<Switch>` by tag name, so it fired
  on the kit Switch too (it predates the kit). A raw MUI Switch is still caught by its import
  (`no-restricted-imports`, `wisetech/no-legacy-ui`).
- **`officeGeofence.test.ts` fails on `feat/multi-tenancy`** — `058ac173` ("office geofence blocks when branch center
  or GPS is missing") returns `misconfigured` where the test "no radius, a 0 radius, no branch pin, or no reading"
  still expects `unconfigured`. (found 2026-11-17, not touched: another session's change) — Update the test to the
  new rule, or narrow the rule, whichever the geofence owner intended.
- **Two required markers became one (2026-11-17)** — the kit had two competing `*`s: `FieldLabel required` (added
  2026-11-16) and the CSS rule in `styles/components.css` that reads the control's own `required` /
  `aria-required` (2026-11-09). Together every required label showed `**`. The label prop is removed; the CSS rule
  is the single marker (Field story `Required` asserts exactly one). — Any NEW required field must set `required`
  (or `isRequired`) on the control itself; a label never claims it.
- **Fixed 2026-11-17, found from the user's screenshots (laws of UI/UX pass):**
  - `InputGroupButton size="sm"` was an empty variant, so the inner Button fell back to 40px and filled the 40px
    field (Master List's "Add town" pill). It is now 32px; Master List nests it 3px inside on every side (story
    `AddValue` measures it).
  - Organization profile "At a glance": identifiers (GST, PAN, TAN, fiscal year) were Stat Cards — a KPI's headline
    figure clipped the GST number under its icon and wrapped the fiscal year. Now a Description List
    (`columns="auto"`, new, story `AutoColumns`) at reading size; "Founded" shows in the company date format.
  - Branch form Preferences: Time format is a Select with the same floating label as Timezone (it was a
    label-above ToggleGroup, so the two controls started at different heights).
- **Stat Cards showing text instead of figures elsewhere** — the profile page used Stat Card for registration numbers;
  other screens may do the same (a Stat Card is for a KPI: a number, a trend). — Grep `<StatCard` whose `value` is
  an id, a code or a sentence and move those to a Description List. (found 2026-11-17)
- **Self-host the phone flags** — v2 Phone Field (fixed 2026-11-03: emoji flags rendered as letters on Windows)
  now uses `react-international-phone`'s `FlagImage`, like the live `WtPhoneField`; both load Twemoji SVGs from
  cdnjs. — Serve the SVGs from our own origin (pass `src` to `FlagImage`) so the field needs no third-party
  request (CSP, offline, privacy).
- **Imperative confirm API for v2** — the live `showDialog()` / `confirmDialog()` / `alertDialog()` (and the
  SweetAlert shim, 82 sites) render through `DialogServiceHost`. v2 has the `ConfirmDialog` component only. — At the
  Wave 1 swap, point `DialogServiceHost` at the v2 ConfirmDialog so the 82 imperative call sites change with no edits.
- **Configurable colours resolve through one helper in v2** — colours stay admin-configurable (decided
  2026-11-03). The live picker stores a swatch NAME (`KIT_SWATCHES`, from `TRIO`) or a hex; v2's `toneStyle()`
  resolves the same seven names plus any hex. — At each swap, read the stored value through `toneStyle()` /
  `Badge variant="custom"` instead of `TRIO` lookups, so stored colours keep rendering unchanged.
- **Charts onto TanStack Charts** (decided 2026-12-22: one engine, replaces the 2026-11-03 choice of Recharts) — three
  libraries still draw charts (ApexCharts, ECharts, Recharts). — Move each chart to Components/Charts by the map in
  `DATA_VISUALIZATION_AUDIT.md` (chunk 4); drop each library when its last chart has moved. Reimbursements stays on
  Recharts for now.
- **Live `StatTile` users get a bigger tile** — the v2 compact Stat Card (its replacement) now follows the benchmark:
  44px icon, 24px value, glow and lift (decided 2026-11-03). — Re-check the 11 `StatTile` screens' row density at
  the swap.
- **Project → Billing phone layout no longer stretches the row's main action** — `ProjectBillingTree.tsx`
  (`narrow` sx on the actions Stack) targets `.MuiButtonBase-root:not(.MuiIconButton-root)`, but the row's
  `WtButton`s render the kit Button since #316, so the full-width rule matches nothing. — Target
  `[data-slot="button"]:not(.billing-row-more)` and check the result on a phone.
- **Every live calendar onto the one v2 calendar engine** (decided 2026-11-03: one engine, customised through
  `getDayState` / `rangeStyle` / `size`; guarded in `src/ds/consistency.test.ts`). Date / time inputs are done (2026-12-03): MUI X, Flatpickr, their wrappers and the native inputs are gone. ~~Left:
  Apply Leave's own `LeaveCalendar` (Storybook Screens/Apply Leave is the target) and FullCalendar (`CustomCalendar`,
  `tw/MonthGrid`). FullCalendar is an event scheduler, not a date picker: keep it until a v2 scheduler is designed, but
  give it the engine's tones.~~ **Superseded 2026-12-10 for calendar interfaces, revised 2026-12-11:** see
  `docs/CALENDAR_ARCHITECTURE_AUDIT.md` and `docs/CALENDAR_IMPLEMENTATION_PLAN.md`. The kit engine stays the date-entry engine.
- **A generic File Field for attachments** — the kit has `ImageField` (one image) only; Apply Leave's "Attach
  Document" is a plain button in Storybook. — Build a kit `FileField` (several files, any type, preview, remove,
  type/size checks) from `ImageField`'s logic and use it in Apply Leave, documents and claims.
- **Dates read through the tenant date format** — Apply Leave (Storybook) formats dates with a fixed
  `en-GB` `DateFormatter` (marked TODO). — Route it through the per-tenant date-format setting once it is built.
- **`StatCard size="sm"` accepts `hint` and never renders it** — the one-row tile returns before the footer, so a
  caller that passes `hint` loses it with no warning (no current caller does; found while merging the v2 stat card,
  2026-11-09). — Either render it under the value in that branch or drop `hint` from the `sm` contract, so the prop
  cannot be passed into a void.
- **`MediaGallery` `UploadMedia` story asserts a photo limit that no longer exists** — it expects
  `/over the 10 MB photo limit/` against a 12 MB fixture, but `IMAGE_MAX_MB` has been 100 since the merge base
  (`38b13838` "Increased Uploading size of both Image & video"), so the warning never renders and the story has been
  red on every branch since. — Derive both the regex and the fixture size from `IMAGE_MAX_MB` so raising the limit
  cannot rot the test again.
- **DataTable row reorder is client-paged only** — `rowReorder` reorders the rows the table holds; with
  `server` paging it only sees the current page, so a keyboard move cannot cross a page boundary (2026-11-09). —
  When a server-paged list needs ordering, pass a `position` offset or a move-relative callback
  (`onMove(id, beforeId)`) so the server applies the move to the full list.
- ~~**"Send for Approval" is all-or-nothing only for the approver check**~~ **DONE 2026-12-09 (backend):** the whole
  send — every month's batch, reimbursements, draft deletes, approval instances and their audit rows — is ONE
  Prisma transaction (`reimbursementBatchSubmission.ts` → `writeSend`); a failure in any month rolls everything back
  and the drafts stay drafts. `createApprovalInstanceForApprovers` and `startRequestApprovals` take an optional `tx`.
  Drafts are claimed first, so a double click is refused (409) rather than creating a second batch. Notifications,
  the inbox sync and the socket event run per batch after the commit. Original note (2026-11-12): each month
  committed in its own transaction, so a failure between months left earlier months sent.
  **Carry over to the NestJS + PostgreSQL move:** keep this shape — one transaction for the writes, side effects
  after commit. **Covered by a DB test:** `reimbursementBatchSubmission.integration.test.ts` (guarded, in
  `test:integration`, refuses any database whose name lacks "test") fails month 2 with a dangling client-company id
  and asserts month 1 left nothing behind; on the pre-fix code it fails (October was sent), on the fix it passes. It
  also pins the double-send race, which the old code lost (both sends won, same expenses promoted twice).

## Icon migration (Lucide)

- **Icon size normalisation, then a size lint** — converted icons keep the exact pixel size the old font class
  produced (`fs-5` → `size-[17px]`), so the app now carries a long tail of odd sizes (13, 14, 16, 17, 18, 21, 23,
  26, 29 px). — After Phase 2 converts every module, snap them onto a small scale (for example 12/14/16/20/24 px)
  in one reviewed pass, then add the D10 lint so new code can only use the scale. Sizes must stay in px, because
  the app's root font is 13px (`size-4` is 13px in the app and 16px in Storybook).
- **`ci-spin` is defined in one screen only** — the spinner class lives in an inline style block in
  `entity/detail/sections/AuditSection.tsx`, so `ci-spin` on an icon anywhere else does nothing. — Use Lucide's
  `animate-spin` (Tailwind) for icon spinners, and delete the local class once AuditSection is converted.
- **`NeedsYourAttention` `STYLE[].icon` is dead data** — the reimbursement attention cards declare an icon per
  style that nothing renders (found in the pilot). — Render it or delete the field.
- **Dismissal belongs in the kit `Badge`** — `Badge` has no `onRemove`, so a chip that can be dismissed
  hand-rolls the affordance (QueryConversation's attachment chips, 2026-11-13). The kit Button cannot be
  used for it: the smallest icon size is `size-6`, which is the full height of an `h-6` badge, so each
  site writes its own 16px button and marks it `data-wt-control="chip"`. — Add `onRemove` to the kit
  `Badge` (with its own story), then delete the hand-rolled buttons and their markers.
- **`pnpm run lint:ui:baseline` fails under pnpm on Windows** — the script uses a shell redirect, `rm -f` and an
  unexpanded `"src/**/*.{ts,tsx}"` glob, so it reports "No files matching" (found regenerating the baselines,
  2026-11-13). Run the same steps by hand with `eslint src --ext ts,tsx -f json`. — Port it to a Node script like
  `gen-rule-baseline.cjs`.
- **`.eslint-ui-baseline.cjs` was stale** — regenerating it dropped 121 files unrelated to Reimbursement (their
  `no-restricted-syntax` Bootstrap-class reports moved to `wisetech/no-legacy-ui`) and added 3 that grew new
  violations since the last run (`ProfileDetails`, `AppSettingsModal`, `KPISettings`). — Regenerate it in the PR
  that touches each module, and migrate those 3.
- **Pre-existing hard lint errors outside Reimbursement** — `CompanyLeadReferences.tsx` (hardcoded currency
  symbol, line 100), `leads/overview/components/Custom.tsx` (`no-unused-expressions`, line 476) and
  `constants/eventKeys.ts` (`{}` type, lines 93-97) fail `eslint --quiet src`. — Fix in their own modules.
- **`rebootShield.test.ts` guards Reimbursement only** — the Reboot override on raw `h1-h6`, `p`, `label`, `ul`,
  `ol`, `li`, `button` and `a` bites every module. Its scanner skips tags on a line that opens a template
  literal (HTML strings). — Promote the scan to a repo-wide test (or an ESLint rule) as each module is converted.

## Frontend: auth & app shell (found 2026-11-14, auth section moved to the kit)

- **Header and aside menus still carry their own sign-out** — `_metronic/partials/layout/header-menus/HeaderUserMenu.tsx`
  and `_metronic/layout/components/aside/AsideDefault.tsx` each repeat the logic now in
  `app/modules/auth/core/signOut.ts` (used by `/logout` and the idle timeout). — When the app shell moves to the
  kit (Sidebar / App shell), call `signOut(dispatch)` and delete both copies.
- **Sign-in footer links** — the old Login showed "FAQs / Plans / Contact Us", all linking to `/` (dead), so they
  were dropped. — If wanted, add them back pointing at real public pages (Auth Layout `footer` slot).
- **Links read green in dark mode** — the app's dark palette maps `--primary` to green, so `link` buttons (e.g.
  "Forgot password?") are green while the CTA stays brand blue. — Decide the dark `--primary` in the theme, not per
  screen.
- **Logout leaves some user data in the browser** — onboarding wizard drafts in `sessionStorage` (bank, CTC) and
  search history not tied to a user (audit C-08). — Clear user-scoped keys in `signOut()` once they are listed.
- **Sign-in shows "KAIZNOVA" initials, not a logo** (2026-11-19) — `AuthScreen.tsx` `PLATFORM_LOGO` is `null`
  because no KAIZNOVA logo file exists yet; the old public `GET api/company/logo` (it served the oldest tenant's
  logo to every tenant's sign-in) is removed. — Drop the KAIZNOVA lockup into `public/media/brand/` and point
  `PLATFORM_LOGO` at it. Splash, favicon and PWA icons are still the WiseTech set (`media/brand/wisetech-logo.png`,
  `icons/pwa-*`) — replace with the KAIZNOVA set in the same pass.
- **Tenant-branded sign-in** — a tenant's own logo on its sign-in page needs a tenant hint first (subdomain, e.g.
  `acme.app.kaiznova.com`) and a public endpoint that answers by that hint only (Wave 1 #407). — Build after the
  domain move; never pick "a" tenant's brand without one.

## Frontend: salary breakdown kit migration (found 2026-12-02)

The salary breakdown view (`BreakdownTable.tsx`, `DeductionPanel.tsx`, `SalaryReport.tsx`) is entirely legacy
UI and not SaaS-ready:

- **Bootstrap/Metronic layout classes** — `d-flex`, `fw-bolder`, `text-gray-800`, `fs-5`, `mb-6`, `me-3`,
  `table-responsive`, `table-row-dashed`, `table-row-gray-200`, `gs-6`, `gy-4`, `bg-light`, `rounded-3`,
  `shadow-sm`, `bullet bullet-vertical`, `h-25px`, `bg-success` throughout. Replace with Tailwind equivalents.
- **Hardcoded colors** — `#f0fdf4` (subtotal bg), `#e5e7eb` (row borders), inline `backgroundColor` styles.
  Replace with token roles (`bg-success-soft`, `border-border`).
- **8+ inline `style={{}}` blocks** — cursor, border-radius, border-bottom, font-variant. Move to Tailwind
  utilities or kit patterns.
- **`AppIcon`** — replace with Lucide icons.
- **Dark mode incompatible** — all hardcoded light-theme colors break in dark mode.
- **Hand-built `<table>`** — the component hand-renders a 4-column table with `<thead>/<tbody>`. Consider
  using kit DataTable for consistency, or at minimum style with Tailwind classes.
- **`DeductionPanel.tsx`** has the same issues (react-bootstrap tooltips, Bootstrap layout, hardcoded colors,
  inline styles, `AppIcon`).
- **`EmployeeDetailsCard.tsx`** uses MUI icons (`WorkOutlineOutlinedIcon`, `SavingsOutlinedIcon`, etc.) and
  `CurrencyRupeeOutlinedIcon` — replace with Lucide equivalents (`Briefcase`, `PiggyBank`, `Wallet`).

Scope: 3 component files + 1 card. No data/calculation changes — pure presentation migration.

## Frontend: salary increments & pay basis (found 2026-12-01, increment dialog moved to the kit)

- **No month picker in the kit's Date Picker Field** — a salary revision is month-granular (the API stores the 1st),
  so `AddEditIncrementDialog` uses the day picker and snaps any pick to the 1st. The kit Calendar already supports
  `granularity="month"` (Calendar story "Month Picker"); `DatePicker` / `DatePickerField` do not forward it. — Add a
  month granularity to the pickers (with a story) and use it for effective months.
- **No working time on the client for pay-rate hints** — `payRateHint` needs the branch's hours/day and working
  days/month for HOURLY/DAILY; no FE source carries them for an employee, so the increment dialog shows no monthly
  projection for those bases. — Expose them (e.g. on the salary-history read or a branch working-time endpoint) and
  pass them in.
- **Increment dialog currency is the viewer's branch currency** (`useCurrencyCode`), like every other figure on the
  increment page. An admin editing an employee of another branch with a different currency sees the wrong symbol. —
  Return the record/employee currency from the salary-history read and pass it to `RateField`.
- **Editing a joining-date-anchored first revision snaps it to the 1st of the month** —
  `createInitialRevision` stores `effectiveFrom = dateOfJoining` (which can be mid-month), but the edit dialog
  always sends the 1st. This moves the revision before the DOJ. Pre-existing (the old dialog did the same). —
  On PUT, the backend should reject `effectiveFrom < dateOfJoining` for the first revision, or the dialog
  should leave the date unchanged on an edit of the initial row.
- **Payroll screens refetch on mount, not by query key** — `usePayrollData` and the my-salary views fetch through
  `useEffect`, so a salary revision can only invalidate `queryKeys.salary.incrementHistory`. — Move them to React
  Query keys under `queryKeys.salary` so writes can invalidate them.
- **Date-wise LOP for hourly/daily staff** — currently LOP deducts full or half days; hourly staff could benefit
  from time-wise LOP that deducts exact hours absent. — Extend the LOP engine to accept a time range per absent
  slot and compute the deduction at the hourly rate.
- **Per-component LOP exemption** — some allowances (e.g. transport) should not be reduced on LOP days. — Add an
  `lopExempt` flag to salary-structure components; the breakdown step skips them when prorating.
- **Multiple rates per person (split shifts, overtime tiers)** — a single `rateAmount` per revision does not cover
  shift differentials. — A `salary_history_rates` child table with `rateType`, `rateAmount`, `hoursApplicable`.
- **Weekly / bi-weekly pay cycles** — `paymentMode` assumes monthly output. — Add a `payCycle` enum
  (WEEKLY / BI_WEEKLY / MONTHLY) on the org config; the engine runs per cycle instead of per calendar month.
- **Revision-change notification** — changing a person's pay basis or rate has no alert. — Emit a
  `salary:revision:changed` event from `compensationService` and wire it to the bell + manager digest.
- **Effective-dated person-level payment mode override** — the override in `employee_policy_overrides` takes
  effect immediately. — Add `effectiveFrom` / `effectiveTo` on the override row so a mid-month mode switch
  splits the month into two proration segments.

## Frontend: dependencies (2026-12-02)

- **React Router is on v7 while v8 is current.** GHSA-x8j4-g9rr-8j87 (ReDoS in `matchPath` trailing-slash
  handling, published 2026-12-01) has no patched 6.x release, so the router went 6.30.4 -> 7.18.7. The bump
  needed no source change at all: every one of the 213 call sites imports `react-router-dom`, which in v7 is a
  pure re-export of `react-router`, and the app passes no `future` flags and uses none of what v7 removed
  (`json`, `defer`, `fallbackElement`, `unstable_*`, `UNSAFE_*`). v8.3.1+ is also patched. — Plan the v8 bump
  deliberately rather than under advisory pressure; `pnpm install` already prints "8.5.3 is available".

## Frontend: test-suite truth & kit reuse (found 2026-12-02, fixing 17 red unit tests)

Seventeen unit tests across eight files were red on `feat/multi-tenancy`. They had **four** independent
causes, not one; everything below is what the fixes surfaced but did not themselves change.

- **`QueryConversation.tsx:371` reads a slice that does not exist** — `(state as any)?.auth?.user?.employeeId`.
  The `auth` slice has `currentUser`, never `user`, so `myEmployeeId` is `undefined` for every viewer and no
  message is ever marked as the reader's own. The `as any` is what hid it, and the test's store mock
  (`auth: () => ({ user: { employeeId: 'me' } })`) enshrined the wrong shape. — The employee id lives in
  `state.employee.currentEmployee.id`; read it from there and drop the cast. Visible behaviour change
  (messages start being attributed), so it wants a deliberate go-ahead.
- **`RecordPaymentModal` should use the kit's `DatePickerField`, not raw `DatePicker`** — it hand-rolls the
  ISO↔`CalendarDate` conversion (`toCalendarDate`) and a `dateTouched` flag to hold the error back until blur.
  `DatePickerField` already "takes and returns ISO strings and holds partial years back" (the note at the top of
  `ds/ui/date-picker.tsx`), which is exactly that job. Worse, `dateTouched` does not work: because `minValue` /
  `maxValue` are passed, React Aria's own range validation marks the field invalid by itself, so the message
  appears mid-edit — and since `onChange` fires per keystroke, typing a year emits `0002-…` first and flashes
  the range error. — Swap to `DatePickerField` and delete the local gating.
- **The address suggestion list in `ds/patterns/location-fields.tsx` is a hand-built combobox** — a
  `<ul role="listbox">` whose every `role="option"` wraps a button (nested interactive content, which ARIA
  forbids), with no `aria-activedescendant` and no arrow-key handling; the only way to reach a suggestion is to
  Tab out of the input into it. — Rebuild on the kit's `Command` / `CommandGroup` / `CommandItem` (the recipe the
  phone field's country list already uses) so the input keeps focus and arrows move the active option. The raw
  `<button>` is now a kit `Button`, which satisfies `consistency.test.ts` but not the real pattern.
- **`Badge` title-cases anything inside it, including timestamps** — `Stale · 3 hours ago` renders
  `Stale · 3 Hours Ago` (`ds/ui/badge.tsx` → `titleCaseChildren`). Correct for a status word, odd for a relative
  time. — Either keep relative time out of badges (chip + separate muted text), or give `Badge` an opt-out for
  content that is not a title. Do not change the title-case rule itself; it is finalised.
- **`VersionHistoryDialog.tsx:179` lowercases a status only for `Badge` to title-case it back** —
  `{q.status.toLowerCase()}` inside a `Badge`. — Pass the status as-is.
- **Ten test files still hand-roll a redux store** — `src/test-store.ts` is now the one test store (every slice
  present, typed against `RootState` so a new slice cannot be forgotten). `CandidateDrawer` and `PipelineList`
  use it; the rest still declare partial reducer maps and will break the same way the next time a shared hook
  reads a new slice. — Move each to `makeTestStore` as it is touched.
- **Four story tests fail axe, and did so before this work** (proven by re-running them with these kit
  changes stashed: the same 4 of 11 fail either way). `pnpm test` / CI run the **unit** project only, so they
  block nothing today, but `pnpm test-storybook` is red:
  - `location-fields.stories.tsx` — `Create Tenant Recipe`, `Interactive`, `Registered Address Only` all fail
    **`aria-allowed-attr`**. — Audit which element carries an ARIA attribute its role does not allow; a likely
    culprit is the `role="listbox"` / `role="option"` markup noted above, which is being rebuilt on `Command`
    anyway.
  - `mfa-enroll.stories.tsx` — `Next Code` fails **`color-contrast`** at `.leading-relaxed > p`. In the
    "first code accepted" state the whole QR block takes `opacity-70`, which drags the already-quiet
    `text-muted-foreground` copy under 4.5:1. — Dim only the QR image, not the text beside it, so the spent
    look is kept without putting prose below the contrast floor. Touches a finalised visual state, so it
    wants a go-ahead.

- **`BiometricDevicesModal`'s test logs `DataTableExport: call registerDataTableExportButton(...)`** — its table
  offers an export but the test never registers a button (the app does it once in `main.tsx:18`), so that modal's
  Export button is effectively untested. — Import the registration module in that test, as
  `PaymentHistoryTable.test.tsx` now does, and assert the export columns.

## Frontend: kit DataTable defaults & label SSOT (found 2026-12-02, syncing `feat/multi-tenancy` with `dev`)

Surfaced while syncing the branch with `dev`. Both items come from `7577a941`
("perf(added sorting feature in DataTable)"); neither is changed here beyond the one-line test fix.

- **The per-column filter row's default flipped to open, app-wide and undeclared.**
  `ds/patterns/data-table.tsx` moved from `React.useState(false)` to
  `React.useState(() => saved.filtersOpen ?? initialFiltersOpen)` with `initialFiltersOpen = true`. Because no
  existing viewer has a saved `filtersOpen` key, `?? true` applies to **every** table and **every** user, not
  just new ones: each list now paints an extra row of inputs under its headers. There is no story showing the
  new default and no note anywhere (`grep initialFiltersOpen docs/` is empty). The kit rule is that finalised
  behaviour does not change silently. — Decide the default deliberately: if open is wanted, add the story and
  say so here; if not, `initialFiltersOpen = false` restores the old look and the prop still lets a screen opt
  in. Either way it needs a visual pass at 360px, where a filter row costs a lot of vertical space.
- **That flip also changes what `role="row"` means in every table test.** The filter row is rendered as
  `TableCell`s inside `<thead>`, so it answers to `role="row"`; `getAllByRole("row")[1]` no longer means "first
  data row". It broke the committed `PaymentHistoryTable` sorting assertion. — The durable form is to scope to
  the body first (`getAllByRole("rowgroup")[1]`, i.e. `<tbody>`), never to index rows across the whole table.
  Worth applying to any table test written from here on.
- **A test re-typed a label the component exports.** `AddEditIncrementDialog.test.tsx` asserted the literal
  `'A pay-basis change starts on the 1st of a month'` while the component exports `BASIS_SWITCH_HINT` for
  exactly that purpose, so `638497d9`'s rename to "pay-type" left the copy stale and the suite red. Fixed by
  asserting on the export. — The same duplication pattern is worth a sweep: a user-visible string a component
  exports should never be re-typed in its test.

## DataTable — Elite SaaS Audit (2026-12-03)

Findings from an S-tier benchmark audit (Linear, Notion, Airtable, Stripe, Jira). Phase 1 (DRY) and
Phase 2 (debounce + filter badge) shipped same session. These remain:

- **P1 — Abort controller for server-paged fetches** — when the user types a new filter while a
  request is in flight, stale data can overwrite fresh data (race condition). Needs consumer-side
  React Query `AbortController` integration. — `src/ds/patterns/data-table.tsx`
- **P1 — `meta.sensitive: true` → auto-wrap cells in SensitiveValue** — the kit has
  `SensitiveProvider`/`SensitiveValue` (`src/ds/patterns/sensitive.tsx`) but DataTable doesn't know
  about it; each consumer wraps cells manually. A column-level flag would auto-wrap. Blocked by
  privacy design decision.
- **P2 — Tenant-namespaced `stateKey` for localStorage** — `readTableState(stateKey)` saves
  preferences keyed only by the string, not by tenant. Switching orgs in the same browser shows the
  previous org's column layout. Blocked by RLS migration (tenant context).
- **P2 — Export respects sensitive state** — even with eye-toggle OFF, export still writes raw
  values. Masked columns should be excluded or values redacted. Depends on `meta.sensitive`.
- **P2 — Error boundary per cell/row** — a throwing cell renderer crashes the entire table. A
  per-row error boundary would contain the blast radius (Airtable shows a per-cell error icon).
- **P2 — i18n string extraction** — "No rows", "Rows per page", "Filter", "All", "Clear selection",
  "Reset layout" etc. are hardcoded English. Extract to a `labels` prop or string map. Blocked by
  i18n infrastructure decision (react-intl / next-intl).
- **P2 — `@media print` stylesheet** — printing cuts off columns beyond the viewport. No print
  styles exist. Stripe/Notion show all columns on print with no sticky headers.
- **P2 — Cell-level keyboard navigation** — no arrow-key grid navigation between cells, no Ctrl+C
  to copy a cell value. Notion/Airtable support both.
- **P2 — Server loading skeleton** — when `rowCount` is set (server mode), no built-in `isFetching`
  indicator between page changes. Stripe shows inline skeletons.
- **P3 — File split** — `data-table.tsx` is ~1,610 lines. Split into focused modules:
  `data-table-filters.tsx`, `data-table-pagination.tsx`, `data-table-state.tsx`.
- **P3 — Multi-column sort (Shift+Click)** — `toggleSorting(dir === "asc")` replaces rather than
  appends. Every spreadsheet supports Shift+Click for secondary sort.
- **P3 — `prefers-reduced-motion` guards** — 3 `transition-*` declarations play regardless of
  system settings. Add `motion-safe:` or `motion-reduce:` Tailwind variants.
- **P3 — Observability instrumentation** — no `React.Profiler`, no `performance.mark()`. When a
  consumer reports slowness there's no built-in way to diagnose filter vs sort vs render.

## Frontend: two documents competing for AGENTS.md (found 2026-12-03, syncing `feat/multi-tenancy` with `dev`)

The `dev` merge conflicted on `AGENTS.md`, and the cause was not two edits to one doc. `a5261310` merged
`origin/codebase-revamp` onto the branch, which had renamed the detailed engineering handbook to
`OldAGENTS.md` (2026-11-17) and installed a shorter generic doc in its place. Meanwhile `dev` kept editing the
real `AGENTS.md`. Resolved by taking dev's version: it is the live SSOT that `CLAUDE.md` imports via
`@AGENTS.md`, it is strictly newer, and it carries the new bottom-space layout rule.

- **`OldAGENTS.md` is now a stale duplicate and should go.** It is a 2026-11-17 snapshot of the same handbook,
  already behind on the Rule-zero narrative and missing the layout-contract rule. Two files describing the same
  rules is the multiple-sources-of-truth failure the handbook itself prohibits, and the stale one is the one an
  agent or a new joiner may read first. — Delete it once someone confirms nothing links to it. Left in place
  here because deleting a tracked doc is not a sync's call.
- **The index gap that invited the parallel doc is fixed, partly.** The generic doc's content (Directory
  Structure, Naming Conventions, Import Patterns, Code Reusability) is a condensation of
  `docs/Cleaning-docs/WISETECH_RECOMMENDED_FOLDER_STRUCTURE.md`, which was in the tree the whole time but was
  not linked from `AGENTS.md` — so it read as missing and got rewritten. A pointer is now in the header line.
  — Worth a sweep for the same shape: any doc under `docs/` that nothing links to will eventually be written
  again by someone who could not find it.
- **`CLAUDE.md` is one line (`@AGENTS.md`), so whoever owns that path owns what every agent loads.** A rename
  of `AGENTS.md` silently changes the instruction set for Claude Code and Cursor in the same commit. — Worth
  treating that path as protected: a rename or replacement wants the same review a lint-rule change gets.

## Role policies per tenant (found 2026-12-04, moving Security PIN / Support policies to `tenant_role_policies`)

Built-in roles (Super Admin, Admin, Employee) are one row shared by every tenant. Their Security PIN and
System PIN support policies were stored platform-wide and locked for everyone; they now live per tenant
(backend `services/tenantRolePolicyStore.ts`, migrations `20261204110000` + `_backfill`).

- **Drop the legacy platform-wide policy rows.** `feature_configurations` rows with module `securityPin` /
  `systemPinSupport` and `company_id IS NULL` are no longer read (copied to every tenant by the backfill) and
  were kept only so a code rollback still works. — Delete them in a later migration once this release has
  been live for a cycle.
- **Policy changes are not pushed to other open screens.** A save fires a window event in the saving tab only
  (`announcePolicyChange` in `SecurityPin/useSecurityPinPolicy.ts`); another admin's open Roles screen keeps
  the old value until reload. The enforcement side is fine (server cache clears on save). — Emit a socket
  event on policy save (like `emitAccessChanged`) and refetch in `useSecurityPinPolicy` / `useSupportAccessPolicy`.
- **PostgreSQL / RLS move:** `tenant_role_policies` carries `tenant_id` and is registered in
  `db/tenancy/tenantRegistry.ts`, so it takes the standard `tenant_id = current_setting(...)` RLS policy with
  no reshaping; `policy` maps to `jsonb`.

## Kit Toast looked different in the app than in Storybook (found 2026-12-04)

Sonner renders the toast `<li>` itself, so it had no `data-slot`. Bootstrap's `.text-primary` / `.border` beat the
tone (navy icon, grey border) and rem sizes followed Metronic's 13px root. Fixed once in the kit: `sonner.tsx`
stamps `data-slot="toast"`; the shield (`scripts/postcss-kit-exemption.ts`) now also covers Metronic's
non-`!important` helper utilities (`shadow-lg`, `shadow-sm`, `cursor-*`, `bg-white`, `border-dashed`…).

- **Any other kit component whose root a library renders has the same gap.** Look for kit wrappers whose root
  element carries no `data-slot` (third-party portals, list items) and stamp it in the wrapper, never per screen.
- **Unlayered Metronic component rules still share names with kit tokens** (`card`, `modal`, `table`, `badge`,
  `menu`, `tooltip`… — mostly `data-slot` values, not kit classes). Harmless today; they go with `_metronic`.

## Kit parity in the live app: what is left after the 2026-12-04 pass (found 2026-12-04)

Audit: every `src/ds` story (310) measured in Storybook with and without the app's unlayered CSS injected.
Fixed in this pass: the shield covers the inside of kit components, Bootstrap element rules (incl. `kbd kbd`, `ul ul`),
Amplify UI's reset; a kit page baseline (font, size, colour) on kit roots; px versions of the text-3xl+ and container
scales; the radius scale resolved per element; `rem` arbitrary values in Calendar, Input Group, Data Table facets,
Description List and the OTP field.

Still open:

- ~~`rem` lengths in kit source (Dialog, Alert Dialog, Sheet, Filter Sheet, Drawer, Form Dialog, Sidebar, Stat Card,
  Calendar)~~: moved to their exact 16px-root px values, 2026-12-04. Inline kit roots (Avatar, Spinner, Icon Box) read
  13px on Metronic pages but set every visible size and colour on their own parts, so nothing renders differently;
  Spinner's colour follows the surrounding text by design.
- Bootstrap markup INSIDE a kit element loses the Bootstrap utilities the kit also defines (`text-white`, `bg-white`,
  `px-4`…) while unlayered Bootstrap component rules (`.badge`) still apply, so the result can be neither: the header
  bell's count turned navy on navy (fixed: now a kit Badge). Any other Bootstrap `badge`/`btn` nested in a kit Button or
  Card has the same risk — convert it to the kit when found.
- Hand-written legacy utilities still in `src/main.css` (`hover-bg-white` and friends) — delete as their callers move.
- When Metronic is removed, the PostCSS shield (`scripts/postcss-kit-exemption.ts`) and the px-scale block in
  `src/main.css` become unnecessary: delete both.

## Clickable = hand cursor, kit-wide (decided 2026-12-04)

The user chose the hand cursor on everything clickable (Tailwind v4 / shadcn default the arrow). One base rule in
`src/ds/styles/tokens.css` covers buttons, links, tabs, menu items, options, switches, checkboxes, radios; the kit's
own `cursor-default` on options, menu items and calendar days became `cursor-pointer` (disabled / unavailable days keep
the arrow). Follow-up: legacy screens still set their own cursors (`.cursor-pointer` helpers, inline styles) — remove
them as screens move to the kit; the base rule makes them redundant.

## Secrets in the UI: masking (found 2026-12-07)

- `Patterns/Authenticator Enrolment` › Next Code fails axe colour-contrast (2.97:1): the QR panel's helper text is
  `text-muted-foreground` inside an `opacity-70` wrapper (`ds/patterns/mfa-enroll.tsx`). Already failing on `HEAD`.
  Dim the QR image only, not the text.
- DONE 2026-12-07, updated 2026-12-10: MFA recovery codes use the kit `SecretField` (`ds/patterns/secret-field.tsx`,
  no story of its own): a text input that only ever holds `*` (`lib/utils/common/mask.ts`), so it masks in every browser;
  paste allowed. OTP / PIN slots draw the same `MASK_CHAR`. Password fields keep the browser's own dots: they must
  stay `type="password"` for password managers and so mobile keyboards do not learn the password.
- Never put `type="password"` on a PIN / OTP box: the browser password manager fills the saved login password into
  it and submits it as a wrong PIN, locking the account out (seen live 2026-12-07).

## Form fields on FieldShell (found 2026-12-07, updated 2026-12-10)

The `@/components/form/*` fields keep their own controls and look. Their label, hint/error and `aria-describedby`
come from the kit `FieldShell` (Forms/Field Shell); the error message replaces the hint (`resolveFieldHint`). Left over:

- **`CheckboxField` is not on `FieldShell`** — its label sits beside the box and `FieldShell` is a stacked frame, so
  `checkbox-field/CheckboxField.tsx` wires `aria-describedby` itself. Move it once `FieldShell` has a horizontal variant.
- **Pattern stories already failing on `HEAD`** — Choice Cards › Disabled, Fullscreen Wizard › Open And Close,
  Location Fields › Create Tenant Recipe / Interactive / Registered Address Only (`aria-allowed-attr`).

## List page headers (found 2026-12-07)

- **Leads, Projects and Contacts each hand-roll the block above their table** — `LeadNewLead.tsx` (white MUI `Box` with
  inline styles), `ProjectTablePage.tsx` (`FilterToolbar`, no title row), `ClientContactsMain.tsx` (Bootstrap `d-flex`
  title row). Move all three to the kit `PageHeader` + `FilterToolbar` so title, filters and actions sit the same way.
  The space above a `DataTable` is already owned by the table.

## Moving to the shared Button (found 2026-12-07)

Needed before the remaining batches (`components/common/button`):

- **Icons are props** — a call site with an icon inside the button must use `startIcon` / `endIcon`; left as a child
  it sits low and loses the gap.
- **White tint on coloured headers** — the shared `TINTED` variant mixes in `oklch`; the old Button's code notes
  that this paints a white tint solid and hides the icon. Reproduce, then fix, before header close buttons move.
- **No `glow`, no `render`/link support, no on-brand header classes** — add them to the shared Button before moving
  the call sites that use them. `render`/`nativeButton` support done (2026-12-08, `ButtonProps` now extends
  `ButtonPrimitive.Props` — see `Button.stories.tsx` › "Rendered as a link"); `glow` and the on-brand header classes
  (`onBrandBarButtonClass` etc. in `ds/ui/button.tsx`) are still only on the frozen kit.
- **The design system imports the old Button** — dialogs, tables and calendar in `src/ds` must end up importing from
  `components/common`; decide whether the shared Button moves into `src/ds` before those batches.

## Frozen-button ratchet's `src/_metronic` blind spot — closed with a second, separate baseline (2026-12-08)

`.eslintrc.cjs:27` ignores `src/_metronic/**` entirely ("vendored Metronic theme — treat as third-party"), so
`wisetech/no-frozen-button` and its baseline (`.eslint-frozen-button-baseline.cjs`, 565 files) never saw that
directory. A grep found **73 files / 94 frozen-button import sites** there, on top of (not included in) the 565
tracked elsewhere — `NotificationsBell.tsx` (migrated to `components/common/button` 2026-12-08, one `WtCloseButton`
left on purpose) was one of them, found only by manual grep.

**Fix:** rather than lifting the blanket `_metronic` ignore (that would also resurrect every other design-system
rule — `no-restricted-syntax`, `no-legacy-ui`, `no-legacy-icons`, etc. — against vendored theme code nobody intends
to otherwise touch, trading one blind spot for a flood of unrelated noise), added a standalone, second lint track
scoped to this one rule:

- `.eslintrc.metronic-frozen-button.cjs` — a minimal config (no `extends`, registers but doesn't enable the other
  plugins so their inline disable-comments still resolve) that turns on only `wisetech/no-frozen-button`.
- `.eslint-frozen-button-baseline.metronic.cjs` — its own 73-file ratchet baseline, same shrink-only semantics as
  the main one.
- `pnpm run lint:button:metronic` — runs it (`eslint src/_metronic --no-eslintrc -c .eslintrc.metronic-frozen-button.cjs`).
- `pnpm run lint:button:metronic:baseline` — regenerates the baseline (`gen-rule-baseline.cjs` gained `--path` /
  `--config` flags for this).

The main `pnpm run lint` / `lint:button:baseline` are untouched — `_metronic` still doesn't exist for them. Not
wired into CI yet (not requested); `lint:button:metronic` would need adding to a workflow for it to run
automatically. The real total across both tracks is **565 + 73 = 638 files** still on the frozen Button.

## Company Showcase: build it from each company's own data (2026-12-07)

The page still runs on WiseTech's brochure (`modules/company-profile/fixtures.ts`), so only WiseTech's organization
sees it (`showcase-owner.ts`). To open it to every company: build `ProfileData` from that company's projects, clients
and services, add stored fields for About / Vision / Milestones, then delete the owner check.

## S3: dedicated private bucket with Block Public Access (found 2026-12-08, fixing SEC-009)

`wise-tech-asset-store-2` holds both deliberately-public assets (career pages, catalogues) and private documents for
several modules (recruitment, reimbursement, invoices, salary slips). Fixing SEC-009 (public salary-slip ACL) only
needed an ACL change (`uploadToS3` → `uploadToS3Private`) — not a new bucket — because the correct control is per-object
ACL discipline, which the bucket already supports (every other private-document type was already using it correctly).

A dedicated bucket's only real added value over that is bucket-level **Block Public Access**, which would make a future
`uploadToS3`-on-a-sensitive-key mistake fail loudly at upload time instead of silently succeeding — but that protection
only pays off if _every_ private-document call site (13 across recruitment, employees, documents, reimbursement, plus
salary slips) moves together; moving just one module's writes to an isolated bucket while the rest stay on the shared
one is false security. Treat this as a deliberate infra-hardening project — inventory every `uploadToS3`/`uploadToS3Private`
call site, decide the new bucket layout (likely: one public bucket for career/catalogue assets, one BPA-enabled private
bucket for everything else), migrate module-by-module, verify presigned-URL/CORS config on the new bucket, retire the
old private-object paths — rather than bundling it into a point fix.

## Legacy `className="badge"` sweep (found 2026-12-08, status-badge colour audit)

Fixing the lead-status badge colour mismatch (kit `Badge` `variant="custom"` now renders the admin's hex exactly —
`src/ds/styles/tokens.css` `--color-tone-strong: var(--tone)`) turned up a wider `className="badge"` grep across
`src/app`. Classified all 12 hits (2026-12-08):

**Fixed:**

- `LeaveSegmentChips.tsx` → `ToneChip` (admin leave-type colour, same WYSIWYG class of bug as the original fix).
- `ProjectConfigure.tsx`'s duplicate hand-rolled `ColorChip` → shared `ConfigColorChip` (same migration
  `LeadsConfigurationMain.tsx` already proved).
- `entity/detail/sections/TeamsSection.tsx` — `managerBadge()` inline-style pill (hardcoded hex, fixed semantic
  roles: Primary Manager / Manager / Past Manager, not admin-configured) → kit `Badge` (`amber`/`indigo`/`slate`).
- `modules/common/components/Graphs.tsx` — leave-status table cell (hardcoded `#FFA500`/`#28a745`/`#dc3545`/`#F39C12`
  per `LeaveStatus` enum) → reused the already-imported, already-used-elsewhere-in-this-file
  `AttendanceStatusBadge` instead of introducing another primitive.
- `user-management/.../UserTwoStepsCell.tsx`, `UserLastLoginCell.tsx` — this module **is** routed
  (`apps/user-management/*` in `PrivateRoutes.tsx`), so these were live, not dead → kit `Badge` (`success`,
  `secondary`).
- `leads/lead/components/LeadOverview.tsx`, `attendance/.../SmartInsightsPanel.tsx` — dead code only (commented-out
  `badge` markup, live code already correct or file fully orphaned). Deleted the dead comment / the whole orphaned
  file (`SmartInsightsPanel.tsx` had zero importers).

**False positives, no action** (matched the `badge` substring, not the Bootstrap class or an identity colour):
`CustomCalendar.tsx` (`mrd-daybadge`), `companies/.../Map.tsx` (`error-badge-container`, `mobile-filter-badge`),
`GlobalSearch.tsx` (`search-shortcut-badge`), `kpis/common/LeaderBoardCore.tsx` (Bootstrap position classes around a
rank-star icon — no background/text colour involved at all).

**Deliberately NOT touched — caught mid-sweep:** `modules/apps/chat/components/Group.tsx` / `Private.tsx` use
real Bootstrap `badge-light-success`/`badge-light-warning` pills, and the module **is** routed (`apps/chat/*`) — an
earlier pass misjudged these as dead/unimported because its importer-grep didn't match the relative
`import {Group} from './components/Group'` syntax (no "chat" substring in that line). The actual, bigger problem:
`ChatPage.tsx` renders entirely hardcoded demo data (fake emails, static unread counts), not wired to any real chat
backend. Fixing the two `.badge` classes there is trivial, but doing it would dress up a non-functional screen as if
it worked — decide first whether this is a real feature to build out or dead Metronic scaffolding to remove, then
revisit the badge classes as part of that call, not before it.

Separately, lower priority: `ToneChip` (`src/app/modules/common/components/ui/chips.tsx`) already renders admin
colours exactly (no colour bug) but is a second, MUI-based chip primitive parallel to the kit `Badge`, used at ~79
call sites (~13 with admin-configured `color=`, the rest semantic `tone=`). Consolidating it into the kit `Badge`
directly is a real DS cleanup, not a bugfix — track as its own initiative, don't fold it into a point fix.

## Payroll: per-run Redis advisory lock for generatePayroll (PAY-013 follow-up)

PAY-013 (commit d7c8bacd) caps per-employee concurrency and gates the upsert on status.
What is NOT done: a Redis-based advisory lock on (month, year) to prevent two concurrent
generatePayroll calls for the same month. The existing LOCKED/APPROVED status gate is a
practical guard; a full run-level mutex (similar to src/db/audit/lock.ts withEntityLock)
would be the complete solution. Lock key: lock:payroll:generate:{month}:{year}; TTL 5 min.

## Payroll: full config fingerprint in breakdown JSON (PAY-004 follow-up)

PAY-004 (commit ebcfae01) adds generatedAt + stamp fields to \_meta.
What is NOT fingerprinted: PF/PT bracket version and attendance/leave record hash.
Full fingerprint: before each generate, snapshot the current PF-bracket row ID,
PT-slab row ID, and a lightweight hash of the attendance records consumed
(e.g. SHA-1 of sorted punch-ids used). Stored as \_meta.configVersion and
\_meta.attendanceHash. Useful for detecting "why did this DRAFT change after
a config edit?" — today that question cannot be answered from the JSON alone.

## PAY-008 — Dedicated salary payment table

**Context:** `paymentHistoryJson` on `Salaries` is a JSON array maintained via read-modify-write. The lost-update race was fixed with `SERIALIZABLE` isolation (commit `7929ca9b`), but the root cause is structural: payment history is an append-only log and belongs in its own table, not a JSON blob.

**Future change:** Create a `salary_payment_records` table (`id PK, salaryId FK, amount, paidAt, paymentMethod, transactionId, referenceNumber, remarks, createdBy, createdAt`) with no JSON merging. `recordSalaryPayment` becomes an `INSERT` + `SUM` aggregate, eliminating both the race and the parse/serialize overhead. `paymentHistoryJson` can be migrated and then dropped.

**When:** Before any high-concurrency payment-recording feature (bulk pay, batch payroll processing). Not urgent while payments are low-frequency per employee.

## PAY-009 — TDS2 "Effective from" date picker in employee form

**Context:** `tds2_enabled_from` was added to `employees` table (backend commit `e08a7fab`, migration `20261209120000_tds2_enabled_from`). The backend API now accepts `tds2EnabledFrom` on employee create/update. The payroll engine gates TDS2 application to months on or after that date; NULL = no gate (backward-compatible).

**Future change:** In the employee salary/deductions form, add an "Effective from" date-picker on the TDS2 row (shown when TDS2 is enabled). Pre-fill to today. Send `tds2EnabledFrom` on save. HR can backdate explicitly if needed.

**When:** Next TDS2-related UI sprint. Low risk — the backend is already wired; this is a pure UI addition.

## Dashboard Pending Requests Table (found + fixed 2026-12-09)

- ~~**Employee Name + Code were two separate columns**~~ — **Done 2026-12-09.** Merged into one `Employee` column using `EmployeeIdentityCell` (SmartAvatar + name + code chip), consistent with every other DataTable in the codebase. `accessorFn` drives search/sort; cell renderer shows the visual. Avatar was not shown because the backend's employee `select` omitted `avatar: true` — fixed in both `getAllPendingLeavesWithStage` and `getApproverQueueLeaves`.

- ~~**Redundant "Waiting On" column**~~ — **Done 2026-12-09.** The Track Approval button in Actions already shows the pipeline; the separate text column duplicated that at the cost of table width.

- ~~**`renderedCellValue` (Material React Table) is dead on the kit DataTable**~~ — **SHIPPED 2026-12-09**: it made every Pending Requests leave type show `—` and blanked 7 cells in `LoanDetails.tsx`. All now use `getValue()`, and lint rule `wisetech/no-mrt-cell-api` (error, with tests) blocks it coming back.

- **Blank Actions for leaves with no approval instance** — `PendingRequestsTable.tsx:619`. Cell returns `null` when `!canAct && !hasApprovalInstance`. HR admins see empty cells with no explanation; a stuck leave looks identical to a just-submitted one. — Show a muted `Badge variant="secondary"` reading "No approver" when `isHrAdmin && !hasApprovalInstance`, so HR knows these need a backfill or resubmission.

## `EntityIdentityHeader` duplicates the kit's `PersonHeader` (found 2026-12-09, BrandHeader migration)

**Context:** While migrating `PlainDialogHeader`/`GlassHeader`'s `onBack` usages to `BrandHeader`
(`src/ds/patterns/brand-header.tsx`), checked whether `RecordHeader` and `EntityIdentityHeader` were
also duplicates. `RecordHeader` (`src/ds/patterns/record-header.tsx`) is not — it's a full-page record
header (avatar + reference-with-copy + title + actions on a plain Card), a different job from
`BrandHeader`'s dialog chrome. `EntityIdentityHeader` (`src/app/modules/common/components/ui/
EntityIdentityHeader.tsx`, MUI + `GlassSurface`) _is_ a duplicate — but of `PersonHeader`
(`src/ds/patterns/person.tsx`), whose own doc comment already says "Replaces the live kit's
`EntityIdentityHeader`." Its 4 live callers (`OnboardingWorkspace.tsx`, `CandidateWizardHost.tsx`, plus
`src/ds/patterns/person.tsx` and `GroupedWizard.tsx` in comments only) all use `variant="compact"`
with `title`/`avatar`/`meta` — none pass `onBack`, `links`, or `chips`, so there's no live behaviour
blocking a migration.

**Future change:** Give `PersonHeader` a `compact` layout (two-line: name+badges on line 1, muted meta
on line 2, 36px avatar) to match `EntityIdentityHeader`'s `variant="compact"`, migrate the 2 real
callers, then delete `EntityIdentityHeader` and its barrel export. `PersonHeader` already covers
`links` and `onBack`; only the compact layout and a `links`-in-compact decision are open.

**When:** Next pass on the `glass.tsx`-family migration (person/record headers are not blocking the
current `BrandHeader` batch). Low risk — 2 call sites, no live `onBack`/`links` usage to preserve.

## Frontend: remaining authorization gaps (audit 2026-12-09)

- **Ownerless settings endpoints are readable cross-tenant** — `GET /api/settings/global` and
  `GET /api/settings/company-profile-settings` have no `companyId` guard (`src/services/settingsService.ts`,
  `src/services/companyProfileSettingsService.ts`); any authenticated user can read another org's settings.
  — Add `companyId = req.user.companyId` on the backend; on the FE, treat these responses as
  tenant-scoped (never cache under a shared key).

- **Frontend write sweep: guard every mutating request** — `src/app/utils/search.tsx` (global search),
  `src/hooks/usePushSubscription.ts` (push-subscription), `src/utils/statistics.ts` (KPI base), and
  `src/services/employee.ts` (KPI scores, star employees) used `localStorage.getItem('token')` with the
  wrong key (`'token'` instead of `'wise_tech_login'`), sending `Authorization: Bearer null` on every
  call. Fixed 2026-12-09 — all five now go through `apiClient` / `api` from `@/lib/apiClient`. Run the
  same grep before each major release: `grep -r "localStorage.getItem" src --include="*.ts" --include="*.tsx"`.

- **Company Showcase DEMO_DATA shown to all tenants** — `CompanyProfilePage` rendered hardcoded
  `DEMO_DATA` and `DeckStage` to every authenticated user regardless of org. Fixed 2026-12-09:
  `ownsShowcase(rootOrgId)` gates the page; non-owners see a "not available" message.
  Outstanding: the page still renders DEMO_DATA for the showcase owner — replace with a live API
  when the backend Company Showcase endpoint is built.

- **Backend P0s (require wisetech-backend)** — see `wisetech-backend/docs/FUTURE_ENHANCEMENTS.md`:
  P0-1 `forgotPassword` mints a full session JWT (should be a one-time-use reset token); P0-2 PIN token
  accepted as a session credential; ~220 unguarded API routes with no RBAC check; RBAC fail-open
  (unmapped write operations default ALLOW instead of DENY); `TENANT_GUARD` defaults to `log` mode
  instead of enforcing. These are on the `auth` branch (unpushed) — push Wave 0 hotfixes before the
  next production deploy.

## Frontend: one API-error extractor (`@utils/apiError`)

- **Finish moving error-message extraction onto `apiErrorMessage`** — 2026-12-09 swept 88 single-expression
  sites (`err?.response?.data?.(detail|message) || 'fallback'`) in 50 files onto the shared helper, which
  prefers `validationError` / `detail` and never shows a bare HTTP status name ("Bad request"). Left on
  purpose because each does something the helper does not: the platform console pages and
  `SupportApprovalsPage` (`platformApiErrorInfo` also returns a `field`); `AuthHelpers` / `apiClient`
  interceptors; `InlineCreateHelpers`, `useApplyLeave`, `services/employee.ts` and `LeadImportService`
  (rethrow `new Error(message)`); `redux/slices/timer.ts`; and the sites with no literal fallback
  (`InvoiceTrackerPage`, `DocumentEditor`, `ProjectBillingWorkspace`, `MeetingFormBody`, `DeductionRules`,
  `RolesAndPermissions.serverMessage`). — Give each a `fallback`-aware call, or extend `apiErrorMessage`
  (e.g. a `field` variant) so `platformApiErrorInfo` can sit on top of it. Also type `apiError.ts` without
  `any`.
- **Network failures now show the caller's fallback, not "Network Error"** — the helper does not read
  `error.message`. If a screen needs to tell "offline" from "refused", add that to the helper once.

## BrandHeader migration used `AppIcon`, which `wisetech/no-legacy-icons` now bans in new code (DONE 2026-12-09)

- **`AppIcon` is itself a legacy form** — discovered 2026-12-09 mid-migration: `eslint-rules/no-legacy-icons.cjs`
  flags any **new** `AppIcon` import as a hard error (`.eslint-icon-baseline.cjs` only grandfathers files
  that already had a legacy icon form before the rule landed). The files migrated from `GlassHeader`/
  `PlainDialogHeader` to `BrandHeader` converted their header's `KTIcon` to `AppIcon` first (user-approved
  at the time); two call sites with **no prior icon import** (`PickerDialog.tsx`, `AddToRoleDialog.tsx`)
  hard-errored and were fixed in place with `DynamicIcon` instead.
- **Swept 2026-12-09:** every `BrandHeader` `icon=` prop across the app (63 occurrences / 52 files, plus
  the 2 already on `DynamicIcon`) now uses `DynamicIcon`, not `AppIcon`. While doing the sweep, found that
  `BrandHeader`'s icon tile (`src/ds/patterns/brand-header.tsx`) already carries `[&>svg]:size-5` on its
  wrapping `<span>` — by CSS specificity this forces any **direct-child** `<svg>` to render at a fixed 20px
  regardless of its own className, which is exactly how the Storybook-canonical usage (`icon={<Lock />}`,
  no className at all) gets sized. `AppIcon` escaped that normalizer because it wraps its glyph in its own
  `<span>` (making the `<svg>` a grandchild, not a direct child), so every `AppIcon`-based header was
  actually rendering at its own `fs-*`-derived size (23/20/18px…) instead of the kit's intended uniform
  20px — a real, silent visual inconsistency, not just a lint technicality. The fix was therefore simpler
  than first estimated: `<DynamicIcon name="…" />` with **no** className (not a `fs-*`→`size-*`
  translation) — the parent governs size, and `text-white` on the old `AppIcon` className was redundant
  too (Lucide strokes `currentColor`, which the header band's own `text-white` already supplies). The two
  earlier `DynamicIcon` fixes (`PickerDialog.tsx`, `AddToRoleDialog.tsx`) had their now-pointless
  `className="size-6"` removed for the same reason. `AppIcon`'s import was dropped from files where the
  header icon was its only use, kept where other (non-header) icons in the same file still need its
  `fs-*`/Metronic-className API. Verified clean: `tsc --noEmit` (project-wide, 0 new errors) and
  `eslint --quiet` on all touched files (0 errors/warnings).

## Pre-mount error splash (`src/main.tsx`) hardcoded one tenant's branding and old colours

- **Fixed 2026-12-09 — tenancy leak:** `showConnectingSplash`/`showFailedSplash` (the "Server
  Unreachable" screen, drawn by raw DOM/`innerHTML` before React mounts, so it cannot render kit
  components) hardcoded "MEP CONSULTANTS PVT. LTD." / "WISETECH · MEP CONSULTANTS" / "Reconnecting
  to WiseTech" — one specific tenant's name, shown to every tenant's browser on any bootstrap
  failure. Replaced with "KAIZNOVA" (the platform brand, matching the sign-in screen's own
  pre-auth-brand convention). The org's own logo (`splashLogoSrc`) was already tenant-aware; only
  the caption text was not.
- **Fixed — stale palette:** both splashes hardcoded the pre-revamp indigo/purple palette
  (`#2238c8`/`#4f63e8`/`#1a237e`…) instead of the live `--brand`/`--brand-deep`/`--brand-bright`
  tokens (`src/ds/styles/tokens.css`, loaded via `main.css` before this code runs) and the
  `--cta-danger`/`--cta-danger-deep` error tokens. Now reads the tokens via `var()`, so it also
  follows a tenant's configured Appearance brand colour once that lands before a failure.
  Also deleted the unused dead `SPLASH_STYLES` constant (defined, never injected).
- **Still open:** the support email is now `official@kaiznova.com` (reused from
  `OrganizationProfileForm.DEFAULT_SUPER_ADMIN_EMAIL`, the one other place this address is used),
  but the phone number (`+91 123 456 7890`) is a placeholder with no real canonical number to
  substitute — replace it once the platform has a real support line.
- **When:** the phone placeholder is low risk (a dead fallback screen, not a live support channel);
  swap it when KAIZNOVA's support line is decided.

## Reimbursement form: projects and companies are searched, not downloaded (DONE 2026-12-09)

- **Done:** the expense form no longer fetches every project and File Location company on open. It loads categories,
  company types and statuses once, plus "facets" (which types/statuses are in use, cached on the server per org
  family for 60s), and fetches projects and companies one typed-ahead page at a time through
  `GET …/projects/reimbursement-options/{search,companies,facets}`. `SearchSelect` gained server-search mode
  (`onSearch` / `loading` / `hasMore`, stories in _Forms / Select / Search Select_) and `useServerSearch`
  (`src/ds/hooks`) holds the debounce and stale-response handling.
- **Behaviour change:** the project list is ordered by title, no longer "ongoing first" (a stable order is needed to
  page). Restore it with a status-aware sort on the server if users miss it.
- **Still open:** `src/hooks/useReimbursementLookups.ts` (drafts inbox name lookups) still reads the old full-list
  endpoint `reimbursement-options`; move it to `ids=` lookups, then delete the old endpoint and its 10,000 cap.
- **Still open:** no component test covers the cascade (type → company → project, and project → type/company/status
  autofill) against the new endpoints; it was verified by typecheck, lint and the kit stories only.

## Partial Date Field (added 2026-12-09)

- **`SearchSelect` appends typed text to a chosen value** — with a value set, the real input holds the chosen label
  while focused, so typing "feb" into a select showing "January" searches "Januaryfeb" and finds nothing. Clicking
  the box and picking from the list works, which is how the date field is used. — Select the text on focus (or clear
  the query on first keystroke) in `src/ds/patterns/search-select.tsx`, with a story for it. Affects every
  `SearchSelect` that already has a value.
- **No inline error on `PartialDateField`** — the contacts form never showed one for these fields, so none was added.
  — Add an `error` prop (the kit `FieldError`) when a form first needs to validate a date such as "anniversary not
  before birth".
- **Contact Summary panel lists no birthday or anniversary** — unrelated to the field, noticed while testing.
- **Payroll four-eyes toggle and audit history screen** — the backend now supports a per-tenant `payrollControls`
  feature-config (`requireSeparateLocker`) and records every payroll money change in the audit log
  (see `wisetech-backend/docs/FUTURE_ENHANCEMENTS.md`). Neither has a screen. — A "Payroll controls" switch in payroll
  settings (kit Switch, saved through `/feature/config`), a clear message on the lock button when the server answers 403
  "Four-eyes control is on", and an "Activity" tab on the payroll month once `GET /api/payroll/:id/audit` exists.

## Payroll: employees left out of a run (found 2026-12-10, Wave 1 P0-3)

Generate Payroll now opens **Employees Not Paid** (`salary/admin/PayrollRunExclusionsDialog.tsx`) listing each employee
the run left out and why: their own set-up (working time, pay basis, no Professional Tax slab for their gender) or an
unexpected error, which the server logs and never sends to the browser.

- **The list lives only in the run's response.** Reload the page and it is gone; the audit event keeps only the ids. —
  Show "not paid this month" on the payroll month itself: the employees active in the month with no salary row. It
  can be derived on the server from the same employee query the run uses, so no new table is needed.
- **The employee-details dialog in `MonthlySalary.tsx` is still MUI** (`Dialog`, `Box`, `CircularProgress`,
  `WtCloseButton`). It sits below react-bootstrap's modal layer and turns off MUI's focus trap on purpose, so the
  payment modals nested in `SalaryView` keep working. The kit dialog traps focus, so swapping it alone would break
  paying from that view. — Move it together with the nested modals (see "salary breakdown kit migration" above).
- **`MonthlySalary.tsx` is 860 lines** (the limit is 600). — Split the toolbar actions (generate / lock / unlock)
  into a hook and the column definitions into their own file when the dialog above moves.
- ~~**The Professional Tax settings save Male and Female slabs only.**~~ Done 2026-12-10: Deduction Rules renders
  the genders from one list (Male, Female, Other Genders), warns while the Other slab is missing, and adds it as a
  copy of the Male slab. See the next section.

## Payroll: Deduction Rules settings (moved to the kit 2026-12-10, Wave 1 P0-1 / P0-3)

`salary-configuration/DeductionRules.tsx` loads and saves; `deduction-rules/` holds the Professional Tax and Provident
Fund sections, their dialogs and the config types (Storybook: *Screens / Payroll / Deduction Rules*). The PF section
has the wage-cap switch (`providentFund.applyWageCeiling`, absent = on), which payroll reads from the next run.

- **The server accepts any DEDUCTIONS payload.** `featureConfigValidation.ts` has no validator for this module, so a
  direct request can save a PF rate of 500% or a negative slab; only the screen checks. — Add
  `assertValidDeductionsConfig` (PF rate 0–100, `applyWageCeiling` boolean, slab amounts ≥ 0), lenient about keys it
  does not know so an old row can still be saved.
- **Professional Tax is one set of slabs per company.** It is a state tax: rates and slab counts differ by state
  (some have five or more slabs, some none), and an employee is taxed by the state they work in. Three fixed rows
  (up to / between / above) cannot express most states. — Slabs per state as a list of rows, picked by the branch's
  state, with the statutory tables seeded.
- **Rows saved with the old key spellings** (`monthlytax`, `MonthlyTax`) show an empty tax field until it is entered
  again; payroll already ignores those keys. — Count them with a read-only query, then rewrite them
  once (auditable, current month onward).
- **Gross Pay Distribution and Custom Rules still draw the legacy frame** (`sc-container`, inline styles, frozen
  Button, `KTIcon`/`AppIcon`). Their CSS is the only rule left in `SalaryConfiguration.tsx`. — Move them the same way,
  then delete `SALARY_CONFIG_CSS`.

## Biometric devices: Push Link panel (added 2026-12-11)

`BiometricDevicesModal/PushLinkPanel.tsx` lets an admin create the tenant's own biometric push link (shown once, copied
from the new kit pattern *Forms / Input / Copy Field*, `src/ds/patterns/copy-field.tsx`).

- **`BiometricDevicesModal/index.tsx` is 809 lines** (limit 600) and loads its devices and branches with `useEffect`
  fetches into local state rather than React Query. — Split the device table, the add/edit form and the stat cards into
  their own files, and move the two loads to `useQuery` so the panel and the table share one cache pattern.
- **Ten screens hand-roll copy-to-clipboard** (`navigator.clipboard` + their own button and feedback): Platform home,
  media card, document detail, invoice and proforma trackers, meeting view, recruitment postings, audit diff viewer,
  and inside the kit `mfa-enroll` and `record-header`. — Where the value sits in a field, render `CopyField`; where it is
  an icon action, add a copy helper to the kit once and reuse it.


## Onboarding draft that survives closing the browser (found 2026-12-15, onboarding a new joiner)

The New Employee wizard keeps its draft in `sessionStorage` (`NewEmployeeWizard.tsx`), so it is lost when the tab or
browser closes and never reaches another device. A server-side draft, owned by the tenant and the person filling it
in, would fix both. It holds personal data (Aadhaar, PAN, bank), so do not simply move it to `localStorage`.

## Narrow recruitment socket to a recruitment-only room (found 2026-12-15, C4 realtime work)

`emitRecruitmentUpdated` in `wisetech-backend/src/utils/socket.ts` sends `recruitment:updated` to
`companyRoom(companyId)` — every authenticated employee of the tenant, not only recruiters. The payload
carries no PII (action code + opaque UUIDs only), and `useRecruitmentRealtime` is mounted only inside
`RecruitmentMain` which requires recruitment tab access, so non-recruiters receive the event but nothing
acts on it. For precision, replace the company room with a dedicated `recruitment:<companyId>` room joined
at socket connection time only for sessions whose verified identity grants recruitment access. This requires
a permission lookup in the socket handshake middleware; see `socket.ts:initializeSocket` for the pattern.

## Requisition approval workflow (C3 audit gap, found 2026-12-15)

`submitRequisitionApproval` in `wisetech-backend/src/handlers/recruitment.ts` bypasses the approval
engine and directly opens a role (status=1). The original reportsTo approval chain was retired (see the
handler comment), and the endpoint was kept for legacy callers. No approval template for `JobRequisition`
exists in the system. For enterprise customers, a manager or HR director should approve a new headcount
request before it enters the pipeline. Fix: add an `ApprovalTemplate` variant for `JobRequisition`,
wire `startApprovalInstance` before `openRequisition`, and add the callback handler that opens the role
on final approval (same pattern as offer letters). Block direct-open for companies that have a chain
configured; fall through for companies without one (same fail-open behaviour as today).

## ApplicationStageHistory fromStatusId / toStatusId FK protection (H5 audit gap, found 2026-12-15)

`fromStatusId` and `toStatusId` on `ApplicationStageHistory` are bare scalars with no Prisma relations to
`ApplicationStatus`. If a status is hard-deleted (not just soft-deactivated), history rows end up with
dangling IDs. Two options: (a) add `@relation` with `onDelete: SetNull` and accept that old history loses
the stage label; (b) denormalize — copy `fromStatusName` / `toStatusName` varchar columns at write time
so history rows are self-contained even if the status is later renamed or deleted. Option (b) is safer
for an immutable audit trail. See `prisma/schema.prisma` → `ApplicationStageHistory`.

## Bell notification outbox / retry (H1 audit gap, found 2026-12-15)

`notificationRepo.createNotification` writes the bell notification row to the DB and fires web push
in one inline call. Email already uses a BullMQ queue with retries (`queueEmail`). Bell notifications
have no equivalent: a transient DB failure returns `null` and the notification is lost. Web push is
fire-and-forget `.catch()`. Callers in handlers use `.catch(() => { /* non-fatal */ })`, which is correct
for advisory notifications but means losses are only visible in logs. Fix: add a BullMQ notification
queue similar to `emailQueue`; write `createNotification` as a queue enqueue rather than a direct DB
write, with a worker that handles both the row insert and the web push with retries. The socket emit
stays synchronous (the bell badge updates live if the tab is open). Until the queue is built, replace
`.catch(() => { /* non-fatal */ })` callers with `.catch((e) => logger.warn('[Bell]', e))` so losses
appear in structured logs.

## ~~OfferRevision history table (H6 audit gap, found 2026-12-15)~~ — SHIPPED 2026-12-15

`offer_revisions` table added. `updateOffer` snapshots BEFORE-state inside the same `captureChange`
transaction on every edit. `GET /api/recruitment/offers/:id/revisions` exposes the trail.
Remaining: UI panel in OfferPanel to display the revision history (order: oldest first, show who
changed it and when, expand snapshot diff on click).

## Resume virus scan on S3 upload (C2 audit gap, found 2026-12-15)

Resumes uploaded via the public apply flow (`POST /api/public/careers/:slug/apply`) are validated for
type and magic bytes (`validateResume`) but not scanned for malware before being stored to S3. If a
recruiter downloads the resume from the HR console, a crafted PDF or DOCX could exploit their viewer.
Options: (a) AWS GuardDuty Malware Protection for S3 (scan-on-put, managed, ~$0.08/GB); (b) ClamAV in
a Lambda triggered by S3 events (open source, needs maintenance); (c) Cloudflare CASB (if on CF
Enterprise). Recommended path: GuardDuty Malware Protection for S3 on the resumes bucket — zero
code change, one AWS Console toggle, findings surface in Security Hub. Block download (presigned URL)
if the scan tag is THREATS_FOUND; allow download if CLEAN or if the scan result is not yet present
(async scan). The download endpoint is in `handlers/recruitment.ts` → `getResumeUrl`.

## Upload constraints on public careers apply form (Phase 5.5 remainder, found 2026-12-17)

The admin candidate wizard now shows `RESUME_HINT` ("PDF · DOC · DOCX · Max 10 MB") beside the
resume picker and `PHOTO_HINT` inside the photo dropzone. The public careers apply page
(`CareersApplyPage.tsx`) is now live at `/careers/:slug`. The resume upload area already shows
the allowed file types — if the hint text from `RESUME_HINT` / `RESUME_ACCEPT` should be
shown explicitly, follow the same pattern used in `CandidateDocumentsSection.tsx`.

## Cloudflare Turnstile on the public apply form (Phase 5.2 follow-up)

The public apply form (`src/app/pages/public/careers/CareersApplyPage.tsx`) bypasses Turnstile
in development (the backend's `verifyTurnstile` returns `{ ok: true, skipped: true }` when
`TURNSTILE_SECRET_KEY` is unset and not in production). For production, wire in the widget:
1. Set `VITE_TURNSTILE_SITE_KEY` in the production env.
2. Load the Cloudflare Turnstile script (`https://challenges.cloudflare.com/turnstile/v0/api.js`)
   and render a `cf-turnstile` widget inside the form.
3. On callback, capture the token and pass it as `turnstileToken` to `submitPublicApplication`.
No backend change is needed — the backend already validates the token when present.

## IPv6-aware rate limiting on public apply route (H7 refinement, found 2026-12-15)

The public `/apply` endpoint already has an `applyLimiter` at 5 req/min. It uses Express's default
`req.ip` key, which does not collapse IPv6 /64 subnets. An attacker on IPv6 can rotate within their
/64 and bypass the per-IP window. Fix: replace the default key with `clientIpKey` from
`signInRateLimit.ts` (which calls `ipKeyGenerator` from `express-rate-limit`). One-line change in
`routes/publicCareers.ts`.

## Onboarding cases: remove the old hiring path (Wave 1 follow-up, 2026-12-17)

The create form saves to an onboarding case on the server (`src/lib/onboarding/case-session.ts`) and hires with one
request. The old path still exists behind `VITE_ONBOARDING_CASES=false`. Once cases have proved themselves in
production, delete together: the flag, `wizard/browser-draft.ts`, `wizard/browser-hire.ts`, the `!onboarding` branches in
`NewEmployeeWizard.tsx`, and `stashConversion` / `takeConversion` / `linkConvertedEmployee` in `services/recruitment.ts`.

Also noticed, not changed:
- `NewEmployeeWizard.tsx` is still about 1,550 lines (it was 2,036). The Yup schemas and the edit path are the next parts to move out.
- First and last names must have at least 4 letters, so "Rao" or "Ali" cannot be entered.
- The Upload Documents notice says PDF only, while the picker also accepts other types.
- In edit mode, a bank or education file that fails to upload leaves the old file under the new file's name.
- The App Role select warns about an out-of-range value until the roles have loaded.

## Employee edit form: stale and partial saves (found 2026-12-19)

The edit form now sends the retention, TDS 2 and professional-fee block only when the stored pay was loaded
(`deductionsToSave`). That closes "pay that never loaded is saved back blank", not "a loaded form holds an old value".

- **Stale-form check** — an edit saved from a copy loaded earlier overwrites newer changes with no warning. —
  Send the `updatedAt` the form loaded; the server refuses with 409 when the record has moved on.
- **Send only the step's own fields** — `NewEmployeeWizard.tsx` sends the whole employee on every step save.
  The step-to-fields map near the top of the file already knows what each step owns. — Build each save from it.
- **Warn before switching off a deduction that has a stored amount** — one click on the switch clears the amount and
  the dates (`clearOnDisable`). — Confirm dialog naming the amount that will be lost.
- **Birth dates stored at local midnight** — four employees hired 21-24 Sep 2026 have a birth date stored at 18:30 UTC,
  which a UTC reader shows as the day before. `toWireDate` (`src/utils/dateFormats.ts`) goes through dayjs and the
  browser's timezone, the likely source (not proven). — Send calendar dates as plain `YYYY-MM-DD` strings and
  normalise on the server.
- **Placeholder birth dates** — a few staff carry a birth date of 1 January with an implausible age (1 and 13 years).
  Nothing checks a minimum age. — Validate in the form and on the server.

## Purchase item wizard

Added 2026-12-22. The wizard saves to the Purchase service (2026-12-24).

- **Permission for rates** — changing a rate has no permission of its own.
- **Supplier company type** — every company the organization owns is offered as a supplier.
- **Item list** — the page has no list, search or edit yet. The "may already be saved" message tells the person to
  check a list that does not exist; the similar-name hint under the name is the only way to look.
- **Quick add in a purchase order** — add an item without leaving the order.
- **Excel import** — bulk items.
- **Live updates need the sign-in cookie** — a browser socket cannot send an `Authorization` header, so a session held
  only as a stored token (from before the cookie release) gets no live updates and is not told. — Ends when the header
  fallback is removed.
- **Barcode preview** — show the barcode that will print.
- **Money formatting inside `NumberField`** — the rupee value is shown as a hint. The check that blocks half-typed
  input such as `1e` lives in the wizard; move it into the field when a second screen uses it.
- **Test stand-ins** — move the jsdom animation stubs into `src/test-setup.ts`; several test files copy them.

## Purchase: new category and unit (found 2026-12-25)

- **New Unit is beside the base unit only** — a unit for an "Other Unit" row is made from that button and then picked
  in the row. — Add the button to the rows if people ask for it.
- **The new-entry dialogs hold their own state** — name and checks are `useState` with a zod check, not react-hook-form.
  — Move them if the dialogs grow more fields.

## Site & Hybrid attendance approval (found 2026-12-21)

- **Weekly and monthly views have no "Pending approval" state** — the daily boards label a waiting request (shipped
  2026-12-21), but the period summary and Overview week/month lists still read that day as absent until it is decided.
  — Return pending requests for a range too and give the day its own mark in `periodSummary`.
- **The punch purpose is worded in two places** — the admin boards read the server's `purposeSummary`
  (`purposeForBoard`, which drops stand-in and biometric notes), while the request lists still build their own line with
  `purposeText`, so a stand-in remark from an older client shows there as if it were a purpose. — Send `purposeSummary`
  on the request-list endpoints too and delete `purposeText`.
- **The employee's own attendance views do not show the purpose** — only the admin boards and request lists do.
- **The daily board has no room for a sixth column** — the five existing columns already need about 920px, so the
  purpose sits under the Check-In time (and is an export-only column) instead of in a column of its own. At 1366px
  the board still scrolls sideways by about 18px when a long purpose is on screen. — Slim the Employee and Check-In
  columns, or let the board hide the Duration column on laptop widths.
- **Punch modal is still Bootstrap markup** — `WorkingMethodOptions.tsx` (1,000+ lines, five browser-side point
  calculations) was changed only where approval needed it. — Move the points to the server, then rebuild on the kit.

## Recruitment (2026-12-22)

- The kit `Card` pads only top and bottom; content needs `CardContent` or side padding. Other modules may have flush cards.
- Column filter chips are off in recruitment (`facet: { chips: false }`); other modules still show them beside the same column dropdown.
- The candidate sections are on the kit (`ds/patterns/formik-fields`, `file-field`). The job wizard fields and the apply-form builder are on the kit too.
- The other candidate wizard steps are the shared employee onboarding sections, still in the old look, so one wizard shows both. Move them with the employee module.
- At phone width the shared `WizardFooterActions` buttons overlap (Save Candidate, Save & Continue). Affects every wizard.
- Candidate identity documents are capped at 5 MB, employee documents at 10 MB. Align them if recruiters hit the lower cap.
- The wizard Summary shows the CTC band as bare numbers (`900000 – 1200000`); format it as money.
- Two stories fail on their own: `ds/patterns/fullscreen-wizard` "Open And Close" (accessibility) and `components/form/switch-field` "Disabled".
- Candidates and Pipeline column filters other than Source and Position cover loaded rows only; move them to the server if lists outgrow one page.
- "All organizations" lists same-named sources and roles twice in the column filters, and a pick matches one of them.
- Card views of Roles and Job Adverts have no search.
- Version history is on the kit, but the compare view (`DiffViewer`) and the restore dialog (`ResetModal`) behind it are still the old look.
- The scorecard dialog closes without asking about unsaved changes.
- 360px/dark check (2026-12-22): the public careers apply page was not covered; dev has no careers site configured.
- `ConfigColorChip` / `ConfigChipGrid` are adapters over `MasterGrid` / `MasterTile`; move their nine screens to the kit imports, then delete the adapter.
- Chip screens check (2026-12-22), seen and not fixed:
  - `OrganizationConfigure.tsx` uses the chip but nothing imports it.
  - `ConfigSectionCard` puts its loading `Skeleton` (a `div`) inside the `SectionHeader` `<p>`, which logs a console error.
  - Projects → Configure, dark: payment plan cards and project status pills stay white.
  - Projects → Configure, 360px: the per-organization year/number selects are cut off (the Fiscal Year overlap is fixed: a narrow `DateRangePicker` now wraps).
  - Meetings → Configure, 360px dark: "Meetings on the calendar" sits on a white surround.
