# Calendar Architecture Audit — existing implementations and FullCalendar adoption

**Date:** findings 2026-12-01; decisions current as of 2026-12-11 (§0) · **Scope:** `wisetech-frontend` (backend read only to confirm
endpoints) · **Status:** one of the two official calendar documents. This audit holds the architecture: what exists, the findings,
the decisions with their rationale, and the scope. `docs/CALENDAR_IMPLEMENTATION_PLAN.md` holds the execution: phases, requirements,
acceptance criteria and progress.

> **Update 2026-12-03:** the date/time picker standardization is complete. MUI X pickers (`WtDateField`, `WtDateTimeField`, `PlainDatePicker`, `DateInput`, the app `TimePickerField`, `TimeInput`), `MonthYearInput`, Flatpickr and native date/time/month inputs are removed, with `@mui/x-date-pickers`, `flatpickr` and `react-flatpickr`. Every date, range, time and month input uses the kit fields in `docs/Cleaning-docs/COMPONENT_USAGE.md`. Findings below about those implementations are historical.

> **Update 2026-12-11:** §0 is the current architecture record: scope, decisions with their rationale, the evidence behind them,
> and every recommendation below that they supersede. Superseded passages are also marked where they appear. Corrected below
> (2026-12-10): `ProjectMeetings` is not read-only, because users with Write can drag to reschedule. Line numbers in this audit are as
> of 2026-12-01.

Paths are relative to `src/` unless they start with `docs/` or `wisetech-backend/`. Everything below was checked by reading the
code (and, for two date rules, by running a small simulation). Anything else is marked *(assumption)* or *(external)*.
Related docs this audit builds on and does not repeat: `docs/DATE_LIBRARY_ARCHITECTURE_AUDIT.md` (dayjs → date-fns),
`docs/FUTURE_ENHANCEMENTS.md` ("One calendar for the whole app", "Every live calendar onto the one v2 calendar engine"),
`docs/FISCAL-YEAR-RANGE-FIELD-UI.md`.

**Not counted in this audit:** the latest common date pickers from the Calendar Revamp (#392, 27 Nov): `DatePickerField`,
`DateRangePickerField` (`ds/ui/date-picker-field.tsx`) and `FiscalYearRangeField`, as documented in
`docs/Cleaning-docs/COMPONENT_USAGE.md` → *Date Pickers*. They are the target for new code, so they are not inventoried, counted or
classified below. The kit calendar engine under them (`ds/ui/calendar.tsx`) appears only where a migration needs a target.

---

## 0. Current architecture (decisions as of 2026-12-15)

This section is the current record. The sections after it are the 2026-12-01 audit. Their inventory and findings stand, and the
recommendations that §0 replaces are marked where they appear and listed in §0.4. How and when the work is done (phases, acceptance,
progress) is in `docs/CALENDAR_IMPLEMENTATION_PLAN.md` and is not repeated here. The evidence is in §0.3.

### 0.1 Scope

**In scope:**

- `EventCalendar`, the shared FullCalendar v7 component (AD1–AD6);
- the workspace calendar (E1) on `EventCalendar` (AD8);
- `MeetingsCalendar`, built on `EventCalendar` (AD9);
- `EmployeeAttendanceCalendar` and `ApplyLeaveCalendar`, both built on `CalendarMonthGrid` (`src/components/common/calendar/`), not on FullCalendar (AD10, AD11).

**Done 2026-12-16:** every screen uses its shared calendar. The old ones are deleted: the `MeetingsList` grid (E2), `MonthGrid` (D1),
the attendance panel (D2) and `LeaveCalendar` (D3), with FullCalendar v6 and its CSS. The audit below describes the code before that.

**Out of scope, never edited by calendar work:**

- **Date entry, completed 2026-12-03 (AD12):**
  - the fields: `DatePickerField`, `DateRangePickerField`, `FiscalYearRangeField`, `MonthPickerField`, `TimePickerField`;
  - the kit date-entry engine: `ds/ui/calendar.tsx`, `date-picker.tsx`, `date-field.tsx`;
  - every other date-entry implementation;
  - their stories, usage-doc entries and inventory entries;
  - the date-entry guard `ds/consistency.test.ts`.
- **The kit `PeriodNavigator` (P8) is used as is** in the `EventCalendar` toolbar (AD4). It embeds the kit date-entry `Calendar`, so
  any change to it needs approval first.
- Storybook _Screens/Apply Leave_ (D6) and `HeatMap` (D7).
- The non-calendar items in §2.4.
- The dashboard `UpcomingThings` "next birthday" rule (§7.2).
- **The app-wide preload issue:** 298 JS files are preloaded (a 2.9 MB gzip entry closure). The vendor chunks sit in the entry closure
  for the same reason the calendar chunk did before the plan's B0 fix. This needs its own investigation.

### 0.2 Decisions

| #    | Decision | Rationale | Evidence |
| ---- | -------- | --------- | -------- |
| AD1  | FullCalendar v7 is the engine for event calendars, used only through `EventCalendar`. Features render `EventCalendar`, never `FullCalendar` itself (type imports are fine) | FullCalendar is an event scheduler: start and end, overlaps, views, drag. v7 is the supported line. One entry point means one look and one upgrade path | §0.3 A1–A3, A12, A13 |
| AD2  | `EventCalendar` lives in `src/ds/patterns/event-calendar.tsx`, with its story beside it | It is design-system code: generic, themed with tokens, no business logic. `STORYBOOK_STRUCTURE.md` keeps that in `src/ds`, and `ds/patterns/data-table.tsx` wraps a third-party engine the same way. The name keeps it apart from the kit date-entry `Calendar` | — |
| AD3  | `EventCalendar` owns the engine, the theme, the toolbar (kit `ToggleList` tabs for the views, then the kit `PeriodNavigator` with ‹ › and a jump picker, then the page's actions; no Today button), the "+more" day dialog (kit `FormDialog`) and the responsive views. Data, event mapping, colours, legend, filters, renderers, handlers, permissions, panels and dialogs stay in each feature | Today each page builds its own navigation (four month-navigation UIs, §7.3), and the workspace carries its own year-view code | §7.3 |
| AD4  | **Revised 2026-12-11:** the UI is the official FullCalendar shadcn registry, **Monarch** flavor (`shadcn-registry.fullcalendar.io`, the look of `themes.fullcalendar.io/shadcn`) on our own tokens, not a registry palette: its `event-calendar`, toolbar and views files, plus `skeleton.css`. Views: Month (`dayGrid`), Week and Day with a time axis (`timeGrid`), Year (`multiMonth`); the Premium resource views are out. Adapted only where the project requires: the toolbar is the kit `ToggleList` tabs (Day, Week, Month, Year) and, at the end, the kit `PeriodNavigator` (‹ title ›, the title opens a day / month / year picker) and the page's actions, with no Today button; today is a solid primary circle on the date and a primary border and tint on its cell or column (PD6); a day-row event is the kit `Badge` as its docs show it (`custom` in the event's colour with a white label, a dot instead of the time for a timed one), inset from the cell edges, and times show only on the Week and Day time axis; `@/ds` paths; an `actions` slot instead of `addButton`; named utilities in `ds/styles/components.css` instead of arbitrary values; Maia radii (`rounded-2xl` frame and Year months, pill events, `rounded-lg` time-grid blocks); time-axis event text is black or white by the fill's lightness (`text-event-contrast`), because Monarch's fixed white text failed axe contrast on our amber and green (a Badge label stays white: as the Badge docs say, an admin colour's legibility is the admin's call); "+more" opens the kit `FormDialog` with the day's events (a feature passes `eventIcon`, a person's photo or a category icon, shown in the event and in the dialog, and `dayIcons`, decorative Lucide icons at the end of a day cell's top row, the date at its start, such as a birthday cake or a weekly-off tent), and `moreLinkClick` returns a non-text value, which FullCalendar 7 treats as "no popover, no zoom" (a returned view name would zoom to the clicked day: on a greyed day of another month that reports the hidden month through `datesSet` and fetches its events). The Month and Year stories check `datesSet` stays silent. The root carries `data-slot="event-calendar"`. Not used: the demo block, the scheduler items, the `list` plugin | Monarch is the flavor of the reference look (solid events, plain toolbar) and styles FullCalendar with shadcn tokens only. The earlier objection (Bootstrap's `!important` utilities winning on FullCalendar elements) does not hold: `scripts/postcss-kit-exemption.ts` exempts `[data-slot]` **and** `[data-slot] *`. With the popover replaced by the kit dialog nothing renders outside the root, so the Breezy draft's popover tag is gone (no AD6 exception). The packaged Forma CSS of the v7 trial is superseded | §0.3 A4 was proven with Forma; Monarch's look is part of the Phase 2 design sign-off |
| AD5  | `dayCellTopContent` is **decorative only**: the day number, icons, indicators. No buttons, links or other focusable elements inside it. Day-level actions use `dateClick` / `select`, events, a side panel, or the documented `navLinks` + `navLinkDayClick` | FullCalendar renders top content inside `aria-hidden="true"` unless `navLinks` is on. A focusable element there fails axe `aria-hidden-focus` and is hidden from screen readers | §0.3 A9 (`aria-hidden-focus` ×42) |
| AD6  | No DOM mutation of FullCalendar elements, no `.fc-*` overrides, no `!important`, no patch or fork | Each one breaks on upgrade or fights FullCalendar's own accessibility | §0.3 A9, A10 |
| AD7  | **Done 2026-12-16: v7 only; the alias, the v6 packages and the v6 CSS are removed.** Revised 2026-12-11: v6 and v7 are installed side by side until the workspace moves (plan Phase 3). v7 is `@fullcalendar/react`, used only by `EventCalendar`; the workspace keeps v6 as `@fullcalendar/react-v6` (`npm:@fullcalendar/react@6.1.20`) with v6 `core`, `daygrid`, `interaction` and `multimonth` pinned at 6.1.20, and its v6 CSS. Phase 3 removes the alias, the v6 packages and the v6 CSS | They share one npm name, so the earlier finding was that they cannot be installed together and the upgrade forced the workspace port. An npm alias installs both, and pnpm's isolated layout keeps v7's own `@fullcalendar/core` 7 apart from the top-level v6 one, so the workspace look and behaviour stay unchanged until its own reviewed move | **[V]** `pnpm install`, `tsc`, `pnpm build` |
| AD8  | The workspace calendar (E1) moves first. `CustomCalendar.tsx` keeps its name and path; its split is done (plan W2) | It is the only FullCalendar consumer today | Plan W1, W2 |
| AD9  | **Revised 2026-12-15:** the reusable Meetings calendar is `components/meetings/MeetingsCalendar`, built on `EventCalendar`. Day entry follows AD5 (see the note below the table). The screens (E2) moved on 2026-12-16 | The v7 trial proved the event, wash and drag needs. Visible differences still need decisions | §0.3 A6–A8, finding T |
| AD10 | **Revised 2026-12-15:** Attendance does not use FullCalendar. The reusable calendar is `EmployeeAttendanceCalendar`, built on `CalendarMonthGrid` (`src/components/common/calendar/`), the one month grid for new day-state calendars. The live screen (D2) moved on 2026-12-16 | It needs a whole-cell button and a single tab stop with arrow-key movement. FullCalendar offers neither without breaking AD5 and AD6. Revisit only if a FullCalendar release changes A9 or A10 | §0.3 A9, A10 failed |
| AD11 | **Revised 2026-12-15:** Apply Leave does not use FullCalendar. The reusable calendar is `ApplyLeaveCalendar`, built on the same `CalendarMonthGrid` as AD10. The live screen (D3) moved on 2026-12-16. **The earlier recommendation to move it to the kit `RangeCalendar` is superseded and not planned.** It appeared in §1, §5 D, §8 Q3–Q4, §9 Phase 4 and §10 D3 | FullCalendar fails for the same reasons as AD10. The `RangeCalendar` route was replaced by the 2026-12-10 direction, and Revision 5 does not restore it. Any future engine change for Apply Leave is a new decision | §0.3 A9, A10 failed |
| AD12 | Calendar work never edits date entry, including `ds/consistency.test.ts` | Date entry was completed on 2026-12-03. The guard flags only React Aria calendar imports and date-picker libraries, so `EventCalendar` passes it unchanged | **[V]** |

**AD9 day entry.** Today each Meetings day is a `<button>` that opens the day dialog **[V]**. On FullCalendar that button would sit
inside the `aria-hidden` top content (AD5). The documented accessible route is `navLinks` + `navLinkDayClick`, opening the same dialog.
It gives one tab stop per day, the same count as today, but as a `role="link"`. The AM/PM pills are already `aria-hidden` **[V]**, so
they stay decorative. `MeetingsCalendar` takes this route in its Month view; the link opens the day in a dialog, or below the calendar under 992px.

### 0.3 Evidence (FullCalendar v7 trial, 2026-12-10)

- **Proven:**
  - A1: the en-gb locale path;
  - A2: every workspace option, with renames (the plan lists them in Phase 1);
  - A3: `getApi()` drives `PeriodNavigator`;
  - A6: background-event washes stay under the top content;
  - A7: a month-view drop keeps the clock time and duration, DST included;
  - A8: per-event `editable`, and `moreLinkClick` opens our own dialog. The trial's one deviation ("+more" on an adjacent-month day also
    changed the month) is fixed in the shared `EventCalendar` (2026-12-11): the calendar stays put and `datesSet` stays silent;
  - A12: no calendar code at startup; v7 calendar code is 71.7 KB gzip against v6's 66.8 KB;
  - A13: build, Storybook build, type-check and unit tests pass.
- **Proven in Storybook only:** A4, the theme on kit tokens in light and dark. The app half needs a logged-in session.
- **Failed:**
  - A9: top content sits inside `aria-hidden`. A button there covers 18–55 % of the cell. The `navLinks` alternative passes axe but
    makes every day a `role="link"` tab stop;
  - A10: day cells have no keyboard model.
- **Open:** A5 (app shell), A11 (screen readers), A14 (real tablets).
- **Other findings:**
  - finding T: Forma draws today as a fixed 24 px circle, which clips beside wider top content such as the Meetings pills;
  - overnight events render across both days; `nextDayThreshold` is the documented lever.
- **v7 facts [E]:**
  - npm `latest` is 7.1.5 (checked 2026-12-10); the required peer is `temporal-polyfill@^1.0.7` (the trial installed 1.0.9); React 17–19 is
    supported;
  - DayGrid is a `table` with `role="cell"` cells;
  - Forma is a JS plugin (opaque `.fc-forma-*` classes) plus `theme.css`, which reads `--fc-forma-*` variables. The trial's palette sets 16 of
    them;
  - plugins are sub-paths of `@fullcalendar/react`. The separate plugin packages, the bootstrap theme and `themeSystem` are gone;
  - no CSS is bundled, and `headerToolbar` is off by default;
  - render hooks return JSX and should be memoised;
  - the Temporal polyfill is internal, not global;
  - `@full-ui/headless-calendar` arrives as a dependency and is not used;
  - `longPressDelay`, `eventLongPressDelay` and `selectLongPressDelay` exist.

### 0.4 Superseded recommendations in this audit

| Where | Old recommendation | Now |
| ----- | ------------------ | --- |
| §1 Recommendation | FullCalendar for event calendars through a thin themed component built from the registry Forma views file; Apply Leave to the kit `RangeCalendar` | Event calendars through `EventCalendar`, which also owns the toolbar (AD1–AD4). The registry's Monarch flavor, not Forma (AD4). Attendance and Apply Leave on the common `CalendarMonthGrid` (AD10, AD11) |
| §2.2 D5, D6 | The kit engine as "the agreed engine" for calendars; Storybook _Apply Leave_ as D3's target | The kit engine is for date entry only. D6 is untouched and no longer a target (AD11, AD12) |
| §5 row A | v7 + the official shadcn theme | Theme per AD4; the rest stands |
| §5 row B + answers | Meetings on FullCalendar only once Week/Day is confirmed | `MeetingsCalendar` is built on `EventCalendar`, with Day, Week and Month (AD9). Day entry per AD5 |
| §5 row C | Keep Attendance as is | No FullCalendar **stands**, and the v7 trial confirms it. The new calendar is on `CalendarMonthGrid` (AD10) |
| §5 row D + answers | Keep D3 until it moves to the kit `RangeCalendar` | **Superseded:** the new calendar is on `CalendarMonthGrid`. The `RangeCalendar` move is not planned (AD11) |
| §6.2 | Adapt the registry `event-calendar-views.tsx` | **Stands**, with the Monarch flavor instead of Forma (AD4) |
| §6.4 | v7 renames and per-event colour props unverified | Verified by the v7 trial (§0.3); the v6 package removal is plan Phase 3 (AD7) |
| §7.3 guard | Widen `ds/consistency.test.ts` (with §9 Phase 6) | Dropped: the guard is date entry's and is not edited (AD12) |
| §8 rule of thumb | Day-state calendars → the kit `RangeCalendar` engine | Day-state calendars → the common `CalendarMonthGrid` (AD10, AD11) |
| §8 file tree | `ds/ui/event-calendar.tsx`; rename to `WorkspaceCalendar.tsx`; `useWorkspaceCalendarEvents`; `workspace-event.ts` | `ds/patterns/event-calendar.tsx` (AD2). `CustomCalendar.tsx` keeps its name (AD8). W2 created `lib/constants/calendar/workspace-event-type.ts`, `workspace-events.ts`, `WorkspaceDayPanel.tsx` and `WorkspaceSummaryCards.tsx`. The data hook is `useWorkspaceCalendarData` (plan Phase 3) |
| §8 Q3, Q4 | Apply Leave → the kit engine | AD11 |
| §8 Q5 | A thin component; pages compose `PeriodTabs` + `PeriodNavigator` | The toolbar is inside `EventCalendar` (AD3) |
| §8 Q6 | Shared defaults, including `longPressDelay` | The plan's §3 list. The long-press delay stays per consumer |
| §9 | The roadmap | Replaced by the plan's Phases 1–5:<br>• audit Phase 1 = W1 + W2 (done) + W3 (deferred);<br>• Phase 2 = plan Phases 1–3;<br>• Phase 3 = plan Phase 4;<br>• Phase 4 is not planned (AD11);<br>• Phase 5 was done on 2026-12-03;<br>• Phase 6: the guard is not widened (AD12), and the inventory moves to plan Phases 2 and 5 |
| §9 closing line | Revisit Attendance if the kit `Calendar` gains a cell slot | Revisit only if a FullCalendar release changes A9 or A10 (AD10) |
| §10 rows | `timegrid` kept until Meetings; Metronic SCSS consolidated; E2 adopted (conditional); D3 consolidated; D6 a target | `bootstrap` and `timegrid` are removed in plan Phase 1 (`timeGrid` returns as a v7 sub-path only if PD2 or PD7 asks). The Metronic SCSS is deleted in Phase 3 (AD7). E2 → AD9. D3 → AD11. D6 is untouched |
| §11 | Unknowns | Settled by the v7 trial, except A5, A11 and A14 (§0.3) |

**Still dropped:**

- renaming `CustomCalendar` to `WorkspaceCalendar`;
- aligning the dashboard `UpcomingThings` birthday rule, which is out of scope.

### 0.5 Where the findings stand

- **§7.1 bugs:**
  - #1, #2 and #5 are open; they are fixed in the workspace follow-ups after release;
  - #3 and #4 wait on product decisions (plan PD4, PD3);
  - #6, dark mode, is solved by the move to `EventCalendar` (plan Phases 1–3).
- **§7.4 dead code:** removed (the event modal and Flatpickr on 2026-12-03, the rest in W1 `aa976831`), except two groups that plan
  Phase 5 removes:
  - `archiveEvent` and `createCalendarEvent`, which have no callers;
  - `PersonalLeaves.tsx` and `Holidays.tsx`, which have no importers.
- **§7.5:** the `timegrid` and `bootstrap` plugins are no longer imported (W1), their packages go in plan Phase 1, and the rest of v6 in Phase 3 (AD7). Flatpickr and
  the MUI X date pickers were removed on 2026-12-03.
- **§7.2, §7.3:** the duplication findings stand. `EventCalendar` unifies event-calendar navigation and `CalendarMonthGrid` the new
  day-state calendars; the live screens keep the duplicates until they move (AD10, AD11).

---

## 1. Executive summary

| Area | Finding |
|---|---|
| What exists | **2 event calendars** (workspace calendar on FullCalendar; meetings calendar hand-built), **2 live day-state calendars** (attendance on the app `MonthGrid`; Apply Leave on its own grid), and, besides the latest common date pickers (not counted), **5 older ways to enter a date**: the low-level kit picker used directly, `DateInput`, MUI X, Flatpickr and native inputs. |
| FullCalendar today | One consumer: `app/pages/employee/CustomCalendar.tsx` (2,136 lines). Version **6.1.20**. 2 of its 5 plugins do nothing (`timegrid` has no view, `bootstrap` has no `themeSystem`). |
| Official shadcn integration | **Targets FullCalendar v7 only** (`@fullcalendar/react@^7.1.5` + `temporal-polyfill`). Adopting it means a major upgrade. Because only one file uses FullCalendar, the upgrade is small in reach. |
| Main issues | The workspace calendar is 3.5× the 600-line limit, carries two unreachable modals, and has **6 verified date/data bugs** (§7.1). It is styled by **3 CSS layers** with hard-coded hex and **no dark mode**. Month-grid maths, keyboard handling and "next birthday" logic are each written 3–4 times. |
| Inventory | `docs/PROJECT-INVENTORY.md` has **no IDs**. One row (**Calendar / Date Picker**) covers this area. It misses the meetings calendar and files `DateInput` under MUI X (§3). |
| Recommendation | **Use FullCalendar for event calendars only** (things with a start, an end and overlaps): the workspace calendar now, the meetings calendar when Week/Day views are a confirmed need. Use **one thin themed component**, built from the official **Forma** views file after a v7 upgrade. **Do not** use FullCalendar for attendance, Apply Leave or any date picker: date entry moves to the latest common `DatePickerField` / `DateRangePickerField`, Apply Leave to the kit `RangeCalendar`, and attendance stays on `MonthGrid`. This matches `FUTURE_ENHANCEMENTS.md`. **Superseded in part (2026-12-11, §0.4):** `EventCalendar` in `ds/patterns` owns the toolbar, and it uses the registry's Monarch views file, not Forma (AD4). **Attendance and Apply Leave use the common `CalendarMonthGrid`; the `RangeCalendar` move is not planned (AD10, AD11).** |

---

## 2. Existing calendar inventory

### 2.1 Event calendars (items with start/end that can overlap)

| # | Component | Path | Parent page / route | Approach | Views | Functionality | Data source / APIs | Reuse | Status |
|---|---|---|---|---|---|---|---|---|---|
| E1 | `CustomCalendar` ("Workspace calendar") | `app/pages/employee/CustomCalendar.tsx` (2,136 lines) + `CustomCalendar.premium.css` (605) | Tab **Calendar** of `app/pages/employee/calendar/Calendar.tsx:15-20` → route `employees/calendar/*` (`app/routing/PrivateRoutes.tsx:389`) | FullCalendar 6.1.20: `daygrid`, `multimonth`, `interaction` used; `timegrid`, `bootstrap` loaded, unused (`:1432`); `headerToolbar={false}`; app `PeriodTabs` + `PeriodNavigator` drive it via `getApi()` (`:308-313`, `:1366-1397`) | Day / Week / Month (`dayGridDay`, `dayGridWeek`, `dayGridMonth`) and Year (`multiMonthYear`) (`:176-181`). Year view stacks to 1 column under 768 px (`:1035-1041`) | Public holidays, weekly offs, birthdays, work and marriage anniversaries (each split internal active / internal inactive / external), meetings, custom calendar events (read-only). Legend filters saved to `localStorage` `wt_calendar_hidden_cats` (`:250-258`). Right panel: day timeline, "Select Event Type" chooser (Holiday / Leave / Meeting, permission-gated), Upcoming Events, filters. Cards: today, upcoming meetings, holidays, overview stats. Admin birthday card. Meeting click → Meetings tab (`:1311-1316`) | Up to 21 requests per viewed year (`:441-491`, `:630`; users, employees and contacts only with People Read): `GET api/calendar/events`, public holidays (`year`, hard-coded `'India'`), branch, colours, users, **13 × configuration**, employees, `GET api/employee/meetings?employeeId`, contact birthdays | None (page component) | Live; over size limit; dead code (§7.4) |
| E2 | `MeetingsList` — **Calendar** layout ("Meetings calendar") | `app/modules/common/components/MeetingsList.tsx` (3,207 lines) | `calendar/views/Meetings.tsx` → `employees/calendar/meetings` **and** `employees/meetings/all-meetings` (`meetings/MeetingsMain.tsx:22`); in project/contact detail (`entity/detail/sections/ProjectMeetings.tsx:122`; drag-to-reschedule only for users with Write, *corrected 2026-12-10*); read-only in employee details (`ShowEmployeeDetailsToggle`) | Hand-built 42-cell month grid on dayjs (`:2465-2467`) + MUI `Dialog` day panel; **Table** layout is `MaterialTable` (`:2873`) | Month + Table (`:2298`, `:2834-2835`). **No Week or Day view.** Month navigation only (`:2895-2906`) | AM/PM half-day availability pills (a meeting belongs to the half it starts in, `:163-202`), lifecycle colours (held / awaiting / cancelled / timesheet), day dialog by half, create on a half, drag-to-reschedule (date only, clock kept; native HTML5 DnD, off on phones `:2348`, `:2401-2416`), log time, remind, cancel, delete, project analytics | One fetch per mode (`:151-155`): `meetings/by-employee`, `by-project`, `by-contact`; `getProjectMeetingAnalytics` | High: 4 screens via `mode` prop | Live; over size limit |

### 2.2 Day-state calendars (one state per day, no start/end)

| # | Component | Path | Parent / route | Approach | Views | Functionality | Data / APIs | Reuse | Status |
|---|---|---|---|---|---|---|---|---|---|
| D1 | `MonthGrid` engine | `app/modules/common/components/ui/tw/MonthGrid.tsx` (357) | Used only by D2 (`AttendanceCalendarPanel.tsx:17`, `DayCell.tsx`, `types.ts`) | Custom, dayjs. Owns 42-cell maths, week start, roving-tabindex keyboard, `role="grid"`, selection flags; caller paints via `renderDay` | Month | Engine only. Its own header says event calendars belong in FullCalendar (`:26-29`) | — | Designed for many; **1 consumer** | Live |
| D2 | Attendance calendar | `app/pages/employee/attendance/personal/views/overview/calendar/*` (`AttendanceCalendarNext` 154, `AttendanceCalendarPanel` 197, `DayCell` 239, `DayDetailPanel` 326, `DayTooltip` 181, `CalendarLegend` 295, `dayTokens` 407, `appearance` 431, `types` 152) | `personal/OverviewView.tsx:17` → `PersonalAttendanceView` → route `employee/attendance-and-leaves/*` (`PrivateRoutes.tsx:424-433`) | `MonthGrid` + MUI `Popper` / `Dialog` | Month | Status per day (present, absent, leave, half day, holiday, weekly off, …), modifiers (late in, early in, missing punch, regularised, …), configurable colours and labels, legend filters, day detail, correction request | **One** endpoint `GET api/employee/attendance/calendar?employeeId&month` through React Query, socket invalidation, neighbour prefetch (`hooks/useAttendanceCalendar.ts`). Days arrive **already resolved by the server** | Feature-specific | Live, healthy |
| D3 | `LeaveCalendar` | `app/pages/employee/attendance/personal/views/my-leaves/apply-leave/LeaveCalendar.tsx` (499) | `my-leaves/ApplyLeave.tsx` (1,225) → My Leaves, Leaves, Convert Leaves, approvals `LeaveDetail`, workspace calendar chooser | Own grid on native `Date` (`:184`); copies `MonthGrid`'s keyboard model (`:125-181`) | Month | Single / range pick, fiscal-year backdating floor, joining date, blocked days, per-leave-type colour band, sandwich days, holidays, team off, weekends, tooltips, legend, holiday chips | Props only. `useApplyLeave.ts` loads balance, leave options, `LEAVE_POLICY_KEY` config, approval chain, employees, salary range, leaves, company overview, attendance stats, `fetchAllPublicHolidays`; `ApplyLeave` adds `fetchSandwichPreview` | Single feature | Live |
| D4 | `calendarDayTones` | `app/modules/common/components/ui/tw/calendarDayTones.ts` (140) | D2 + D3 | Shared structural colours (holiday / weekend / team off / Sunday) | — | Same Saturday looks the same on both grids | — | 2 consumers | Live |
| D5 | Kit `Calendar` / `RangeCalendar`: *latest (Calendar Revamp #392), not counted* | `ds/ui/calendar.tsx` | Under the latest common date pickers, `ds/patterns/period-navigator.tsx`, Storybook Apply Leave | React Aria | Day / month / year, single + range | `getDayState` (tone, pattern, marker, label). **No custom cell slot**, which matters for attendance (§5 C) | — | The agreed engine (`FUTURE_ENHANCEMENTS.md:134-143`, `:255-263`) | Target only. _Superseded: date entry only (§0.4, AD12)_ |
| D6 | Storybook **Screens/Apply Leave** | `storybook/screens/app/ApplyLeaveScreen.tsx` | Storybook only | Kit `RangeCalendar` + `getDayState` + `CalendarLegend` | Month | The agreed target for D3 (`FUTURE_ENHANCEMENTS.md:261`) | Demo data | — | Prototype, not wired. _Superseded: no longer D3's target; left untouched (AD11)_ |
| D7 | `HeatMap` | `app/modules/common/components/Graphs.tsx:1088` | My attendance Weekly / Monthly / Yearly / Custom | Custom grid | Week row / month / year | Attendance status heat map | Precomputed series | — | Live. **A chart, not a calendar.** Out of scope |

### 2.3 Date entry (pickers)

The latest common pickers (`DatePickerField`, `DateRangePickerField`, `FiscalYearRangeField`) are not counted here; see the note at the top.

| # | Component | Path | Engine | Real usage (1 Dec) | Status |
|---|---|---|---|---|---|
| P1 | Low-level kit `DatePicker` / `DateField`, used **directly** instead of the common fields | `ds/ui/date-picker.tsx`, `ds/ui/date-field.tsx` | React Aria (D5) | `DatePicker` in `BiometricDevicesModal`, `PlatformTenantCreatePage`, `OrganizationProfileForm`, `ReimbursementFormDialog`, `RecordPaymentModal` (and `DateInput`, P2); `DateField` in `BillDialogs.tsx`, `ProjectStatusControl.tsx` | Live; bypasses `DatePickerField` |
| P2 | `DateInput` (Formik adapter) | `app/modules/common/inputs/DateInput.tsx` | Low-level kit `DatePicker` | 5 files (leads, loans, payroll, contacts) | Live |
| P3 | `WtDateField`, `WtDateTimeField` | `app/modules/common/components/ui/dates.tsx` | MUI X | 28 files import it (incl. `WtField`, `WtFormDialog`, `PeriodFilter`, `MonthYearInput`) | Live, legacy |
| P4 | `PlainDatePicker` | `app/modules/common/inputs/PlainDatePicker.tsx` | MUI X | 2 files | Live, legacy |
| P5 | `TimePickerField` | `app/modules/common/components/TimePickerField.tsx` | MUI X `TimeClock` | time only | Live (no common time field yet) |
| — | Direct `@mui/x-date-pickers` imports | 17 files in total (includes P3–P5 and the theme files) | MUI X | — | Legacy |
| P6 | `Flatpickr` wrapper | `app/modules/common/inputs/Flatpickr.tsx` | Flatpickr | 3 live screens: `company/PublicHoliday.tsx`, `common/components/PublicHolidayForm.tsx`, `accounts/.../ProfileDetails.tsx`. Also: the **unreachable** event modal in E1, and `utils/configureWeekStart.ts` imports `flatpickr` at boot | Live, legacy |
| P7 | Native `type="date"` / `"month"` | `KPITestPanel.tsx`, `DeductionMaster.tsx`, `DelegationsTable.tsx` | Browser | 3 files | Live |
| P8 | `PeriodNavigator` + `PeriodTabs` | `ds/patterns/period-navigator.tsx` (kit, uses D5 for click-to-jump); `app/modules/common/components/PeriodNavigator.tsx` (thin MUI `Box` wrapper), `PeriodTabs.tsx` | Kit | E1 toolbar and reimbursement admin | Live, the shared period toolbar |

### 2.4 Supporting code and things that look like calendars but are not

| Item | Path | What it is |
|---|---|---|
| Week start | `utils/configureWeekStart.ts:22-36` | Sets Monday globally on dayjs (`updateLocale`) and on Flatpickr's default locale. E1 also passes `firstDay={1}`; `MonthGrid` and the kit default to Monday |
| Anniversary placement | `utils/anniversary.ts:20-28` | `anniversaryDateOrNull`, used only by E1 |
| Calendar events service / model | `services/calendar.ts`, `models/calendar.ts` | `createCalendarEvent` (only from the unreachable form), `fetchCalendarEvents`, `archiveEvent` (only from commented-out code) |
| Admin range calendar | `attendance/admin/views/overview/rangeCalendar.ts` | Data helper for `GET attendance/range-calendar`. Not a UI calendar |
| `WORK_CALENDAR` endpoints | `constants/api-endpoint.ts:921-934` | 12 endpoints, **no frontend consumer** |
| `TasksMainCalenderPage` | `app/pages/employee/tasks/calender/` (route `/tasks/calendar`) | A **Teams** page. The name is wrong; not a calendar |
| Calendar page's other tabs | `calendar/views/CalendarConfigure.tsx`, `PublicHolidayListTwo.tsx`, `RenameHoliday.tsx`, `WeekendsAndWorkingDays.tsx`, `GreetingsSettings.tsx` | Settings and lists. They feed E1's colours and holidays but render no calendar grid |

---

## 3. ProjectInventory mapping

**Source of truth:** `docs/PROJECT-INVENTORY.md` (read from the working tree, which has one uncommitted line). It is a table keyed by
**Area**. It has **no IDs**, so none are given here. References below are *row name + line number*.

| Implementation | Inventory record | Feature / route | Files recorded there | Correctly represented? |
|---|---|---|---|---|
| E1 Workspace calendar | **Calendar / Date Picker** (line 6), "FullCalendar" entry | Calendar → Calendar tab, `employees/calendar/*` | `CustomCalendar.tsx` | **Partly.** File correct. Missing: its CSS layers, unused plugins, and that its Flatpickr modal is unreachable |
| E1 (as a consumer) | **Item / List row** (line 18): "calendar" among Item users. **Button** (line 9): `PremiumButton` users include it | — | — | Yes |
| E2 Meetings calendar | — | Calendar → Meetings; Meetings → All Meetings; project/contact detail | — | **Not Found / Unmapped.** The "Custom" entry lists `MonthGrid` and `LeaveCalendar` but not the `MeetingsList` grid |
| D1 MonthGrid, D2 Attendance | **Calendar / Date Picker** (line 6), "Custom" entry | Attendance & Leaves → Overview | `MonthGrid.tsx (attendance calendar)` | Yes |
| D3 LeaveCalendar | **Calendar / Date Picker** (line 6), "Custom" entry | My Leaves → Apply Leave | `apply-leave/LeaveCalendar.tsx` | Yes |
| D4 calendarDayTones | — | Attendance + Apply Leave | — | Unmapped (small shared helper; acceptable) |
| D6 Storybook Apply Leave | — | — | — | Unmapped (Storybook target) |
| D7 HeatMap | **Charts / Graphs / Bars** (line 10), "Custom SVG" entry | My attendance | `Graphs.tsx (… HeatMap …)` | Yes, as a chart |
| P1 Low-level kit picker, used directly | **Calendar / Date Picker** (line 6), "React Aria" | — | lists `RecordPaymentModal`, `ReimbursementFormDialog`, `period-navigator` | **Out of date.** Also used directly by `BiometricDevicesModal`, `PlatformTenantCreatePage`, `OrganizationProfileForm`, `BillDialogs`, `ProjectStatusControl` |
| P2 DateInput | **Calendar / Date Picker** (line 6), filed under **"MUI X"** | — | `DateInput.tsx` | **Wrong engine.** It renders the kit `DatePicker` now |
| P3–P5 MUI X | **Calendar / Date Picker** (line 6), "MUI X" | — | `dates.tsx (27 files)`, `PlainDatePicker`, `TimePickerField` | Yes (28 importers now) |
| P6 Flatpickr | **Calendar / Date Picker** (line 6), "Flatpickr" | Holidays, profile | 3 screens | Partly: misses the boot import in `configureWeekStart.ts` and the dead modal in E1 |
| P7 Native | **Calendar / Date Picker** (line 6), "Native" | — | 3 files | Yes |
| P8 PeriodNavigator | — (the **Select / Combobox** row, line 11, mentions `TimePeriodDropdown` / `PeriodTabs` only in passing) | — | — | Unmapped as a calendar control |

| Legend "show more" toggles | **Accordion / Collapsible** (line 17), "Keep separate" | — | `CalendarLegend`, `PublicHolidayListTwo` | Yes |
| Holiday form selects | **Select / Combobox** (line 11): native `<select>` in "holidays, … calendar"; raw react-select in `PublicHoliday`, `PublicHolidayForm` | — | — | Yes |

The same inventory row also files the latest `FiscalYearRangeField` under "MUI X". It is not counted here. That entry is date entry, so
calendar work leaves it alone (AD12).

**Also out of date:** `docs/FUTURE_ENHANCEMENTS.md:260` lists "FullCalendar (`CustomCalendar`, `MeetingFormBody`, `tw/MonthGrid`)". Only
`CustomCalendar` uses FullCalendar. `MeetingFormBody.tsx:122-126` only accepts FullCalendar's selection *shape* (`startStr`/`endStr`), and
`MonthGrid` is custom dayjs code.

---

## 4. Dependency and integration map

```
/employees/calendar/*  (Calendar.tsx, MaterialHeaderTab, useTabRoute)
├─ Calendar   → CustomCalendar (E1) ── FullCalendar v6 (daygrid, multimonth, interaction | timegrid, bootstrap unused)
│               ├─ toolbar: PeriodTabs + PeriodNavigator (P8 → kit Calendar D5)
│               ├─ data: company.fetchPublicHolidays · fetchBranchById · fetchConfiguration ×13 · options.fetchAllColors
│               │        users.fetchAllUsers · employee.fetchAllEmployees · employee.getMeetings · calendar.fetchCalendarEvents
│               │        companies.getUpcomingContactsBirthdays
│               ├─ state: local useState only (+ Redux: auth, employee, customColors) · localStorage wt_calendar_hidden_cats
│               ├─ opens: PublicHoliday (Flatpickr P6) · ApplyLeave (D3) · MeetingDialog · BirthdayCardDialog
│               └─ styles: CustomCalendar.premium.css (.mrd) + Metronic _full-calendar.scss + _fullcalendar.scss (global)
├─ Meetings   → calendar/views/Meetings → MeetingsList (E2, mode=employee) ── meetings/by-employee
├─ Holidays   → calendar/admin/Holidays → PublicHolidayListTwo ── fetchPublicHolidays(year, country, branch)
└─ Configure  → CalendarConfigure (colours, icons, visibility → configuration keys E1 reads)

/employees/meetings/all-meetings → the same calendar/views/Meetings → MeetingsList (E2)
Project / contact detail → ProjectMeetings → MeetingsList (E2, mode=project|contact; drag only with Write — corrected 2026-12-10)
Employee details → ShowEmployeeDetailsToggle → MeetingsList (E2, mode=employee, read-only)

/employee/attendance-and-leaves/* → OverviewView → AttendanceCalendarNext (D2)
    └─ hooks/useAttendanceCalendar (React Query + socket) ── GET attendance/calendar → MonthGrid (D1) + calendarDayTones (D4)

My Leaves / approvals / workspace chooser → ApplyLeave → useApplyLeave (about 10 requests) → LeaveCalendar (D3) + calendarDayTones (D4)
```

| Endpoint | Backend handler (verified) | Frontend caller | Note |
|---|---|---|---|
| `GET api/calendar/events` · `POST`/`DELETE api/calendar/event` | `wisetech-backend/src/routes/calendar.ts:11-14` | E1 reads; create/delete unreachable from the UI | |
| `GET api/employee/meetings?employeeId` | `handlers/employees.ts:9434` → `MeetingsRepository.getMeetings` (`db/MeetingsRepository.ts:359-372`) | E1 | Returns meetings **from yesterday onward only**, and includes meetings the person said they did not attend |
| `GET api/employee/meetings/by-employee` | `handlers/employees.ts:9505` → `getMeetingsByEmployeeId` (`:574-590`) | E2 | Full history; excludes "I was not there" |
| `GET api/employee/attendance/calendar` | `routes/employees.ts:773` | D2 | Server-resolved days |
| Public holidays `?year&observedIn[&branchId]` | — | E1 (`'India'`, no branch), Holidays tab (country + branch), D3 (`fetchAllPublicHolidays`) | Three different call shapes for one fact |

**Types:** E1 is typed `any` throughout. `ICalendarEvent` (`models/calendar.ts`) covers only the create payload. E2 has a local `MeetingRow`.
D2 has a server contract (`overview/calendar/types.ts`). **State:** E1 and E2 use local state; D2 uses React Query. No calendar uses Redux for its own data.

---

## 5. Use case evaluation

| Use case | Existing implementation | FullCalendar suitable? | Recommendation | Reason |
|---|---|---|---|---|
| **A. Workspace calendar** | E1, already FullCalendar v6 | **Yes** | Keep FullCalendar. Clean up and split first; then move to v7 + the official shadcn theme. _Theme superseded by AD4_ | All-day and timed items that overlap, in Day/Week/Month/Year views, are FullCalendar's model. The value is in the event mapping and the side panel, not the grid |
| **B. Meetings calendar** | E2 hand-built month grid + MaterialTable | **Yes, for the Calendar layout**, if Week/Day views are wanted | Adopt the same themed FullCalendar for the Calendar layout (Month + Week + Day). Keep Table separate. _Superseded: evaluated after the workspace, day entry per AD5 (AD9)_ | Meetings have start/end and overlap. Week/Day need a time axis, which a hand-built month grid does not have. `MonthGrid`'s own header says so |
| **C. Attendance calendar** | D2 on `MonthGrid`, server-resolved days | **No** | Keep as is. _Confirmed by the v7 trial (AD10)_ | One state per day plus modifiers is not an event model. FullCalendar would need `dayCellContent` for everything and still bring its event machinery. The current design is the best one in the codebase |
| **D. Leave application** | D3 own grid; target D6 on kit `RangeCalendar` | **No** | Keep D3 until it moves to the kit `RangeCalendar` (already decided, Storybook target exists). **Superseded: the new calendar is on `CalendarMonthGrid`; the `RangeCalendar` move is not planned (AD11)** | This is a date-range *picker* with rules. FullCalendar's `select` gives no disabled-day, fiscal-floor or per-day-tone model, so every rule would be re-coded as CSS hooks |

**A — answers to the brief.**
- *Views:* `dayGridMonth`, `multiMonthYear` (stacks to one column on phones, already done), and Day/Week. Day/Week are `dayGrid` today, so meetings show as blocks without a time axis. Keep `dayGrid` unless the product wants timed Day/Week (then `timeGrid`). Not needed: `list` (the right panel and cards already list events) and `dayGridYear`.
- *Rendering:* one `eventContent` function (exists: `renderEventContent`, `:2063-2135`) and one `dayCellContent` for category icons (`:1208-1222`). Colours should come from the event-type map, not from per-event hex.
- *Reuse of data and APIs:* yes, all of them. Event *derivation* should move to a pure module so it can be tested (§8).
- *Right panel:* keep it as a normal app component. It holds the chooser, filters and upcoming list, which FullCalendar does not provide. Move it to its own file.
- *Outside FullCalendar:* fetching, permission gates, config parsing, legend filters (filtering is just passing fewer events), panel, summary cards, create dialogs, birthday card.
- *Event creation/editing:* **today only Holiday / Leave / Meeting can be created** from the chooser. Generic "Create New Event" exists in code but cannot be reached (§7.4). Nothing can be edited (`handleEventClick` is commented out, `:413-421`). Product needs to decide whether generic events are wanted.

**B — answers.** _Superseded (AD9): kept as input for the plan's Phase 4 evaluation. Any day-cell content follows AD5._
- *Views:* `dayGridMonth` (AM/PM pills through `dayCellContent`), `timeGridWeek`, `timeGridDay`. `timegrid` is already installed and unused.
- *Table:* stays independent (`MaterialTable` now; `DataTable` per the kit plan).
- *Data:* unchanged: the three `FETCHERS`. `rescheduleTo` (`:2401-2416`) becomes the `eventDrop` handler as it is.
- *Custom rendering:* needed for AM/PM availability and lifecycle colours. These are already exported pure helpers (`splitHalves`, `lifecycleOf`, `rowTone`, …), so the renderers stay small.

**C — answers.** FullCalendar would represent present/absent/weekly-off/holiday only as background events or cell classes, and the modifiers
(late in, early in, missing punch, …) only through custom cell content. That is excessive customisation for no gain. APIs, calculations
(server-side) and status indicators (`dayTokens`, `appearance`) are preserved by keeping D2 as is.

**D — answers.** **Superseded (AD11): the new Apply Leave calendar is on `CalendarMonthGrid`, and nothing in this paragraph is planned.** The kit `RangeCalendar` (the engine under the latest common pickers) is sufficient, shown inline as the Storybook
screen does. The popover `DateRangePickerField` suits form fields, not this always-open grid. Fiscal-year and leave rules
(`balanceProgressUtils`, `useApplyLeave`, sandwich preview) stay in Apply Leave and only map to `getDayState`. FullCalendar would add complexity here.

---

## 6. FullCalendar shadcn evaluation

Sources *(external)*: `fullcalendar.io/docs/shadcn`, `fullcalendar.io/docs/react`, `fullcalendar.io/docs/upgrading-from-v6`, the five registry
JSONs at `shadcn-registry.fullcalendar.io/<flavour>-event-calendar.json`, and `registry.npmjs.org/@fullcalendar/react`. The theme showcase
(`themes.fullcalendar.io/shadcn/`) is JS-rendered and returned no content, so **flavours were compared from their source, not from screenshots**.

### 6.1 What the registry ships

| Item (same in all 5 flavours) | Value |
|---|---|
| npm dependencies | `@fullcalendar/react@^7.1.5`, `temporal-polyfill@^1.0.7`, `lucide-react` |
| shadcn dependencies | `button`, `tabs` (the project has both, on Base UI) |
| Files | `registry/components/event-calendar.tsx`, `event-calendar-toolbar.tsx`, `event-calendar-icons.tsx`, `registry/ui/event-calendar-views.tsx`, `registry/blocks/event-calendar-demo.tsx` |
| Styles | `@fullcalendar/react/skeleton.css` only; theming is Tailwind classes on FullCalendar's class hooks |
| Default views | `dayGridMonth`, `timeGridWeek`, `timeGridDay`, `listWeek`, `multiMonthYear`. "Year stacked" / "Year continuous" are not registry items. In the installed v6 they are `multiMonthYear` with `multiMonthMaxColumns: 1` and `dayGridYear` (both present in `node_modules`) |
| Plugins | Imported as `@fullcalendar/react/daygrid`, `/timegrid`, `/list`, `/interaction`, `/multimonth` (v7 sub-paths) |
| Licence | `@fullcalendar/react` MIT; drag/resize via `interaction` MIT; only the resource scheduler is premium |

### 6.2 Which files to take

_Superseded by AD4: the packaged Forma CSS with a token palette; no registry files._

| File | Use? | Why |
|---|---|---|
| `event-calendar-views.tsx` | **Yes, adapt** | It is the theme: FullCalendar class hooks → kit tokens. Imports no shadcn component. Becomes the one shared component (§8) |
| `@fullcalendar/react/skeleton.css` | **Yes** | Required base layout |
| `event-calendar.tsx` | Optional | Thin composition with `useCalendarController`. Only worth taking if it replaces our `getApi()` calls cleanly |
| `event-calendar-toolbar.tsx` | **No** | Duplicates `PeriodTabs` + `PeriodNavigator`. It would also bring the kit `tabs` line variant, which has a known bug (`FUTURE_ENHANCEMENTS.md`, Tabs entry) |
| `event-calendar-icons.tsx` | **No** | lucide wrappers; `lucide-react` is already used directly |
| `event-calendar-demo.tsx`, scheduler items | **No** | Demo / premium |
| `list` plugin | **No** | Not needed by any use case (§5) |

### 6.3 Theme flavour

| Flavour | Look (from source) | Tokens beyond standard shadcn |
|---|---|---|
| Monarch | Bordered cells, today = `chart-1` circle, solid event blocks | None |
| **Forma** | Bordered, `rounded-sm`, toolbar `border-b`, today = **primary** circle + top rule, **tinted** blocks with a 6 px left edge | None |
| Breezy | Toolbar on `bg-sidebar`, tinted blocks, list dots | `--sidebar*` |
| Pulse | Minimal, no toolbar border, solid blocks, `chart-1` today | None |
| Classic | Spacious, today = yellow column | Hard-coded `yellow-400/200` |

**Recommendation: Forma.** It uses only standard tokens, all defined in `ds/styles/tokens.css` for light and `.dark`. Its today marker is
`--primary`, which is the kit's `--brand` and matches the kit Calendar's `data-today:ring-primary` (`ds/ui/calendar.tsx:482`). Its tinted
event blocks match what both live event calendars already draw: E1 uses 12 % `color-mix` tints (`:2118-2120`) and E2 uses tinted chips.
Monarch is the fallback. Confirm with one Storybook story before committing, since no screenshot could be checked.

### 6.4 Compatibility with this project

| Item | Project | Registry needs | Verdict |
|---|---|---|---|
| FullCalendar | **6.1.20** (`latest` on npm is 7.1.5; `legacy` is 6.1.22) | `^7.1.5` | **Major upgrade required** |
| React | 19.3.1 | 17–19 | OK |
| Tailwind | 4.3.3 | v4 syntax (`outline-3`, `text-(--x)`) *(inferred)* | OK |
| shadcn | CLI 4.22.1, style `base-maia` (Base UI), aliases `ui → @/ds/ui`, `utils → @/ds/lib/utils` (exists) | `button`, `tabs` | OK if we take only the views file, which imports neither |
| Date libraries | dayjs + `@internationalized/date` (date-fns proposed) | `temporal-polyfill` peer | **Adds a third date library.** Bundle cost not measured |
| v7 renames that hit E1 | `dayCellClassNames` (`:1428`), `dayCellContent` (`:1453`), `multiMonthMinWidth` (`:1445`) | `dayCellClass`, `dayCellTopContent`, `singleMonthMinWidth` *(the last is from an unverified part of the guide)* | Mechanical. Per-event `color` / `textColor` / `borderColor` (e.g. `:664-666`) need checking against v7 *(unverified)*. _Verified by the v7 trial (§0.3)_ |
| `@fullcalendar/bootstrap` | Loaded, inert | Removed in v7 (`themeSystem` gone) | Delete |
| Separate plugin packages | `daygrid`, `timegrid`, `interaction`, `multimonth` | Folded into `@fullcalendar/react/*` | Remove them; update the `vendor-calendar` chunk (`vite.config.ts:137`) |
| Global CSS | Metronic `_fullcalendar.scss` (300 lines) and `_full-calendar.scss` (197 lines, 47 `!important`, e.g. `.fc-day { background-color: white !important }` at `:5-6`), compiled for every page via `style.react.scss` | Registry classes | **Conflict.** Both files must be removed with the switch, or they override the theme and keep dark mode broken |

---

## 7. Duplication and technical debt (verified only)

### 7.1 Workspace calendar bugs

| # | Finding | Evidence |
|---|---|---|
| 1 | **Birthdays and anniversaries still ahead this year vanish from other years.** A person is placed in *this* year if their day is still ahead, otherwise in the viewed year. Browsing to 2027 (today 2026-12-01) puts a 20 Dec birthday on 2026-12-20, so 2027 shows none. Simulated | `CustomCalendar.tsx:643-648`, `:687-692`, `:167-173`; `utils/anniversary.ts:25-26` |
| 2 | **Weekly offs skip 31 December.** The loop stops at `isBefore(Dec 31)`. Sunday 31 Dec 2028 gets no marker. Simulated | `:602-603`, `:927` |
| 3 | **Holidays ignore the branch and country.** `fetchPublicHolidays(year, "India")` with no `branchId`, while the Holidays tab on the same page passes both | `:441` vs `calendar/views/PublicHolidayListTwo.tsx:261` |
| 4 | **Calendar and Meetings tabs can disagree.** The calendar's meetings start from yesterday (past months show none) and include meetings marked "not attended". The Meetings tab shows full history without them | `db/MeetingsRepository.ts:359-372` vs `:574-590` |
| 5 | **"Working days left" assumes Sat/Sun off**, while the weekly-off markers use the branch's working week | `:1252` vs `:932-944` |
| 6 | **No dark mode.** `.mrd` palette is hex with 0 dark rules; the global `.fc-day { background-color: white !important }` forces white cells | `CustomCalendar.premium.css:6-44`; `_full-calendar.scss:5-6` |

### 7.2 Repeated date and grid logic

| Logic | Copies |
|---|---|
| 42-cell month maths | `MonthGrid.tsx:137-143` (dayjs), `MeetingsList.tsx:2465-2467` (dayjs), `LeaveCalendar.tsx:184` (native `Date`), plus React Aria in D5 |
| Roving-tabindex keyboard model | `MonthGrid.tsx:155-200`, `LeaveCalendar.tsx:125-181` (React Aria has its own) |
| "Next birthday" placement | `CustomCalendar.tsx` ×3 (`:167-173`, `:643-648`, `:687-692`) + `dashboard/UpcomingThings.tsx:296-300`, which uses a **different rule** (+1 year) |
| Person-event builders | 6 near-identical blocks for birthday / work / marriage × internal / external (`CustomCalendar.tsx:640-847`) + 3 more for "own" dates (`:857-924`) |
| Off-day resolution | `CustomCalendar.tsx:927-957` (branch), `:1252` (hard-coded), `LeaveCalendar.tsx:218`, `:388` (branch with Sat/Sun fallback), `calendarDayTones.structuralDayKind` |
| Type lists in one file | `allDayTypes` twice (`:1150`, `:2067`); profile-type list twice (`:1118`, `:2080`); `'birthday'` etc. as string literals, no enum |
| Week start | Global dayjs locale mutation (`configureWeekStart.ts`) + `firstDay={1}` + component defaults. `thisWeekCount` (`:1239`) is correct only because boot code ran (see the date-library audit) |

### 7.3 Inconsistent navigation and styling

- **Four month-navigation UIs:** `PeriodTabs` + `PeriodNavigator` (E1); outline icon buttons + "Today" (E2, `:2895-2906`); `KTIcon` buttons with year jumps (`MonthGrid.tsx:341-357`); `‹ ›` glyph buttons (`LeaveCalendar.tsx:430-432`, `type="submit"`; harmless today because no ancestor `<form>`).
- **Three CSS layers for one FullCalendar:** Metronic vendor SCSS, Metronic page SCSS (global, 52 `!important` between them), and `.mrd` CSS (17 `!important`).
- **Hard-coded colours:** E1 defaults (`#E91E63`, `#1E3A8A`, …, `:242-247`, `:522-533`, `:982`); `MonthGrid` focus ring `#1E3A8A` (`:327`); `LeaveCalendar` inline styles throughout.
- **The "one engine" guard is narrower than its comment:** `ds/consistency.test.ts:64-77` scans only `src/ds`, so `MonthGrid`, `LeaveCalendar` and the `MeetingsList` grid are outside it.

### 7.4 Dead or unreachable code

| Item | Evidence |
|---|---|
| "Create New Event" modal (Formik + Flatpickr + react-bootstrap) | Only `handleShowEventForm` (`:359`) and `qaNewEvent` (`:1346`) open it, and neither is called. Its success path would also throw: it reads `selectedDateTimeInfo.view.calendar` (`:329`), which the chooser's `{ startStr }` object lacks |
| "Add New Holiday" modal | `setShowNewHolidayForm(true)` never runs (`:263`, `:388`, `:1796`) |
| Unused handlers / state / imports | `qaNewMeeting`, `qaNewHoliday`, `qaLeave` (`:1347-1349`); `colorInternalBday`…`colorSunday` and `filterInternal/External*` values never read (`:238-247`); `branchWorkingAndOffDays` (`:296`); `selectRef` (`:300`); `eventsOnDate` (`:1027`); `archiveEvent`, `deleteConfirmation` (only commented code) |
| Unused FullCalendar plugins | `timeGridPlugin`, `bootstrapPlugin` (`:13`, `:15`, `:1432`) |
| Old leave screens | `my-leaves/PersonalLeaves.tsx` has no importer; its `Holidays.tsx` hard-codes `fetchPublicHolidays('2024', 'India')` |

### 7.5 Dependencies

| Package | Status |
|---|---|
| `@fullcalendar/bootstrap` | Inert; removed in v7; not in the `vendor-calendar` chunk |
| `@fullcalendar/timegrid` | Unused today; needed only if Meetings gets Week/Day |
| `flatpickr`, `react-flatpickr` | 3 live screens; imported at boot by `configureWeekStart.ts:15` |
| `@mui/x-date-pickers` | 17 files; replacement: the latest common `DatePickerField` / `DateRangePickerField` |
| Size limit (600 lines) | `CustomCalendar.tsx` 2,136 · `MeetingsList.tsx` 3,207 · `ApplyLeave.tsx` 1,225 |

---

## 8. Recommended architecture

_Superseded in part (2026-12-11):_ the rule of thumb's day-state clause, the file tree and Q3–Q6. The current decisions are in §0.2,
and the replacements are listed in §0.4.

**Rule of thumb:** *event* calendars → one themed FullCalendar component. Date entry → the latest common `DatePickerField` /
`DateRangePickerField`. ~~*Day-state* calendars → the kit `RangeCalendar` engine (attendance keeps `MonthGrid` until the kit has a cell slot).~~ **Superseded: new day-state calendars use the common `CalendarMonthGrid` (AD10, AD11).** No calendar framework, no factories, no renderer registry.

```
src/ds/ui/event-calendar.tsx                  NEW · Forma views file, adapted. Shared defaults only (below). The one FullCalendar import
src/lib/constants/calendar/workspace-event.ts NEW · enum WorkspaceEventType + per-type meta (label, icon, colour token, legend group)
src/hooks/useWorkspaceCalendarEvents.ts       NEW · fetch for the viewed range (React Query, like useAttendanceCalendar)
src/app/pages/employee/calendar/workspace/
  WorkspaceCalendar.tsx                       was CustomCalendar.tsx: toolbar + <EventCalendar> + layout (< 600 lines)
  WorkspaceDayPanel.tsx                       right panel: timeline, chooser, filters, upcoming
  WorkspaceSummaryCards.tsx                   today / upcoming meetings / holidays / overview
  workspace-events.ts                         pure: API rows → EventInput[] (one person-date builder, not nine); unit-tested
src/app/modules/common/components/MeetingsList.tsx   later (B): month/week/day via <EventCalendar>; Table unchanged; split along existing seams
```

| Question | Answer |
|---|---|
| 1. Standardise on FullCalendar for event calendars? | **Yes, for event calendars only:** A now, B when Week/Day is confirmed |
| 2. Which adopt it? | A (already on it; upgrade + theme). B's Calendar layout |
| 3. Which stay custom? | Attendance (D1/D2). Apply Leave until it moves to the kit engine. `HeatMap` (a chart). **Superseded: Apply Leave stays custom; the kit-engine move is not planned (AD11)** |
| 4. Which use the existing DatePicker? | All date entry moves to the latest common `DatePickerField` / `DateRangePickerField` (`COMPONENT_USAGE.md`): P1 direct uses, P2 `DateInput`, P3, P4, P6, P7. P5 `TimePickerField` waits for a common time field. Apply Leave → kit `RangeCalendar` (inline grid, not a field). **Apply Leave clause superseded: not planned (AD11).** The date-entry clauses are history: done 2026-12-03 |
| 5. One shared component or building blocks? | **One** thin `EventCalendar` (≈ the registry views file). Pages compose it with existing parts (`PeriodTabs`, `PeriodNavigator`, `Item`, dialogs) |
| 6. Shared configuration | `locale` en-gb, `firstDay = APP_WEEK_START`, `headerToolbar={false}`, `height="auto"`, `dayMaxEvents`, `longPressDelay={1000}`, `fixedWeekCount={false}`, `eventDisplay="block"`, theme class hooks, base plugins (`dayGrid`, `interaction`, `multiMonth`). Nothing else |
| 7. Page-specific | `views`, `events`, `eventContent`, `dayCellContent`, handlers (`select`, `dateClick`, `eventClick`, `eventDrop`), toolbar, side panel, dialogs, permissions, data fetching |
| 8. Event types and data | Use an enum (`WorkspaceEventType`) instead of string literals; type `extendedProps` once instead of `any`. Build events from the **visible range** (`datesSet`), which fixes §7.1 #1 and #2. Keep every API contract |
| 9. Custom rendering without over-engineering | One `eventContent` and one `dayCellContent` function per page, passed as props. Colours come from the enum's meta, not per-event hex. No renderer registry |
| 10. Avoid extra components | No wrapper per page, no calendar context/provider, no event-type registry, no registry toolbar/icons/demo, no `list` plugin. Reuse `PeriodTabs`/`PeriodNavigator` for every event-calendar toolbar |

---

## 9. Migration roadmap (not executed)

_Superseded (2026-12-11): replaced by the plan's Phases 1–5. §0.4 maps each phase below to its replacement._

| Phase | Scope | Components affected | Depends on | Risks | Expected outcome | Inventory reference |
|---|---|---|---|---|---|---|
| **1. Workspace calendar: clean and correct (v6, no new packages)** | Delete §7.4 items in E1. Extract `workspace-events.ts` + enum. Fix §7.1 #1, #2, #3, #5. Split into the four files in §8 | E1, `utils/anniversary.ts`, `services/calendar.ts` | Product answer on generic events and on the meetings window (§7.1 #4) | Event derivation regressions → covered by unit tests on the pure builder | Under 600 lines/file, typed, correct across years, same look | Calendar / Date Picker (line 6) — FullCalendar entry; Item (line 18); Button (line 9) |
| **2. FullCalendar v7 + official shadcn theme** | Upgrade to `@fullcalendar/react@7` + `temporal-polyfill`. Drop `bootstrap`, `daygrid`, `timegrid`, `interaction`, `multimonth` packages. Add `@fullcalendar` registry. Take only the Forma views file → `ds/ui/event-calendar.tsx`. Delete `_fullcalendar.scss`, `_full-calendar.scss` and the `.fc`/`.mrd` grid overrides. Apply v7 renames | E1, `vite.config.ts`, Metronic SCSS, `components.json` | Phase 1; Forma confirmed in one Storybook story | Major-version API changes (some renames unverified); unknown polyfill size (measure); removing global SCSS (only E1 uses `.fc`) | Dark mode works; tokens instead of hex; one style layer; FullCalendar on the supported line | Calendar / Date Picker (line 6) |
| **3. Meetings calendar on the shared component** *(only if Week/Day is confirmed)* | E2 Calendar layout → `<EventCalendar>` with Month (AM/PM via `dayCellContent`), Week, Day (`timeGrid`). `rescheduleTo` → `eventDrop`. Table unchanged. Split `MeetingsList` | E2 and its 4 screens | Phase 2 | 4 screens; AM/PM visuals must survive; touch drag on tablets *(unverified today)* | Week/Day views, overlap handling, one engine for event calendars | **Unmapped today** — needs a line under Calendar / Date Picker |
| **4. Apply Leave on the kit engine** (already decided). **Superseded: not planned (AD11)** | Replace `LeaveCalendar` internals with kit `RangeCalendar` + `getDayState`, as in Storybook **Screens/Apply Leave** | D3, D4 | None (kit engine exists) | Leave rules must map 1:1 to day tones; keep `useApplyLeave` untouched | One fewer grid and keyboard model | Calendar / Date Picker (line 6) — Custom entry |
| **5. Date entry on the latest common pickers** (already decided) | Swap insides of `WtDateField` (28 files at once) and `DateInput` to `DatePickerField`; move `PlainDatePicker`, the 3 Flatpickr screens, the 3 native inputs and the direct low-level kit uses to `DatePickerField` / `DateRangePickerField`. Then remove `flatpickr`, `react-flatpickr` and the boot import | P1–P4, P6, P7 | None | Formatting/time differences; a direct use may need a prop the field lacks (check each); `pnpm visual:check` | MUI X limited to time entry; Flatpickr gone; one way to enter a date | Calendar / Date Picker (line 6) — React Aria, MUI X, Flatpickr, Native entries |
| **6. Guard and inventory hygiene** | Widen `consistency.test.ts`'s calendar rule to `src/app`, with `MonthGrid` (and E1/E2 until migrated) as named exceptions. Correct the inventory row (§3) and `FUTURE_ENHANCEMENTS.md:260` | Tests, docs | Approval to edit the inventory | None | New hand-built grids are caught | Calendar / Date Picker (line 6) |

Attendance (D1/D2) is in no phase on purpose. ~~Revisit only if the kit `Calendar` gains a custom cell slot.~~ Revisit only if a
FullCalendar release changes the A9 or A10 results (§0.3, AD10).

---

## 10. Final decision matrix

_Rows superseded (2026-12-11, §0.4):_ `@fullcalendar/timegrid` (removed in plan Phase 1) and the Metronic SCSS (Phase 3), E2 (AD9), D3
(AD11) and D6 (untouched, no longer a target). The picker rows (P1–P7) are history: done 2026-12-03.

| Implementation | Decision | Why |
|---|---|---|
| E1 Workspace calendar (`CustomCalendar`) | **Adapt Existing Implementation** | Right engine, wrong shape: split, type, fix 6 bugs, then upgrade and theme (Phases 1–2) |
| E1 "Create New Event" + "Add New Holiday" modals | **Deprecate** | Unreachable today (verified: no caller), so removing them changes nothing users see. If generic events are wanted, rebuild on `EventCalendar` `select` + kit `FormDialog`, not this modal |
| `@fullcalendar/bootstrap` | **Deprecate** | Inert (no `themeSystem`); removed in v7. Nothing to replace |
| `@fullcalendar/timegrid` | **Keep As Is** until Phase 3, else remove | Needed only for Meetings Week/Day |
| Metronic `_fullcalendar.scss`, `_full-calendar.scss`, `.mrd` grid CSS | **Consolidate** | Into the one Forma theme file (Phase 2) |
| E2 Meetings calendar layout | **Adopt FullCalendar** (conditional) | Event model plus Week/Day need. Only once Week/Day is confirmed |
| E2 Table layout | **Keep As Is** | Different job; independent of the calendar |
| D1 `MonthGrid` | **Keep As Is** | Good engine for day-state grids; the kit engine cannot paint attendance cells yet |
| D2 Attendance calendar | **Keep As Is** | Server-resolved, cached, accessible. FullCalendar would add customisation for no gain |
| D3 `LeaveCalendar` | ~~**Consolidate**~~ **Keep As Is** (2026-12-11, AD11) | ~~Onto kit `RangeCalendar`. Target verified in Storybook (demo data, not wired).~~ FullCalendar failed A9 and A10 (§0.3), and the `RangeCalendar` move is not planned. Leave logic stays |
| D4 `calendarDayTones` | **Keep As Is** | Shared structural colours |
| D6 Storybook Apply Leave | **Keep As Is** | Migration target for D3 |
| D7 `HeatMap` | **Keep As Is** | A chart, not a calendar |
| P1 Low-level kit `DatePicker` / `DateField` used directly | **Consolidate** | Move each to `DatePickerField` where its props fit (check each screen) |
| P2 `DateInput` | **Consolidate** | Already on the kit engine; swap to `DatePickerField` behind the same Formik props |
| P3 `WtDateField` / `WtDateTimeField` | **Consolidate** | Swap internals to `DatePickerField` behind the same props. `WtDateTimeField` waits for a common time field |
| P4 `PlainDatePicker` | **Consolidate** | 2 files → `DatePickerField` |
| P5 `TimePickerField` | **Keep As Is** | No common time field yet |
| P6 Flatpickr wrapper | **Deprecate** after Phase 5 | Verified replacement: the latest common `DatePickerField` (built, tested, in Storybook) |
| P7 Native date inputs | **Consolidate** | → `DatePickerField` |
| P8 `PeriodNavigator` / `PeriodTabs` | **Keep As Is** | The shared toolbar for every event calendar |
| `my-leaves/PersonalLeaves.tsx` + `Holidays.tsx` | **Deprecate** | No importers (verified). Nothing to replace |
| `TasksMainCalenderPage`, `rangeCalendar.ts`, `WORK_CALENDAR` constants | Out of scope | Not calendar UIs (see §2.4) |

---

## 11. Unknowns and missing information

_Status 2026-12-11: the v7 trial settled these, except the app shell (A5), screen readers (A11) and tablets (A14); see §0.3._

- **Flavour visuals:** the showcase site returned no content, so §6.3 is based on source. One Storybook story should confirm Forma.
- **v7 details:** about 70 % of the upgrade guide was read word for word. `singleMonthMinWidth` and the v7 names of per-event colour props are unverified.
- **Bundle cost** of `temporal-polyfill` (and the net change from dropping five v6 packages) is not measured.
- **Product decisions needed:** (a) generic event creation/editing on the workspace calendar; (b) Week/Day for meetings; (c) whether the workspace calendar should show past meetings (backend `getMeetings` window) and use the branch's holidays.
- **Data:** whether any `api/calendar/events` rows exist in production. They can only be created through the unreachable form.
- **Touch drag** for meetings on tablets: drag is off on phones (`MeetingsList.tsx:2348`); tablet behaviour was not tested.
- **Backend batching:** the workspace calendar makes 13 configuration requests per load. Merging them would need a backend change; out of scope here.
