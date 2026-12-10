# Calendar Implementation Plan

**Date:** 2026-12-10 · **Revision 4 (for approval)** · **Builds on:** `docs/CALENDAR_ARCHITECTURE_AUDIT.md` (_Audit §n_), partly superseded (§1) ·
**Status:** plan only. Revision 4 edited documents only (this plan, the audit, `docs/FUTURE_ENHANCEMENTS.md`). No source code, packages or config changed.

**Tags.** **[V]** verified in code or the backend · **[M]** measured in a production build · **[E]** stated in official FullCalendar docs, npm, CDN
files or installed package types · **[A]** assumption, **must be proven in F1** · **[PD]** product/design decision. Paths are relative to `src/`
unless they start with `docs/`, `scripts/` or `e2e/`, or name a root file. Code is referred to by function or component name. A line number,
where one is given, refers to HEAD `7a1e056a` (`codebase-revamp`, 2026-12-10).

**Direction (settled 2026-12-10):** the latest stable FullCalendar is the common engine for the four calendar interfaces: Workspace,
Meetings, Attendance and Apply Leave. Each feature keeps its own data, rules, permissions and interactions. Each migration is gated on proven
parity and accessibility (§7). A calendar whose gate fails keeps its current implementation; no migration is forced.

**Out of scope, untouched by every chunk and every doc edit:** `DatePickerField`, `DateRangePickerField`, `FiscalYearRangeField`,
`MonthPickerField`, `TimePickerField`, the kit date-entry engine (`ds/ui/calendar.tsx`, `date-picker.tsx`, `date-field.tsx`) and every other
date-entry implementation, with their stories, inventory entries and usage-doc entries. The only adjacent edit is one comment line in
`ds/consistency.test.ts`, made in L1 and only if L1 ships (§8 L1).

### Revision 4 changes

| #   | Change                                                                                                                                                                                                                                     | Where              |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------ |
| 1   | **Settled:** FullCalendar for all four calendar interfaces. This supersedes the 2026-10-28 and 2026-11-03 React Aria engine decisions **for calendar interfaces only**; date entry is unchanged. `FUTURE_ENHANCEMENTS.md` updated to match | Direction, §1      |
| 2   | The audit sections this plan supersedes, and the audit recommendations dropped on purpose, are listed with reasons                                                                                                                         | §1                 |
| 3   | `ProjectMeetings` is **not** read-only: users with Write can drag. Corrected here and in the audit. M1 keeps today's drag rules, denied dialog and payload exactly                                                                         | §0.3, §2.2, §8 M1  |
| 4   | Keyboard rule clarified: moving focus between our own day buttons is allowed; duplicating FullCalendar's visible range, grid or navigation is not                                                                                          | §3, §7.1 A10, §7.2 |
| 5   | CustomCalendar is split into four files with one responsibility each (AGENTS.md 600-line rule). The reason and the lint-ratchet consequence are recorded                                                                                   | §3, §8 W2          |
| 6   | Tablet touch check **A14** added to F1 (768 and 1024 px, real devices). W0 records today's tablet behaviour as its reference                                                                                                               | §7.1, §8 W0        |
| 7   | B0 investigates and measures before changing anything. The documented rolldown behaviour behind the problem is recorded, and the candidate fixes are ordered                                                                               | §0.3, §8 B0        |
| 8   | The route-measurement script is committed in W0, so every size criterion can be reproduced                                                                                                                                                 | §5, §8 W0          |
| 9   | W2 runs in parallel with B0 and F1                                                                                                                                                                                                         | §8 Order           |
| 10  | W1 corrected: the **Add New Holiday** modal is unreachable (Revision 3 said it was reachable). The remaining dead code was re-verified and is listed by name                                                                               | §8 W1              |
| 11  | Stale line references replaced by names; file sizes refreshed                                                                                                                                                                              | Throughout         |

---

## 0. Facts

### 0.1 FullCalendar v7, documented **[E]**

| Topic                     | Fact                                                                                                                                                                                                                                                                                            | Source                                                     |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Version                   | npm `latest` = **7.1.5** (`legacy` = 6.1.22), re-checked 2026-12-10. Peer `temporal-polyfill@^1.0.7` (required). Supports React 17–19                                                                                                                                                           | registry.npmjs.org; docs/react                             |
| Packages                  | Plugins are sub-paths of `@fullcalendar/react` (`/daygrid`, `/timegrid`, `/multimonth`, `/interaction`, `/list`). `@fullcalendar/daygrid` and the other separate packages are removed; the bootstrap 4 theme and `themeSystem` are removed                                                      | docs/upgrading-from-v6                                     |
| React                     | "written in React itself"; render hooks return JSX; `ref` + `getApi()` documented; `useCalendarController()` documented; "memoize them with useMemo and useCallback"                                                                                                                            | docs/react, docs/CalendarController                        |
| Renames that hit our code | `dayCellClassNames`→`dayCellClass`, `dayCellContent`→`dayCellTopContent`, `multiMonthMinWidth`→`singleMonthMinWidth`, event `backgroundColor`/`borderColor`→`color`, `textColor`→`contrastColor`; `headerToolbar` off by default; FullCalendar no longer bundles CSS                            | docs/upgrading-from-v6                                     |
| Day cells                 | Hooks: `dayCellClass`, `dayCellTopClass`, `dayCellTopInnerClass`, `dayCellTopContent`, `dayCellInnerClass`, `dayCellBottomClass`, `dayCellDidMount`, `dayCellWillUnmount`. Content goes "inside the inner-most wrapper"; there is no whole-cell content hook; the hook info has no `isDisabled` | docs/day-cell-render-hooks                                 |
| Keyboard / ARIA           | "any interactive element can be focused with the tab key"; `eventInteractive` makes events focusable. Day-cell focus, Enter on cells and arrow keys are **not mentioned**. DayGrid "is now a `table` (cells `role="cell"`)"                                                                     | docs/accessibility, docs/eventInteractive, CHANGELOG 7.1.2 |
| Selection                 | `selectable` = "clicking and dragging"; `selectAllow` sees whole spans; `dateClick` needs the interaction plugin; no hover callback                                                                                                                                                             | docs/selectable, selectAllow, dateClick                    |
| Background events, drag   | Background events, `editable`, `eventDrop`, `eventResize` and `revert` exist                                                                                                                                                                                                                    | docs/background-events, eventDrop                          |
| Touch                     | v6 documents `longPressDelay` / `eventLongPressDelay`: on touch devices a drag starts only after a long press. The v7 names are to be confirmed (A14)                                                                                                                                           | docs/longPressDelay (v6)                                   |
| Theme                     | `themes/forma` = a JS plugin (adds opaque `.fc-forma-*` classes and icons) + a plain-CSS `theme.css`. Colours come from about 20 `--fc-forma-*` variables that a palette defines; the palette's dark mode keys on `[data-color-scheme=dark]`. `skeleton.css` uses opaque `.fc-*` classes        | jsDelivr files `themes/forma/*`, `skeleton.css`            |
| Temporal                  | The polyfill is used internally and "DOES NOT INSTALL IT GLOBALLY"                                                                                                                                                                                                                              | docs/temporal-polyfill                                     |
| Headless                  | `@full-ui/headless-calendar`: beta, "not yet thoroughly documented", offered to Premium users; exports date utilities only. **Not used**                                                                                                                                                        | npm README, `index.d.ts`                                   |
| Sizes                     | Bundlephobia: `@fullcalendar/react@7.1.5` 31.7 KB gzip (main entry), `temporal-polyfill@1.0.7` 19.5 KB gzip                                                                                                                                                                                     | bundlephobia.com                                           |

### 0.2 Assumptions, each proven or disproven in F1 **[A]**

A1 locale path `@fullcalendar/react/locales/en-gb` · A2 `multiMonthMaxColumns`, `titleFormat`, `eventDisplay` and `dayMaxEvents` behave as
in v6 · A3 `getApi()` drives `PeriodNavigator` · A4 Forma + our token palette re-colours everything, light and dark · A5 the app shell's
global CSS does not break v7 · A6 background events can paint per-day washes **under** top-content pills · A7 a `dayGridMonth` drop keeps
the meeting's clock time and duration · A8 per-event `editable` and `moreLinkClick` → our dialog · A9 a full-cell button fits inside a day
cell using documented hooks only · A10 the real keyboard behaviour of day cells · A11 the screen-reader experience of `table`/`cell` + our
buttons · A12 bundle and render performance within the §5 rule · A13 v7 builds under Vite 8 / rolldown, Storybook and vitest · A14 tablet
touch (long press, drag, scroll, tap) behaves as today's W0 record.

### 0.3 Local facts **[V]/[M]/[E]**

- **Bundle [M] (W0, 10 Dec):** the calendar chunk is still preloaded on every page; see §5.1 (`pnpm measure:routes`).
- **`MeetingsList` is already startup code [M]:** `MeetingViewModal.tsx` is in the entry chunk and imports `MeetingsList` statically, so
  `MeetingsList` is in the entry's static closure on every page (W0). M1 must therefore import FullCalendar **lazily inside** `MeetingsList`;
  a static import would put the calendar chunk back into startup.
- **Chunking [E]:** the installed rolldown 1.2.19 types document that `manualChunks` is deprecated and converted into one `codeSplitting`
  group, and that a group includes its captured modules' dependencies by default (`includeDependenciesRecursively: true`). This is the
  likely reason `react` and `preact` end up in `vendor-calendar` **[A]**; B0 confirms it.
- **Bootstrap [V]:** `scripts/postcss-kit-exemption.ts` exempts only `[data-slot]` elements from Bootstrap's unlayered `!important` utilities.
  The shadcn registry's Tailwind class-hook theme (`border`, `p-*`, `m-*` on FullCalendar elements) would lose to Bootstrap, so **we do not use
  the registry file**. The packaged CSS theme uses opaque classes.
- **Meetings consumers [V]:**
  - `calendar/views/Meetings.tsx` (2 routes) always passes `onReschedule`.
  - `ProjectMeetings.tsx` (project and contact detail) passes `onReschedule` **only when `canWrite`**. It is **not** read-only.
  - `ShowEmployeeDetailsToggle.tsx` renders `<MeetingsList mode="employee">` without `onReschedule`: **read-only**.
  - Helpers only (no calendar rendered): `CalendarConfigure.tsx`, `MeetingsOverviewTab.tsx`. The Table layout is the kit `DataTable`.
- **Meetings drag today [V]**, in `MeetingsList`:
  - grid level: `dragEnabled = !!onReschedule && !isPhone`, where `PHONE` = `(max-width:600px)`;
  - per chip: `draggable = dragEnabled && !isCancelled(m) && viewerCanManage(m)`, so chips the viewer cannot manage never start a drag;
  - on drop: `rescheduleTo(m, dayIso)` checks `viewerCanManage` again and shows the `MEETING_MANAGE_DENIED` dialog if it fails. It then
    shifts start and end by whole days and calls `onReschedule(m, { startDate, endDate })`;
  - native HTML5 drag and drop; the grid moves only when the parent's data changes (no optimistic move).
- **ApplyLeave reach [V]:** statically reachable from My Leaves (`PersonalAttendanceView`), the admin `EmployeesAttendanceView` **[M]**,
  approvals (`domains/registry.ts` → `LeaveDetail`) and the workspace calendar.
- **Keyboard today [V]:** `MonthGrid` and `LeaveCalendar` both use `role="grid"` with one tab stop. Arrows move ±1 day / ±1 week, Home/End
  go to the ends of the week, PageUp/PageDown change month (Shift for year).
- **v6 overrides [M]/[A]:** `CustomCalendar.premium.css` has 66 `.fc` selectors, and Metronic `_fullcalendar.scss` / `_full-calendar.scss`
  target v6 classes. v7 uses opaque classes **[E]**, so these are expected to stop matching **[A]**. The workspace restyle therefore happens in
  the upgrade.
- **Workspace [V]:**
  - 21 requests per mount and per year change;
  - dead and unreachable code, listed by name in W1;
  - former-employee anniversaries never load;
  - date/data bugs (Audit §7.1; holidays = PD4);
  - the mobile sheet has no focus trap.
- **Sizes [V]:** `CustomCalendar.tsx` 1,903 lines after W1 (1,984 before) · `MeetingsList.tsx` 3,244 · `ApplyLeave.tsx` 1,225 · `LeaveCalendar.tsx` 499 ·
  `MonthGrid.tsx` 357 · `DayCell.tsx` 239.
- **Lint ratchet [V]:**
  - `CustomCalendar`, `MeetingsList`, `MonthGrid` and `LeaveCalendar` are on the frozen-button baseline.
  - `CustomCalendar` and `MeetingsList` are also on the icon, legacy-UI and UI baselines; `MonthGrid` is also on icon and legacy-UI.
  - A file **not** listed fails hard on the same rule. Baselines only shrink (growing one needs an explicit `--grow`).
  - `AttendanceCalendarPanel` and `DayCell` are on none.
- **Tests:** none on `CustomCalendar`, `MonthGrid` or `LeaveCalendar`. `MeetingsList` has pure-helper tests (`meetingHalves`, `meetingToday`)
  and no dark mode (163 hex literals, 0 dark references, 2 Dec).

---

## 1. Relation to the audit

The audit (2026-12-01) recommended FullCalendar for event calendars only. On 2026-12-10 the product direction made it the engine for all four
calendar interfaces, so parts of the audit are superseded. Its findings about bugs, dead code, data waste and duplication still stand. A note at
the top of the audit points here.

### 1.1 Superseded audit sections

| Audit section                                                | What it said                                                                                                                                                                                 | Now                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| §1, Recommendation row                                       | FullCalendar for event calendars only; not for attendance, Apply Leave or pickers                                                                                                            | FullCalendar for all four calendar interfaces, each gated (§7). Pickers unchanged                                                                                                                                                                                                  |
| §5 row B + "B — answers"                                     | Meetings calendar on FullCalendar only once Week/Day is confirmed                                                                                                                            | Month migrates now (M1); Week/Day stays PD2 (M2)                                                                                                                                                                                                                                   |
| §5 row C + "C — answers"                                     | Attendance: keep as is                                                                                                                                                                       | Migrate only if gate G passes (A1); otherwise keep `MonthGrid`. Attendance paint and logic are kept either way                                                                                                                                                                     |
| §5 row D + "D — answers"                                     | Apply Leave → kit `RangeCalendar`                                                                                                                                                            | FullCalendar if gate G passes (L1); otherwise keep `LeaveCalendar`. The `RangeCalendar` route for Apply Leave is closed                                                                                                                                                            |
| §6.2 "Which files to take"                                   | Adapt the registry `event-calendar-views.tsx` (Tailwind class hooks)                                                                                                                         | Packaged Forma `theme.css` + our token palette; no registry file and no `components.json` registry entry (Bootstrap reason, §0.3)                                                                                                                                                  |
| §8 rule of thumb, file tree, Q3, Q4 (Apply Leave clause), Q6 | Day-state calendars → kit engine; `ds/ui/event-calendar.tsx`; `WorkspaceCalendar.tsx` rename; base defaults incl. `fixedWeekCount={false}`, `dayMaxEvents`, `longPressDelay`, `eventDisplay` | `components/common/calendar/FullCalendarBase.tsx` with fewer defaults (§3; Attendance needs fixed six-week months); `CustomCalendar.tsx` keeps its name and path; split as in W2                                                                                                   |
| §9 Phase 1                                                   | Clean, extract, fix, split in four files                                                                                                                                                     | Reshaped as W1 (dead code), W2 (builder + split), W3 (bugs; #3 and #4 become PD4 and PD3)                                                                                                                                                                                          |
| §9 Phase 2                                                   | v7 + registry theme                                                                                                                                                                          | F2, with Forma CSS instead of the registry file                                                                                                                                                                                                                                    |
| §9 Phase 3                                                   | Meetings only with Week/Day; split `MeetingsList`                                                                                                                                            | M1 (Month) without that condition; the split is dropped (§1.2)                                                                                                                                                                                                                     |
| §9 Phase 4                                                   | Apply Leave on the kit engine                                                                                                                                                                | Replaced by L1                                                                                                                                                                                                                                                                     |
| §9 Phase 5                                                   | Date entry on the common pickers                                                                                                                                                             | Done 2026-12-03; out of scope                                                                                                                                                                                                                                                      |
| §9 Phase 6                                                   | Widen the guard; fix inventory and `FUTURE_ENHANCEMENTS.md`                                                                                                                                  | Guard dropped (§1.2); docs in D1 and in this revision                                                                                                                                                                                                                              |
| §10 rows E2 (layout), `timegrid`, D1, D2, D3, D6             | Conditional / keep / consolidate onto `RangeCalendar` / Storybook target                                                                                                                     | E2 → M1. `timegrid` package removed in F2 (v7 folds plugins into `@fullcalendar/react`). D1/D2 → A1 if gate G passes. D3 → L1 if gate G passes. D6 (Storybook _Screens/Apply Leave_, kit `RangeCalendar`) is no longer L1's target; it stays untouched as a date-entry engine demo |
| §11 Unknowns                                                 | Bundle cost, v7 names, tablet drag                                                                                                                                                           | Proven in F1 (A1–A3, A12, A14)                                                                                                                                                                                                                                                     |

### 1.2 Audit recommendations dropped on purpose

| Recommendation                                                                                                             | Why dropped                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rename `CustomCalendar` to `WorkspaceCalendar` and move it into `calendar/workspace/`                                      | File churn with no user or code benefit; importers and the CSS import stay valid                                                                                                                                 |
| Take the registry `event-calendar.tsx` composition with `useCalendarController`                                            | `getApi()` already drives `PeriodNavigator` (A3); one layer fewer                                                                                                                                                |
| Split `MeetingsList` (Phase 3) as part of the migration                                                                    | M1 replaces only the month grid. The file is a temporary exception; its responsibility-based split is planned before M1 (PD15)                                                                                   |
| Widen `ds/consistency.test.ts` to `src/app` (Phase 6)                                                                      | Its rule detects React Aria calendar grids. Under this plan FullCalendar is imported only by `FullCalendarBase`, and hand-built grids retire only through gates. Revisit if a second FullCalendar import appears |
| Shared defaults `fixedWeekCount={false}`, `dayMaxEvents`, `longPressDelay`, `eventDisplay="block"` in the shared component | Consumers set them; Attendance needs fixed six-week months                                                                                                                                                       |
| Align the dashboard `UpcomingThings` "next birthday" rule (§7.2)                                                           | Outside the four calendar modules                                                                                                                                                                                |

### 1.3 Corrected in the audit (2026-12-10)

- `ProjectMeetings` is not read-only (E2 row, §4 map); `ShowEmployeeDetailsToggle` is the read-only consumer.
- Its line numbers are as of 2026-12-01.

### 1.4 History

- **Rev. 1 → 2 (product direction):** v6 → v7; one thin shared wrapper; Meetings Month, Attendance and Apply Leave evaluated for
  FullCalendar; theme from the packaged Forma CSS plus our palette.
- **Rev. 2 → 3:** no pre-migration keyboard refactor (K1 removed); measured bundle with a budget rule instead of 100 KB; stronger gates; W1
  kept clear of F1; inventory edits limited to calendar entries; F1 as a proof matrix; thinner (no new CSS file, no meetings component).
- **Rev. 3 → 4:** the table at the top.

---

## 2. Per-calendar evaluation

### 2.1 Workspace (`CustomCalendar.tsx`, 1,903 lines after W1, FullCalendar v6 today)

| Dimension     | Assessment                                                                                                                                                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Native        | `dayGridDay/Week/Month`, `multiMonthYear`, `dayMaxEvents` + popover, `select`, `dateClick`, `eventClick`, focusable events, `datesSet`, `getApi()` **[E]**                                                                      |
| Custom        | `renderEventContent` (avatar/dot, time, short/full title); `renderDayCellContent` category icons → `dayCellTopContent`; today marker (PD6)                                                                                      |
| Preserved     | Filters (localStorage), right panel, chooser (Holiday / Leave / Meeting), cards, admin birthday card, meeting chip → Meetings tab with date, mobile sheet, year columns 2→1 under 768 px, long-press (`longPressDelay` 1000 ms) |
| Redesigned    | Visual layer (Forma + token palette replaces the v6 `.fc` overrides); v7 renames (§0.1)                                                                                                                                         |
| Structure     | Split into four files (W2); main file ≤ 600 lines by W4 (§8 W2)                                                                                                                                                                 |
| Gaps / risks  | Visible restyle (design sign-off); A1–A3; A14 (long press on tablets)                                                                                                                                                           |
| Performance   | Today FullCalendar is in every page's startup load (§5.1). After B0 and F2 it loads only with calendars                                                                                                                         |
| A11y / mobile | Events focusable; keyboard day path through the panel's day stepper (verify, W5); focus trap (W5)                                                                                                                               |
| Compatibility | APIs unchanged; React 19 ✓ **[E]**; dark mode via kit tokens (A4)                                                                                                                                                               |

**Verdict: migrate (F2).**

### 2.2 Meetings Month (`MeetingsList.tsx`, 3,244 lines; the calendar branch of the `layout` switch, fed by `byDay`)

| Dimension     | Assessment                                                                                                                                                                                                                                                                               |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Native        | Meetings as events; `dayMaxEvents` per breakpoint + "+N more"; drag between days (`editable`, `eventDrop`, `revert`) **[E]**; drop highlight                                                                                                                                             |
| Custom        | `dayCellTopContent`: a day button (date + AM/PM `HalfPill`s) that opens the day dialog. Day washes (today / timesheet pending / filled) as one background event per day with the configured colour (A6). `eventContent` = today's chip look                                              |
| Preserved     | AM/PM rule (`splitHalves`); lifecycle and timesheet colours; stats (Meetings, Upcoming, Clear days, Part-free days); legend; create on a half; phone agenda; `focusDate`; **drag rules exactly as §0.3** for all three rendering consumers; Calendar/Table switch; `DataTable`           |
| Redesigned    | Month bar → `PeriodNavigator` + Today. "+N more" uses `moreLinkClick` → **our** day dialog (A8). Drag becomes FullCalendar's: per-event `editable` with today's chip rule; a drop calls `info.revert()` and then `rescheduleTo` (A7), so the grid still moves only when the data changes |
| Gaps / risks  | A6, A7, A8. A14: FullCalendar starts a touch drag after a long press; today's tablet behaviour is recorded in W0. Phone chip caps become numeric `dayMaxEvents` (count may differ: design check)                                                                                         |
| Performance   | Lazy-import `FullCalendarBase` inside `MeetingsList`, so helper importers never pull the calendar chunk                                                                                                                                                                                  |
| A11y / mobile | Today: 42 day `<button>`s. After: one day button per cell (same) + focusable chips (improvement). Phone: narrow mode + agenda                                                                                                                                                            |
| Compatibility | `onReschedule(m, { startDate, endDate })` and the parents' `handleReschedule` → `updateMeeting` payload unchanged                                                                                                                                                                        |

**Verdict: migrate Month (M1); keep Table.** Week/Day is optional (PD2).

### 2.3 Attendance (`AttendanceCalendarPanel` + `MonthGrid` 357 lines + `DayCell` 239)

| Dimension     | Assessment                                                                                                                                                                                                                                                                  |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Native        | Month layout, fixed six weeks, `firstDay`, today flag, adjacent-month days, navigation **[E]**                                                                                                                                                                              |
| Custom        | Everything inside the cell: a full-cell `<button>` in `dayCellTopContent` wrapping today's `DayCell` paint (status tone, modifier dots, today halo, structural tones, legend dimming, `DayTooltip`) (A9)                                                                    |
| Preserved     | Server-resolved days (`useAttendanceCalendar`: React Query, sockets, prefetch), `DayDetailPanel` + corrections, legend filters, summary tiles, loading overlay, error/retry, configurable colours and labels, **keyboard parity** (§0.3: arrows, Home/End, PageUp/PageDown) |
| Redesigned    | Header → `PeriodNavigator` + Today (year arrows → click-to-jump, PD13). Keyboard: FullCalendar documents no day-cell keys, so custom focus movement is expected, built in A1 under the §7.2 rule                                                                            |
| Gaps / risks  | `role="grid"` today vs `table`/`cell` (A11); full-cell layout (A9); Bootstrap Reboot on our button (the inline `borderRadius` workaround on `MonthGrid`'s day button)                                                                                                       |
| Performance   | Today the attendance calendar chunk is **6.7 KB gzip** **[M]**, lazy; FullCalendar is already in the startup load. After B0 this route fetches the calendar chunk when the calendar renders (§5.3)                                                                          |
| Compatibility | API untouched; `DayCell` already dark-aware                                                                                                                                                                                                                                 |

**Verdict: migrate only if gate G passes (§7.2).** Otherwise keep `MonthGrid`.

### 2.4 Apply Leave (`LeaveCalendar.tsx` 499 lines, inside `ApplyLeave.tsx` 1,225)

| Dimension     | Assessment                                                                                                                                                                                                                                                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Native        | Month layout, `firstDay`, today flag, navigation **[E]**. FullCalendar selection is drag-based **[E]**, so it stays **off**                                                                                                                                                                                                   |
| Custom        | A full-cell `<button>` per day carrying today's `st` paint unchanged (tones, charged band, sandwich, blocked, range caps, hover preview, today fill); our tooltip, legend, holiday chips                                                                                                                                      |
| Preserved     | **All rules stay in `ApplyLeave` / `useApplyLeave`:**<br>• `pick`: first tap = one day, same day = deselect, other = range;<br>• fiscal-year floor, joining date, blocked, worked-today, PM-only today;<br>• backdating penalty;<br>• view mode → edit;<br>• sandwich preview;<br>• admin colours, `small` mode, `React.memo` |
| Redesigned    | Navigation ‹ › → `PeriodNavigator`. Keyboard parity (§0.3) under the §7.2 rule (A10)                                                                                                                                                                                                                                          |
| Gaps / risks  | Highest business risk; hover preview re-renders cells (A12); modal width with 40 px cells (A9); A11                                                                                                                                                                                                                           |
| Performance   | Today `ApplyLeave` (incl. `LeaveCalendar`) is a 22.1 KB gzip chunk **[M]**. Lazy-load `LeaveCalendar` so My Leaves, admin attendance and approvals don't fetch the calendar chunk until the modal opens                                                                                                                       |
| Compatibility | No API change                                                                                                                                                                                                                                                                                                                 |

**Verdict: migrate last, only if gate G passes (§7.2).** Otherwise keep `LeaveCalendar`.

---

## 3. Shared architecture

| Unit                                              | Holds                                                                                                                                                                                                                                                                                                                                                                                                                             | Never holds                                                                                   |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| **`FullCalendarBase`** (one file, about 80 lines) | v7 `FullCalendar` + Forma plugin + `skeleton.css` + `theme.css`; base plugin `dayGrid` (consumers pass `multiMonth` / `interaction` / `timeGrid`); `locale` en-gb; `firstDay={APP_WEEK_START}`; `headerToolbar={false}`; `height="auto"`; root `<div data-slot="full-calendar">` (palette scope). Forwards `ref`; every other prop passes through and wins                                                                        | views, events, render hooks, handlers, toolbar, data, permissions, keyboard, feature branches |
| **Token palette**                                 | A block in the **existing** `ds/styles/components.css` ("Kit COMPONENT rules … scoped to kit [data-slot] elements"): `[data-slot="full-calendar"] { --fc-forma-…: var(--…) }` mapped to raw kit tokens, so light and dark follow the kit                                                                                                                                                                                          | feature colours (admin-configured colours stay data)                                          |
| **Toolbar**                                       | Existing `PeriodTabs` + `PeriodNavigator` + common `Button` (Today)                                                                                                                                                                                                                                                                                                                                                               | —                                                                                             |
| **Keyboard**                                      | **Nothing up front.** F1 records FullCalendar's real behaviour (A10). Both day grids have arrows, Home/End and PageUp/PageDown today and FullCalendar documents none for cells, so A1 and L1 will most likely need focus movement of their own, under the §7.2 rule. If both pass gate G, one small `src/hooks/useCalendarDayKeyboard.ts` is created in A1 and reused in L1; if only one needs it, the code stays in that feature | visible-range or week-row maths, a parallel grid model, FullCalendar navigation logic         |
| **Workspace structure** (W2)                      | `CustomCalendar.tsx` (state, data loading until W4, toolbar, the FullCalendar grid and its render hooks, dialogs); `WorkspaceDayPanel.tsx`; `WorkspaceSummaryCards.tsx`; `workspace-events.ts` (pure). Reason: AGENTS.md 600-line rule, along the seams the audit named (§8)                                                                                                                                                      | new hooks, services, contexts, factories                                                      |

**Not created:**

- a calendar framework, a config registry or factory;
- one component with feature flags;
- a meetings month component (`MeetingsList` lazy-imports `FullCalendarBase`);
- a new CSS file;
- registry toolbar, icons or demo;
- a shared "day cell" component;
- the headless library;
- any Workspace file beyond the four in W2 and the one data hook in W4.

**Files**

```
NEW    scripts/measure-route-chunks.mjs                                    W0  route/startup measurement (Node built-ins only)
NEW    src/lib/constants/calendar/workspace-event-type.ts                  W2  WorkspaceEventType enum + category meta (AGENTS.md: enums, constants)
NEW    src/app/pages/employee/calendar/workspace/workspace-events.ts (+ .test.ts)
                                                                           W2  pure: API rows → events; event accessors
NEW    src/app/pages/employee/calendar/workspace/WorkspaceDayPanel.tsx     W2  right panel
NEW    src/app/pages/employee/calendar/workspace/WorkspaceSummaryCards.tsx W2  summary cards
NEW    src/components/common/calendar/FullCalendarBase.tsx (+ .stories.tsx) F2  shared wrapper (app-level shared → components/common, like button/)
NEW    src/hooks/useWorkspaceCalendarData.ts (+ test)                      W4  React Query, parallel requests
COND   src/hooks/useCalendarDayKeyboard.ts                                 A1  only if both A1 and L1 need it (above)
EDIT   CustomCalendar.tsx (+ .premium.css: .fc section removed) · MeetingsList.tsx · AttendanceCalendarPanel.tsx · DayCell.tsx (context type)
       LeaveCalendar.tsx · ApplyLeave.tsx (lazy) · ds/styles/components.css (palette) · vite.config.ts · package.json · pnpm-lock.yaml
       PrivateRoutes.tsx · e2e/visual/screens.ts · ds/consistency.test.ts (one comment line, L1 only)
DELETE MonthGrid.tsx + tw/index.ts export (X1, only if A1 shipped) · _metronic …/_full-calendar.scss + "fullcalendar" imports (F2)
```

The workspace files are co-located with the page, as `meetingHalves.ts` sits beside `MeetingsList` and `appearance.ts` beside the attendance
calendar. `src/lib/utils` is a single file (`utils.ts`), not a folder, so there is no feature folder there to use. Hooks keep the folder's
camelCase naming (`useAttendanceCalendar.ts`).

---

## 4. Decisions

| Implementation                                            | Decision                                                          | Why                                                                                  |
| --------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Workspace                                                 | **Refactor + upgrade** (W1–W6, F2)                                | Bugs, dead code, data waste, no dark mode, 1,903 lines; v7 engine                    |
| `CustomCalendar.tsx` structure                            | **Split into four files** (W2)                                    | AGENTS.md 600-line rule; clear seams (panel, cards, pure builder); a smaller F2 diff |
| Meetings Month                                            | **Replace** the grid with FullCalendar inside `MeetingsList` (M1) | One engine; native drag, overflow, highlight                                         |
| Meetings Table                                            | **Keep**                                                          | Kit `DataTable`                                                                      |
| Meetings Week/Day                                         | **Add only if PD2** (M2)                                          | New capability                                                                       |
| `MonthGrid`                                               | **Replace if gate G passes** (A1), delete in X1; else **Keep**    | Parity first                                                                         |
| Attendance paint and logic                                | **Keep**                                                          | Feature-owned                                                                        |
| `LeaveCalendar` grid                                      | **Replace if gate G passes** (L1); else **Keep**                  | Engine only; rules untouched                                                         |
| `ApplyLeave` / `useApplyLeave`                            | **Keep** (one lazy import)                                        | Business rules                                                                       |
| `calendarDayTones`, `PeriodTabs`, `PeriodNavigator`       | **Keep**                                                          | Shared already                                                                       |
| Storybook _Screens/Apply Leave_ (kit `RangeCalendar`)     | **Keep, untouched**                                               | Date-entry engine demo; no longer L1's target                                        |
| Metronic FullCalendar SCSS, `.fc` part of the premium CSS | **Delete** in F2                                                  | Dead on v7 (A5 confirms)                                                             |
| Calendar chunk grouping in `vite.config.ts`               | **Fix** in B0, after the cause is shown                           | FullCalendar preloaded on every page [M]                                             |
| Registry `event-calendar*` files                          | **Not used**                                                      | Bootstrap collisions, arbitrary values                                               |
| Date pickers and date entry                               | **Out of scope**                                                  | Completed                                                                            |

---

## 5. Bundle and performance (measured)

**Build:** `ANALYZE=1 pnpm run build:bundle`, then `pnpm measure:routes` (`scripts/measure-route-chunks.mjs`, committed in W0). Sizes are
gzip level 9 per file. A route's "beyond entry" number is its chunk's **static** import closure minus what the entry already loads.
Every size criterion below is checked with that script. Measured 10 Dec: **W0** on `7a1e056a` + the W0 files (the uncommitted MFA work,
since committed as `5d3891df`, touched no calendar code) and **after W1** on `aa976831`. They replace the 2 Dec numbers, which came
from a script outside the repo with a different route definition.

### 5.1 Startup **[M]**

| Finding                                    | W0                                                                                                                                                              | After W1                                                                                                                                                                                       |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vendor-calendar` chunk                    | **77.7 KB** gzip                                                                                                                                                | **70.5 KB** gzip                                                                                                                                                                               |
| Preloaded at startup?                      | **Yes.** Modulepreloaded and in the entry's static closure; 344 chunks import it statically                                                                     | **Yes** (343 importers). Unchanged until B0                                                                                                                                                    |
| Why                                        | The `react` package (and `react-dom`'s entry) are grouped **into** `vendor-calendar`, so everything that uses React imports it. Likely mechanism: §0.3 Chunking | Same                                                                                                                                                                                           |
| Module-gzip shares after W1 (not additive) | —                                                                                                                                                               | `@fullcalendar/core` 62.8, interaction 9.6, daygrid 9.5, multimonth 2.9, react 1.0; `preact` 8.1; `react` 4.3; `react-dom` 2.0. `timegrid` and the bootstrap plugin are no longer in the build |
| Consequence                                | Every page pays for FullCalendar v6 + Preact                                                                                                                    | Same, minus `timegrid`                                                                                                                                                                         |
| Wider issue (out of scope, flagged)        | `index.html` preloads **299** JS files; entry closure 300 files, 2.9 MB gzip                                                                                    | 298 preloads; 299 files, 2.9 MB                                                                                                                                                                |

### 5.2 Route baseline (route-only static JS beyond the entry) **[M]**

| Route chunk                 | Own KB (W0 → W1) | Beyond entry KB (W0 → W1)                                     | Calendar features reached statically beyond the entry                                                                 |
| --------------------------- | ---------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `Calendar` (workspace page) | 7.9 → **20.1**   | 75.5 → **73.7**                                               | W0: `CustomCalendar` (own chunk, 14.0) and `ApplyLeave`; W1: `CustomCalendar` is inside this chunk, plus `ApplyLeave` |
| `MeetingsMain`              | 29.3             | 80.6                                                          | none (`MeetingsList` is already in the entry, §0.3)                                                                   |
| `EntityDetailPage`          | 58.2             | 138.2                                                         | none (same)                                                                                                           |
| `ContactMainToggle`         | 4.7              | 57.8                                                          | none (same)                                                                                                           |
| `ShowEmployeeDetailsToggle` | 15.3 → 15.2      | 53.7                                                          | none (same)                                                                                                           |
| `PersonalAttendanceView`    | 4.4              | 78.6 (+ `AttendanceCalendarNext` 6.7 own / 19.4 beyond, lazy) | `ApplyLeave`                                                                                                          |
| `EmployeesAttendanceView`   | 31.1             | 150.1                                                         | `ApplyLeave`                                                                                                          |
| `Approvals`                 | 10.1 → 10.2      | 48.3                                                          | `ApplyLeave`                                                                                                          |
| `ApplyLeave`                | 22.3             | 23.0                                                          | —                                                                                                                     |
| `MeetingsList`              | 14.4             | 0 (entirely in the entry)                                     | —                                                                                                                     |

The `Calendar` row is the only one W1 changes: removing the unused lazy route import let the bundler fold `CustomCalendar` into the
`Calendar` chunk (one request fewer), and the dead code shrank the pair by 1.8 KB.

### 5.3 Recommended budget (a rule now; numbers after B0 and F1; PD12)

1. **Startup:** zero FullCalendar or `temporal-polyfill` code in the entry's static closure or `index.html` preloads. _Evidence:_ today it is
   70.5 KB on every page after W1 (§5.1). B0 achieves this on v6; F2 must keep it.
2. **Calendar chunk:** the v7 chunk (FullCalendar + `temporal-polyfill`, no React) ≤ **B0's measured v6 calendar chunk + 20 KB gzip**.
   _Evidence:_ the polyfill alone is 19.5 KB **[E]**. Nothing else should grow, because v7 drops Preact (8.1); W1 already removed `timegrid`.
   If F1 exceeds this, trim imports before F2.
3. **Routes:** each route's own JS (excluding the calendar chunk) grows ≤ 5 % over the W0 re-measurement of §5.2. The calendar chunk is
   fetched only where a calendar renders: statically on the Calendar page; lazily for the Meetings month, the attendance calendar and the
   Apply Leave grid.

Other measurable items:

| #   | Item                                           | Today                                                                             | Target                                                | Measure              |
| --- | ---------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------- | -------------------- |
| P3  | Workspace requests per mount / per year change | 20 / 20 after W1 (was 21) **[V]**, counted in code; network check pending a login | 20 / ≤ 2                                              | Network (W1, W4)     |
| P4  | Workspace render work                          | New `events` array each render; per-cell O(E) filter **[V]**                      | Memoised events + per-day `Map`                       | React Profiler vs W0 |
| P5  | Gate G render performance                      | —                                                                                 | ≤ today + 10 % (month change, day click, leave hover) | React Profiler       |
| P6  | v6 `.fc` rules in global CSS                   | 56 rules, 5.3 KB **[M]**                                                          | 0                                                     | `grep` built CSS     |

---

## 6. Storybook, docs, inventory (calendar entries only)

**Storybook** (stories beside components; stories use the kit `Avatar` and common `Button`):

- **F2:** `Components/Full Calendar` (`FullCalendarBase.stories.tsx`).
  - Fixtures for month, dayGrid week, year and a `dayCellTopContent` demo, in light and dark.
  - Play tests: Tab reaches events; Enter fires `eventClick`; `PeriodNavigator` prev/next changes the title.
  - a11y addon: 0 violations.
- **M1 / A1 / L1:** stories for the migrated meetings month, attendance grid and `LeaveCalendar`, all fixture-driven, with play tests for their
  gate items.
- **Must stay green on every chunk:** the frozen picker stories (`Components/Calendar`, `Forms/Date & Time/*`), `Patterns/Period Navigator`,
  `Screens/Apply Leave`.

**Done in Revision 4 (documents only):**

- `FUTURE_ENHANCEMENTS.md`: the calendar-interface clauses of "One calendar for the whole app" and "Every live calendar onto the one v2
  calendar engine" are marked superseded, with a pointer here. The date-entry statements in both entries are unchanged.
- Audit: a supersession note at the top (pointing to §1) and the `ProjectMeetings` correction.

**`docs/PROJECT-INVENTORY.md`** (D1, needs approval). Edit only the `**FullCalendar:**` and `**Custom:**` entries of the Calendar / Date
Picker row; add no counts from this work:

1. FullCalendar entry: "Shared `FullCalendarBase` — latest, use for calendar interfaces (v7)", plus its consumers as they ship.
2. Add the Meetings month grid (`MeetingsList`), which is missing today.
3. "Custom" entry: `MonthGrid` and `LeaveCalendar` status updated as A1 and L1 land.
4. **Untouched:** the "React Aria (kit Calendar, DatePicker, DateField)" and "Kit fields" entries, and the row's area name, count and date.

**Other docs (D1):**

- `COMPONENT_USAGE.md`: a new "Calendars" section for `FullCalendarBase` only.
- `FUTURE_ENHANCEMENTS.md`: status lines as chunks ship; picker statements unchanged.

---

## 7. Gates

### 7.1 F1 proof matrix (all on a throw-away branch)

Each assumption must end as **Proven** (with evidence) or **Failed** (with the consequence applied). Device and width lists are the
minimum.

| ID    | Capability                                                                                   | Docs **[E]**                                       | Proof in F1                                                                                                                                                                                                                                                                                                                                                                                                                        | Pass                                                                                                                                                                                                         | If it fails                                                                                                               |
| ----- | -------------------------------------------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| A1–A3 | Locale path, v6-option parity, `getApi()` + `PeriodNavigator`                                | Renames listed; rest not mentioned                 | Port the workspace grid; option checklist                                                                                                                                                                                                                                                                                                                                                                                          | Every option behaves as in v6                                                                                                                                                                                | Find the v7 equivalent or adjust before F2                                                                                |
| A4    | Forma theme on kit tokens, light and dark                                                    | Palette variables exist                            | Storybook + app screenshots; no palette import, ours only                                                                                                                                                                                                                                                                                                                                                                          | No foreign colours; contrast passes; dark follows `.dark`                                                                                                                                                    | Extend the palette; else revisit the theme choice                                                                         |
| A5    | **App-shell compatibility**                                                                  | —                                                  | Render inside the real Calendar page (dev server); compare computed styles with Storybook; sidebar collapse, tab switch, theme toggle, phone width                                                                                                                                                                                                                                                                                 | No Bootstrap/Metronic rule wins on a FullCalendar element; identical to Storybook                                                                                                                            | **Blocks F2**                                                                                                             |
| A6    | **Meetings washes** as background events under the pills                                     | Background events exist                            | Month prototype: washes + pills + chips + "+N more"                                                                                                                                                                                                                                                                                                                                                                                | Matches today's wash; pills and chips above it; light and dark                                                                                                                                               | Wash via `dayCellClass` with a CSS variable set in `dayCellDidMount`; if neither works, M1 keeps its grid                 |
| A7    | **Drag keeps time and duration** in `dayGridMonth`                                           | `eventDrop` / `revert` exist                       | Drop 5 fixtures (morning, afternoon, multi-hour, overnight, near a DST change); `eventDrop` → `info.revert()` → `rescheduleTo(meeting, dropDay)`                                                                                                                                                                                                                                                                                   | Payload equals today's `rescheduleTo` output; drop day read as the local calendar day                                                                                                                        | Read the drop day another documented way; still FullCalendar drag                                                         |
| A8    | Per-event `editable` = today's chip rule; `moreLinkClick` → our dialog; phones not draggable | Options exist                                      | Prototype with `Meetings`, `ProjectMeetings` (with and without Write) and `ShowEmployeeDetailsToggle` fixtures                                                                                                                                                                                                                                                                                                                     | Drag exactly where it is possible today (§0.3); nowhere else                                                                                                                                                 | **Blocks M1**                                                                                                             |
| A9    | **Full-cell button** via `dayCellClass` (`relative`) + `dayCellTopContent`                   | Only top content documented                        | Attendance month + leave month prototypes, 360–1440 px, in a modal                                                                                                                                                                                                                                                                                                                                                                 | Whole cell clickable, hoverable, focusable; **no `.fc-*` overrides, no DOM mutation**                                                                                                                        | **Blocks A1 and L1** (keep the existing grids)                                                                            |
| A10   | Real keyboard behaviour of day cells                                                         | Not documented                                     | Keyboard walk + DOM audit (tabindex, roles); then a prototype of focus movement under the §7.2 rule                                                                                                                                                                                                                                                                                                                                | Recorded result; the prototype reaches today's keys (§0.3) without breaking a §7.2 no-go rule                                                                                                                | Keep the existing grids (A1, L1)                                                                                          |
| A11   | Screen-reader experience                                                                     | `table` / `cell` stated                            | NVDA + Chrome, VoiceOver + Safari (macOS and iOS) on the prototypes vs today                                                                                                                                                                                                                                                                                                                                                       | Date, state, reason and selection all announced; no lost focus                                                                                                                                               | **Blocks A1 / L1** (PD11)                                                                                                 |
| A12   | Bundle + render                                                                              | Sizes partly known                                 | The W0 script and the §5 build; Profiler                                                                                                                                                                                                                                                                                                                                                                                           | §5.3 rules; P5                                                                                                                                                                                               | Trim imports; if still over, stop and report                                                                              |
| A13   | Toolchain                                                                                    | React 19 stated                                    | `pnpm build`, `pnpm build-storybook`, `pnpm test`, `pnpm type-check`                                                                                                                                                                                                                                                                                                                                                               | All green                                                                                                                                                                                                    | **Blocks F2**                                                                                                             |
| A14   | **Tablet touch**                                                                             | v6 documents long-press drag; v7 names unconfirmed | Real iPad (Safari) and Android tablet (Chrome), 768 and 1024 px, portrait and landscape; emulation alone does not count for drag. **Meetings:** long-press a chip and drop it on another day; swipe-scroll across chips and days; tap a chip; tap a day; long-press a day; cancelled and not-manageable chips. **Workspace:** long press (1000 ms), tap event, tap day. **Attendance / Leave prototypes:** tap, long press, scroll | Same as the W0 tablet record: no drag starts while scrolling, a long press does not also open a dialog or start a selection, no new touch action appears. Any difference is listed and needs approval (PD14) | Set the long-press and selection options per consumer; if a difference stays unapproved, the affected chunk does not ship |

**Approvals after F1 are separate:** F2 needs A1–A5, A12, A13 and A14 (Workspace). M1 needs A6–A8, A14 (Meetings) and F2 merged. A1 and L1
need A9–A11, A14 (their part) and gate G.

### 7.2 Gate G: Attendance (A1) and Apply Leave (L1)

All eight must pass. Results are recorded in the PR.

1. **Feature parity:** every "Preserved" item of §2.3 / §2.4. For Apply Leave, also the 15-point list in §8 L1.
2. **Keyboard only:** do the whole task without a mouse (Attendance: change month, move between days, open and close a day; Apply Leave:
   single day, range both directions, deselect, change month, submit). Today's keys (§0.3) work; focus is always visible; no traps; no more key
   presses than today.
3. **Screen reader:** NVDA + Chrome, VoiceOver + Safari macOS, VoiceOver iOS (Apply Leave). A side-by-side table vs today. Date, status or
   reason, and selection state are never lost.
4. **Responsive and touch:** 360, 390, 768, 1024 and 1440 px. Apply Leave in its modal and `small` mode at 360. No horizontal scroll; touch
   targets no smaller than today (leave 40 px); tap-to-explain works on touch; A14 passes.
5. **Performance:** §5.3 rule 3 and P5. No layout shift on month change.
6. **Automated a11y:** axe shows 0 new violations (Storybook a11y addon + `@axe-core/playwright`, already installed).
7. **Visual:** light and dark diffs approved by design.
8. **No-go rule.** Any one of these means **keep the existing component** and record why:
   - FullCalendar's DOM must be mutated (roles, tabindex, attributes) to restore behaviour or semantics;
   - its generated classes must be overridden, or `!important` fights are needed;
   - a second focus system fights FullCalendar's own;
   - FullCalendar's visible-range, week-row or navigation logic would be duplicated (see the keyboard rule below);
   - the package would need a patch or fork;
   - **any** accessibility regression vs today.

**Keyboard rule (clarifies the no-go list):**

- **Allowed**, when FullCalendar does not provide the behaviour: a keydown handler on **our own** day buttons that moves focus between them.
  - Each button carries its own ISO date, which we render.
  - Within the visible grid, focus moves by rendered button order (±1, ±7, row ends for Home/End).
  - At the edge of the visible range, and for PageUp/PageDown, the handler calls `getApi().prev()` / `.next()` (or `gotoDate`) and then
    focuses the target date's button.
  - Date maths is limited to working out the target date of one key press, with the existing dayjs helpers.
- **Not allowed:** computing the visible range or week rows ourselves; a parallel 42-cell model; re-implementing FullCalendar's title or
  navigation; changing roles or tabindex on FullCalendar's own elements.

---

## 8. Implementation chunks

### Mandatory Project Guidelines (Apply to Every Chunk)

Before starting any implementation, strictly read and follow the project's existing documentation and rules.

**Required References:**

- `AGENTS.md` — Project coding standards, development rules and conventions.
- `docs/Cleaning-docs/WISETECH_RECOMMENDED_FOLDER_STRUCTURE.md` — Required folder structure, file placement and naming conventions.
- `docs/Cleaning-docs/STORYBOOK_STRUCTURE.md` — Storybook folder organization, structure and documentation guidelines.
- `src/storybook/docs/Introduction.mdx` — Storybook guidelines and documentation.
- `src/storybook/docs/KitMap.mdx` — Design system and component reference.
- `docs/Cleaning-docs/COMPONENT_USAGE.md` — Component usage guidelines.
- `CALENDAR_ARCHITECTURE_AUDIT.md` — Calendar architecture findings and decisions.
- `FUTURE_ENHANCEMENTS.md` — Future enhancement reference.

**Mandatory Rules:**

1. Follow `AGENTS.md` and the documented folder structure strictly.
2. Inspect existing components, hooks, utilities and implementation patterns before creating anything new.
3. Place new files in their appropriate existing folders. Do not introduce unnecessary folders or architectural patterns.
4. Keep implementations simple, optimized, reusable and maintainable. Avoid unnecessary abstractions, duplicate components, dependencies and logic.
5. Reuse existing WiseTech design-system components, Base UI patterns, Tailwind utilities and design tokens wherever applicable.
6. Follow existing naming conventions, import patterns, coding standards and Storybook organization.
7. Do not modify unrelated modules, files or functionality.
8. Do not modify completed or explicitly out-of-scope work, especially DatePicker and date-entry components.
9. Do not introduce additional requirements, refactoring tasks or development phases beyond this approved implementation plan.
10. If any requirement conflicts with existing project guidelines, stop and report the conflict before making changes.
11. Verify that every change follows the applicable project documentation before marking a chunk complete.

**Priority:**

This implementation plan defines WHAT needs to be done. `AGENTS.md` and the relevant project documentation define HOW it must be implemented. Both must be followed throughout every chunk.

**Standard gate for every chunk:** `pnpm type-check` · `pnpm lint` · `pnpm test` · `pnpm test-storybook` · `pnpm visual:check` (same-day
baseline and check). "Integration" means Storybook play tests in a real browser (vitest storybook project), because FullCalendar is not
exercised in jsdom. A **new** file must pass every lint rule; baselines are never grown.

**Rollback:** one PR per chunk, revertible alone. Replaced code is deleted only in X1, one release after its replacement ships.

**W0 — Baselines and measurement.**

- **Files:** `e2e/visual/screens.ts`; new `scripts/measure-route-chunks.mjs`; `package.json` (one `measure:routes` script entry, no
  dependency).
- **Visual screens**, light and dark: Workspace (`/employees/calendar/calendar`), Meetings tab, All Meetings, project detail → Meetings,
  employee details → Meetings, Attendance overview (`/employee/attendance-and-leaves`), My Leaves with an Apply Leave dialog state.
- **Script:** reads `dist/index.html` and `dist/assets/*.js` and follows static `import … from "./x.js"` edges. It reports the entry closure,
  the preload list, each route chunk's own closure, and whether FullCalendar or `temporal-polyfill` code is reachable from the entry. Node
  built-ins only, plus a `--self-test` on a small fixture graph (the `scripts/hooks/guard.mjs --self-test` pattern).
- **Tablet record** (in the PR, the reference for A14): today's behaviour on a real iPad and Android tablet at 768 and 1024 px. Meetings: does
  drag work by touch; what scroll, tap and long press do on chips and days. Workspace: long press and tap.
- **Preserve:** everything (no app code).
- **Packages:** none.
- **Accept:** snapshots pass on a same-day re-run; the script reproduces §5.1 and §5.2 (re-measured numbers replace them); the self-test
  passes; the tablet record is in the PR.
- **Risk:** live data drifts, handled by the same-day rule.
- **Status (2026-12-10):** committed as `e70a8130` (script + self-test, 7 screens, `measure:routes`). §5 re-measured. Visual baselines
  **pending**: they need `pnpm visual:login` (headed, by a person) before `pnpm visual:baseline`. Tablet record **incomplete**: no real
  iPad or Android tablet was available, and emulation is not substituted; A14 stays open and blocks the chunks that need it.

**W1 — Workspace dead code (v6), kept clear of F1.** Re-verified 2026-12-10.

- **Files:** `CustomCalendar.tsx`, `PrivateRoutes.tsx`.
- **Done (2026-12-03):** the unreachable Create New Event modal with its Formik form, Yup schema, handlers, state and imports. Flatpickr and its
  wrapper are gone with the date-picker migration.
- **Scope (remaining), in `CustomCalendar.tsx`:**
  - the `timeGridPlugin` and `bootstrapPlugin` imports and their entries in `plugins` (the packages stay installed until F2);
  - the `fetchAllColors()` call, its slot in the `Promise.all` result and the `weekendColor` block it feeds (computed, never read);
  - write-only state: the six colour states (`colorInternalBday` … `colorSunday`) and their setter calls; the four
    `filterInternal/External…` states; `branchWorkingAndOffDays` and its setter call; `selectRef`;
  - the uncalled `qaNewMeeting`, `qaNewHoliday` and `qaLeave`;
  - the `eventsOnDate` work inside `handleDayCellClassNames` (the today class stays);
  - the commented-out `handleEventClick` and the `archiveEvent` / `deleteConfirmation` imports only it used;
  - the **unreachable Add New Holiday modal**: `showNewHolidayForm`, `handleCloseNewHolidayForm`, its `FormDialog` with the `Holiday` form,
    and imports used only by it. _Correction of Revision 3:_ the chooser's "Create a Holiday" opens the **Create New Holiday** dialog
    (`PublicHoliday`), which stays. Nothing sets `showNewHolidayForm` to true. The `Holiday` component itself is untouched (`RenameHoliday`
    also uses it).
- **Scope, in `PrivateRoutes.tsx`:** the unused `CustomCalendar` lazy import (the route renders `calendar/Calendar.tsx`).
- **Status (2026-12-10):** committed as `aa976831` (2 files, −87/+5). `Promise.all` is 16 names ↔ 16 calls, checked pair by pair. Requests
  per mount: 3 sequential + 16 parallel + 1 conditional = 20 (was 21). `vendor-calendar` 77.7 → 70.5 KB; `CustomCalendar` is now inside the
  `Calendar` chunk (§5.2). `PersonalLeaves.tsx` and `my-leaves/Holidays.tsx` are kept for a separate cleanup PR. Visual check pending.
- **Non-interference with F1:**
  - no change to `package.json`, the lockfile, `vite.config.ts`, or any CSS or SCSS;
  - the only FullCalendar prop touched is `plugins`, which loses two plugins that do nothing;
  - the rendered calendar must be pixel-identical to W0, so W0 stays F1's reference.
- **Not in W1 (decided 2026-12-10):** deleting `my-leaves/PersonalLeaves.tsx` and `my-leaves/Holidays.tsx` goes to a separate cleanup PR,
  outside this plan's chunks. Evidence for that PR (2026-12-10) **[V]**: `PersonalLeaves.tsx` has **0 importers** in `src`, `e2e` and
  `.storybook` (the only name matches are the Redux actions `savePersonalLeaves` / `clearPersonalLeaves`); `my-leaves/Holidays.tsx` is
  imported **only** by `PersonalLeaves.tsx`. Re-run the greps and `pnpm build` in that PR.
- **Preserve:** chooser options (Create a Holiday, Leave, Meeting), meeting chip → Meetings tab, birthday card, filters, Year view, mobile
  sheet.
- **Accept:** no visual diff; 20 requests per mount (−1); lint warnings do not grow.
- **Tests:** visual + manual checklist.
- **Risk:** low. The `Promise.all` destructuring must stay aligned after removing a slot (type-check and the manual checklist cover it).

**B0 — Calendar chunk grouping (v6). Investigate, then change.**

- **Files:** `vite.config.ts` only.
- **Step 1, investigate (no config change):**
  - build and run the W0 script;
  - record which chunk holds `react`, `react-dom`, `preact` and each `@fullcalendar/*` module, and why;
  - test the §0.3 hypothesis (dependency inclusion through `vendor-calendar`). The same mechanism may affect other groups whose packages
    depend on React (`vendor-ui`, `vendor-table`, `vendor-echarts`).
- **Step 2, change:** try the candidates in order and measure each with the script. Keep the smallest one that passes:
  1. remove the `vendor-calendar` entry (FullCalendar then lands in the lazy calendar route chunks). Check that React does not move into
     another lazy group;
  2. move the vendor groups to rolldown's `codeSplitting.groups` with a `priority` so `vendor-react` wins;
  3. `includeDependenciesRecursively: false` for the calendar group, only together with the companion options its documentation requires.
- **Preserve:** all behaviour.
- **Accept:**
  - the PR states the cause with build evidence;
  - FullCalendar is absent from the entry's static closure and from `index.html` preloads;
  - startup JS drops by the calendar share (measured);
  - no other vendor chunk moves unexpectedly (before/after chunk lists in the PR);
  - app smoke (login, dashboard, Calendar, Attendance) and `visual:check` pass.
- **Risk:** the chunk graph changes for other vendors; mitigated by the chunk-list comparison and revert.
- **Status (2026-12-10):** committed as `eee010e3` (candidate 1, one line). **Cause shown** (`dist/stats.json` + rolldown 1.2.19 types):
  `manualChunks` becomes one group with a `name()` function, and the group's default `includeDependenciesRecursively: true` let
  `vendor-calendar` capture `react/index.js`, `react-dom/index.js` and `preact` ahead of `vendor-react` (343 static importers). Measured:
  FullCalendar and Preact are now only in the lazy `Calendar` chunk (not in the entry closure, not preloaded); entry closure 299 → 298
  files, 2907.4 → 2839.6 KB; `vendor-charts` +3.4 KB (the React `index` modules, still startup); every other chunk within 0.1 KB.
  No-login smoke on `vite preview`: login page renders with no console errors, and the `Calendar` chunk evaluates. **Pending (login):**
  the logged-in app smoke and `visual:check`. **Flagged, not fixed (same mechanism, outside B0):** all 10 remaining vendor chunks are in
  the entry closure and preloaded (for example `vendor-pdf` 470 KB, `vendor-echarts` 365 KB), because shared modules (`react/jsx-runtime`
  in `vendor-mui`, `react-redux` in `vendor-charts`, `tslib` in `vendor-echarts`, `buffer` in `vendor-pdf`) are scattered across groups.

**W2 — Workspace split + event builder (behaviour-identical).** Runs in parallel with B0 and F1.

- **Why:** `CustomCalendar.tsx` is 1,903 lines (after W1) against the AGENTS.md limit of 600. The audit (§8) named the seams. Splitting before F2 keeps
  the engine swap inside the main component.
- **Files:**
  - new `src/lib/constants/calendar/workspace-event-type.ts`: `WorkspaceEventType` enum + per-type meta (label, colour token, legend group),
    from today's `CAT` / `LEGEND`;
  - new `calendar/workspace/workspace-events.ts` (+ `.test.ts`): pure. `buildWorkspaceEvents()` (one person-date builder instead of nine),
    `nextBirthdayOnCalendar`, and the event accessors used by more than one file (`evDateOf`, `evType`, `evMeta`, `evTimeOf`, `relLabel`).
    Typed `extendedProps`;
  - new `calendar/workspace/WorkspaceDayPanel.tsx`: the right panel (day timeline, "Select Event Type" chooser, Upcoming Events, Show on
    Calendar filters, mobile sheet chrome). It also exports the two presentational helpers the cards and toolbar share (`Ico`,
    `renderProfileOrIcon`); no fifth file;
  - new `calendar/workspace/WorkspaceSummaryCards.tsx`: today's schedule, upcoming meetings, holidays, overview stats (`todayEvents`,
    `upcomingMeetings`, `thisWeekCount`, `workingDaysLeft`);
  - `CustomCalendar.tsx` keeps state, data loading (until W4), toolbar, the FullCalendar grid with `renderDayCellContent` /
    `renderEventContent`, and the dialogs.
- **Lint ratchet:** the new files are on no baseline, so they must be clean. The panel's six kit `Button`s move to the shared
  `components/common/button` `Button` (same look through `buttonVariants`). Its MUI `Tooltip` moves to the kit `Tooltip`; that changes only
  the hover tooltip's look. No `--grow`. The cards had no baselined patterns in a 2026-12-10 scan. `CustomCalendar.tsx` stays on its
  baselines.
- **Sizes (rough count, 2026-12-10):** panel ≈ 350–400 lines, cards ≈ 200, builder ≈ 300, main ≈ 800 after W2. The ≈ 170 lines of fetching
  and config parsing leave in W4, bringing the main file to ≈ 600–650. **The 600-line target for `CustomCalendar.tsx` is checked at W4.** If
  it is still over, the next seam is the grid's event renderer (`renderEventContent`, ≈ 85 lines). That would be a fifth file and needs
  approval first.
- **Accept:** no visual diff vs W0 (hover tooltip excepted); every new file ≤ 600 lines; W2 tests green.
- **Tests:** unit tests pinning builder output: active/inactive/external, own-date dedupe, weekend rows filed as weekly offs, under-1-year
  anniversaries dropped, filter keys.
- **Risk:** medium-low (a large move). The builder and its tests land first in the PR, then the move.
- **Status (2026-12-10):** committed as `512332ad` (builder + 18 tests + `workspace-event-type.ts`; `CustomCalendar.tsx` 1,903 → 1,389)
  then `41398618` (panel 440 lines, cards 186; `CustomCalendar.tsx` → 859). Builder 403 lines. Behaviour-identical: a temporary test ran
  the old `getData` body against the new one on 3,000 seeded random fixtures (strict deep equality + key order; a planted change is
  caught), and a temporary jsdom smoke rendered the panel and cards (birthday-card tooltip button, glow CTA, day nav, legend, mobile
  sheet, past-date chooser, meeting rows); both removed before commit. Gate: type-check pass; lint = the 17 pre-existing
  unused-directive errors only, new files clean, `CustomCalendar.tsx` 4 → 3 warnings (MUI gone; its legacy-ui baseline entry is now
  stale, left for a regenerate); unit 203/203 files, 1,797/1,797; Storybook: must-stay-green stories only (agreed for W2), 44/47 —
  the 3 failures (`Calendar > Keyboard`, `Date Picker Field > Range With Confirm / Plain Title`) fail identically at `e70a8130`.
  Known look differences: the hover tooltip (kit, not MUI) and the birthday-card button's tint mix (common `tinted` mixes in oklch,
  kit in srgb). **Pending (login):** `visual:check`.

**F1 — v7 spike (throw-away, not merged).** Branches from the B0 merge (its bundle check compares with B0's numbers).

- **Scope:** run the §7.1 matrix.
- **Packages:** installed on the spike branch only.
- **Output:** a matrix with evidence per ID, the §5.3 numbers, and a go/no-go per downstream chunk.
- **Status (2026-12-10):** spike branch `spike/f1-fullcalendar-v7` at `68d0eb0f` (on B0; not pushed, not merged). Report
  `docs/F1_SPIKE_REPORT.md`, evidence `docs/f1-spike/results.json` + 11 screenshots (copied to this branch; the v7 code, stories and matrix script stay on the spike branch only, so this branch remains on v6). **Proven:** A1, A2 (renames:
  `dayCellClassNames` → `dayCellClass` returning one string; event `textColor`/`borderColor` ignored), A3, A6, A7 (5 drags incl. DST), A8
  (one deviation, below), A12, A13 (build, build-storybook, type-check, unit 202/1,779), A4 Storybook half. **Failed:** A9 (our day button
  sits under FullCalendar's `aria-hidden`: axe `aria-hidden-focus` ×42; covers 35–55 % of the cell; `navLinks` adds 42 tab stops) and A10
  (no keyboard support for day cells) → per §7.1 **Attendance (A1) and Apply Leave (L1) keep their existing grids.** **Incomplete:** A5 and
  the app half of A4 (login), A11 (a person with NVDA/VoiceOver; moot for A1/L1), A14 (real iPad + Android tablet). §5.3: rule 1 pass
  (entry 298 files, 2,839.2 KB); rule 2 pass (v7 calendar code 71.7 KB vs v6 66.8 KB, budget 86.8 KB; CSS 8.2 KB with the calendar only);
  rule 3 pass. **Go/no-go:** F2 no-go until A5, the A4 app half and A14 (Workspace) pass, then your approval; M1 no-go (also needs
  decisions on: the today marker — the theme's fixed 24 px circle clips with AM/PM pills; "+more" on an adjacent-month day also
  switches month; overnight meetings render across both days, `nextDayThreshold` to try); A1/L1 no-go (A9/A10). For F2:
  `measure-route-chunks.mjs` must also count `@full-ui/headless-calendar`.

**F2 — Foundation + Workspace on v7** (needs F1 approval and W2 merged).

- **Files:** `package.json`, `pnpm-lock.yaml`; `vite.config.ts` only if B0's fix names FullCalendar packages; new `FullCalendarBase.tsx` +
  story; `ds/styles/components.css` (palette block); `CustomCalendar.tsx` (v7 renames); `CustomCalendar.premium.css` (`.fc` section removed);
  Metronic SCSS imports + `_full-calendar.scss` deleted.
- **Packages:** `@fullcalendar/react` 6→7.1.5; add `temporal-polyfill`; remove `@fullcalendar/core`, `daygrid`, `timegrid`, `interaction`,
  `multimonth`, `bootstrap`.
- **Preserve:** all of §2.1.
- **Accept:**
  - §5.3 rules 1–2;
  - design-approved light diff, new dark snapshots;
  - P6 = 0;
  - W2 tests unchanged;
  - A14 (Workspace) re-checked on the real page;
  - manual checklist.
- **Tests:** unit (W2), Storybook play + a11y, visual.
- **Risk:** medium; v6 and v7 can't coexist, so the engine swap and restyle are one PR. **Rollback:** revert, packages included.

**W3 — Workspace correctness.**

- **Scope:** recurring dates in the visible range; holidays for each year in range; 31 Dec weekly off; working days left from the branch week;
  Today / Upcoming / Overview cards on a today-anchored set.
- **Tests:** updated W2 tests + cross-year and branch-week cases.
- **Risk:** intended behaviour change.

**W4 — Workspace data and render.**

- **Scope:** `useWorkspaceCalendarData`, the one data hook, following `useAttendanceCalendar` (React Query, parallel requests; rosters
  `staleTime` 5 min, configs 0; holidays and contacts keyed by year; invalidate on holiday create). It moves fetching and config parsing out of
  `CustomCalendar.tsx`. Memoised events and render hooks.
- **Accept:** P3, P4; `CustomCalendar.tsx` ≤ 600 lines (else the W2 fifth-file question).
- **Tests:** hook test; Profiler numbers.

**W5 — Workspace accessibility.**

- **Scope:** the existing `useFocusTrap` on the mobile sheet; focus returns on close; verify the keyboard day path.
- **Accept:** Playwright keyboard test at phone width; axe clean.

**W6 — PD-gated data fixes**, one PR each: PD5, PD3, PD4.

**M1 — Meetings Month on FullCalendarBase** (needs A6–A8, A14, and the approved `MeetingsList` split plan, PD15).

- **Files:** `MeetingsList.tsx` only.
- **Scope:**
  - lazy-import `FullCalendarBase` (required: `MeetingsList` is in the startup closure, §0.3); remove the hand grid and its HTML5 drag
    handlers;
  - month bar → `PeriodNavigator`;
  - events from `byDay`; washes per A6; `dayCellTopContent` day button + `HalfPill`s; chip `eventContent`;
  - `moreLinkClick` → day dialog;
  - **drag, exactly today's rules:**
    - grid level: `editable` only when `dragEnabled` (`onReschedule` given, not a phone). So `Meetings` routes allow it, `ProjectMeetings`
      only with Write, and `ShowEmployeeDetailsToggle` never;
    - per event: `editable = dragEnabled && !isCancelled(m) && viewerCanManage(m)`;
    - drop: `eventDrop` → `info.revert()` → `rescheduleTo(meeting, dropDay)`. That keeps its `viewerCanManage` check and denied dialog, the
      whole-day shift and the `{ startDate, endDate }` payload, and `onReschedule`'s signature stays as it is;
  - long-press and touch settings per A14.
- **Preserve:** §2.2 for all three rendering consumers.
- **Accept:**
  - same `updateMeeting` payload;
  - `ProjectMeetings` without Write and `ShowEmployeeDetailsToggle` can't drag; cancelled and not-manageable meetings can't drag;
  - stats, legend, dialog and phone agenda identical;
  - helper importers don't fetch the calendar chunk (W0 script);
  - A14 tablet record matched.
- **Tests:** the existing `meetingHalves`/`meetingToday` unit tests. A Storybook story (AM/PM, wash, overflow, read-only) with play tests for
  the drag payload, the Write / no-Write fixtures and the denied path. Visual on the 5 W0 routes.
- **Rollback:** revert.

**M2 — Meetings Week/Day** (only if PD2): `timeGridWeek`/`timeGridDay` in the layout switch; `eventDrop`/`eventResize` → `rescheduleTo` with
the same rules; tablet and up.

**A1 — Attendance on FullCalendarBase** (needs A9–A11, A14 + gate G).

- **Files:** `AttendanceCalendarPanel.tsx`, `DayCell.tsx` (context type off `MonthGrid`); conditional `useCalendarDayKeyboard.ts`.
- **Scope:** `MonthGrid` → `FullCalendarBase` (`dayGridMonth`); full-cell button wrapping `DayCell`; `PeriodNavigator` + Today;
  `datesSet` → existing `onMonthChange`; keyboard per the §7.2 rule.
- **Accept:** gate G; both files stay off every lint baseline.
- **Tests:** a Storybook story (every status, modifier and filter) with keyboard, tooltip and open-panel play tests; visual.
- **Rollback:** revert; `MonthGrid` remains until X1.

**L1 — Apply Leave on FullCalendarBase** (last; needs A9–A11, A14 + gate G, and the approved `ApplyLeave` split plan, PD15).

- **Files:** `LeaveCalendar.tsx`; `ApplyLeave.tsx` (lazy import only); `ds/consistency.test.ts` (the comment's "Apply Leave" mention only,
  because it would no longer be true; no logic change).
- **Scope:** grid → `FullCalendarBase`; `st` paint moved unchanged into the cell renderer; `pick`, tooltip, legend and chips unchanged; keyboard
  per the §7.2 rule, reusing A1's hook if one was created.
- **15-point parity list:**
  1. first tap = one day, submittable;
  2. same tap deselects;
  3. second tap extends either way;
  4. hover preview;
  5. joining-date / fiscal-year / blocked / worked-today days disabled with reasons;
  6. PM-only today hint;
  7. backdated hint;
  8. charged band and per-type end caps;
  9. sandwich ribbon and underline;
  10. team-off dashed, holiday and weekend tones (admin colours);
  11. today fill;
  12. view mode → edit;
  13. `small` mode;
  14. legend + holiday chips with long weekend;
  15. keyboard (arrows, Home/End, PageUp/PageDown) + per-day `aria-label`.
- **Accept:** gate G including this list.
- **Tests:** play tests for items 1–7, 12, 15; visual of the My Leaves dialog state; manual leave flow through submit, including
  admin-on-behalf from `EmployeesAttendanceView`.
- **Rollback:** revert.

**X1 — Cleanup** (one release after A1 / L1 ship): delete `MonthGrid.tsx` + export and the dead grid code. **Accept:** no importer.

**D1 — Docs** (§6, calendar entries only).

**Order:**

```
W0 → W1 ─┬→ B0 → F1 → (approvals per §7.1) ─┐
         └→ W2 ─────────────────────────────┴→ F2 → {W3, W4, W5, W6} ∥ M1 → (M2) → A1 → L1 → X1 → D1
```

W2 depends on W1 (same file) and must merge before F2. F1 is a throw-away branch, so W2 cannot conflict with it.

---

## 9. Risks and decisions

| Risk                                                             | Mitigation                                                                                                                                                                  |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B0 changes other vendor chunks, or React moves into a lazy group | Investigate first; before/after chunk lists; smoke + visual; revert                                                                                                         |
| Bootstrap or Metronic rules hit FullCalendar or our day buttons  | F1 A5 / A9; the packaged theme uses opaque classes                                                                                                                          |
| F2 restyle is visible                                            | Design approval; dark mode is the payoff                                                                                                                                    |
| Gate G fails for Attendance or Apply Leave                       | Keep the existing component; nothing partial merges                                                                                                                         |
| Apply Leave regression in a business-critical flow               | Last in order; 15-point list; revertible; old grid kept until X1                                                                                                            |
| Visual tests depend on live data                                 | Same-day rule                                                                                                                                                               |
| W2's new files fail the lint ratchet                             | Swap the panel's kit `Button`s and MUI `Tooltip` for the shared ones; never `--grow`                                                                                        |
| `CustomCalendar.tsx` still over 600 lines after W4               | Measured at W4; a fifth file only with approval                                                                                                                             |
| Tablets gain or lose a touch action                              | A14 against the W0 record; differences need PD14                                                                                                                            |
| No real tablet available for A14                                 | A14 stays open and blocks the affected chunk; emulation is not accepted for drag. **Current state (W0):** no devices, A14 incomplete                                        |
| M1 imports FullCalendar statically                               | `MeetingsList` is startup code (§0.3); a static import would preload the calendar chunk on every page. M1 accept: the W0 script shows no calendar code in the entry closure |

**Settled (2026-12-10):**

1. FullCalendar is the engine for all four calendar interfaces; the React Aria engine decisions are superseded for calendar interfaces only.
2. `ProjectMeetings` drags for users with Write; `ShowEmployeeDetailsToggle` is read-only; payload and denied behaviour unchanged.
3. The keyboard rule in §7.2.
4. The `CustomCalendar` split into four files; a fifth file is reviewed after W4 only if the main file is still over 600 lines.
5. Tablet testing in F1 (A14), on real devices only; without them A14 stays incomplete.
6. PD15: `MeetingsList` and `ApplyLeave` are temporary exceptions to the 600-line limit (see PD15).
7. W0 and W1 approved; B0, W2, F1 and later chunks wait for a review of the W0/W1 results.

**Product / design decisions:**

1. **PD1:** should users create and edit generic workspace events?
2. **PD2:** do meetings need Week/Day?
3. **PD3:** should the workspace calendar show past meetings?
4. **PD4:** should it show only the viewer's branch holidays?
5. **PD5:** should "Former employees" anniversaries be enabled?
6. **PD6:** today marker: ring (kit) or filled (Forma default)?
7. **PD7:** workspace Week/Day: all-day blocks or a time axis?
8. **PD8:** meetings chips and pills dark mode in M1 or later?
9. **PD11:** after F1, are the screen-reader results acceptable for Attendance and Apply Leave?
10. **PD12:** do you approve the §5.3 budget **rule** (numbers filled in by W0, B0 and F1)?
11. **PD13:** can `PeriodNavigator` click-to-jump replace the attendance year arrows?
12. **PD14:** any tablet touch difference A14 finds (accept, or adjust before the chunk ships).
13. **PD15 (settled 2026-12-10):** `MeetingsList.tsx` (3,244 lines) and `ApplyLeave.tsx` (1,225) are **temporary exceptions** to the 600-line
    limit. A responsibility-based split is planned (and approved) before M1 for `MeetingsList` and before L1 for `ApplyLeave`; no arbitrary
    splits.

(PD9 and PD10 are not used; the other numbers are kept so earlier references stay valid.)

**Flagged, outside this plan:** the app preloads 298 JS files (2.9 MB gzip entry closure, §5.1). It deserves its own investigation.

---

## Recommended first chunk

**W0 + W1**, once approved. Neither depends on the v7 upgrade.

- **W0:** visual baselines for all four calendars and both meetings consumers, the committed measurement script with the re-measured §5
  numbers, and the tablet record.
- **W1:** workspace dead-code removal. It leaves packages, build config, CSS and in-use FullCalendar behaviour alone, so it cannot affect F1.

Then **B0** (investigate, then fix) and **W2** in parallel, then **F1**.
