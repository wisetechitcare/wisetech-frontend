# Calendar Implementation Plan

**Date:** 2026-12-02 · **Revision 3 (final for approval)** · **Builds on:** `docs/CALENDAR_ARCHITECTURE_AUDIT.md` (*Audit §n*) ·
**Status:** plan only, nothing changed.

**Tags.** **[V]** verified in code or the backend · **[M]** measured in a production build · **[E]** stated in official FullCalendar docs, npm or CDN
files · **[A]** assumption, **must be proven in F1** · **[PD]** product/design decision. Paths are relative to `src/`. Line numbers refer to HEAD
`8b9a1d84` (`feat/mustafa/fullcalendar-revamp`).

**Direction:** the latest stable FullCalendar is the common calendar engine for Workspace, Meetings, Attendance and Apply Leave. Each
feature keeps its own data, rules, permissions and interactions. Migration of each calendar is gated on proven parity (§7).

**Out of scope, untouched by every chunk and every doc edit:** `DatePickerField`, `DateRangePickerField`, `FiscalYearRangeField`, the kit
date-picker engine (`ds/ui/date-picker.tsx`, `date-field.tsx`, `calendar.tsx`) and every existing date-entry implementation. That includes
their inventory and usage-doc entries.

### Revision 3 changes

| # | Correction | Where |
|---|---|---|
| 1 | K1 removed. No pre-migration keyboard refactor; F1 measures FullCalendar's real keyboard behaviour; custom handling only where proven necessary, built inside A1 | §3, §7 F1-K, §8 A1 |
| 2 | No assumed budget. Today's production bundle measured; budget is a rule derived from the measurements | §5 |
| 2a | **Correction of rev. 1–2.** The calendar chunk is **not** "Calendar page only". It is preloaded at startup on every page (§5.1) | §0.3, §5 |
| 3 | Attendance and Apply Leave gates: keyboard-only, screen reader, responsive, parity, performance; explicit no-go rules | §7.2 |
| 4 | W1 kept separate from F1's territory; optional deletions verified with evidence | §8 W1 |
| 5 | Inventory and doc edits limited to calendar entries | §6 |
| 6 | F1 is a proof matrix separating documented facts from assumptions, with a pass criterion per capability | §7.1 |
| 7 | Thinner: no new CSS file, no new meetings component, no keyboard hook unless F1 proves the need | §3 |

---

## 0. Facts

### 0.1 FullCalendar v7, documented **[E]**

| Topic | Fact | Source |
|---|---|---|
| Version | npm `latest` = **7.1.5** (`legacy` = 6.1.22). Peer `temporal-polyfill@^1.0.7`, required. React 17–19 | registry.npmjs.org; docs/react |
| Packages | Plugins are sub-paths of `@fullcalendar/react` (`/daygrid`, `/timegrid`, `/multimonth`, `/interaction`, `/list`). `@fullcalendar/daygrid` etc. removed; bootstrap 4 theme and `themeSystem` removed | docs/upgrading-from-v6 |
| React | "written in React itself"; render hooks return JSX; `ref` + `getApi()` documented; `useCalendarController()` documented; "memoize them with useMemo and useCallback" | docs/react, docs/CalendarController |
| Renames that hit our code | `dayCellClassNames`→`dayCellClass`, `dayCellContent`→`dayCellTopContent`, `multiMonthMinWidth`→`singleMonthMinWidth`, event `backgroundColor`/`borderColor`→`color`, `textColor`→`contrastColor`; `headerToolbar` off by default; FullCalendar no longer bundles CSS | docs/upgrading-from-v6 |
| Day cells | Hooks: `dayCellClass`, `dayCellTopClass`, `dayCellTopInnerClass`, `dayCellTopContent`, `dayCellInnerClass`, `dayCellBottomClass`, `dayCellDidMount`, `dayCellWillUnmount`. Content goes "inside the inner-most wrapper"; no whole-cell content hook; info has no `isDisabled` | docs/day-cell-render-hooks |
| Keyboard / ARIA | "any interactive element can be focused with the tab key"; `eventInteractive` makes events focusable. Day-cell focus, Enter on cells, arrow keys: **not mentioned**. DayGrid "is now a `table` (cells `role="cell"`)" | docs/accessibility, docs/eventInteractive, CHANGELOG 7.1.2 |
| Selection | `selectable` = "clicking and dragging"; `selectAllow` sees whole spans; `dateClick` needs the interaction plugin; no hover callback | docs/selectable, selectAllow, dateClick |
| Background events, drag | Background events, `editable`, `eventDrop`, `eventResize`, `revert` exist | docs/background-events, eventDrop |
| Theme | `themes/forma` = JS plugin (adds opaque `.fc-forma-*` classes, icons) + plain-CSS `theme.css`. Colours read from about 20 `--fc-forma-*` variables a palette defines; palette dark mode keys on `[data-color-scheme=dark]`. `skeleton.css` uses opaque `.fc-*` classes | jsDelivr files `themes/forma/*`, `skeleton.css` |
| Temporal | Polyfill used internally, "DOES NOT INSTALL IT GLOBALLY" | docs/temporal-polyfill |
| Headless | `@full-ui/headless-calendar`: beta, "not yet thoroughly documented", offered to Premium users; exports date utilities only. **Not used** | npm README, `index.d.ts` |
| Sizes | Bundlephobia: `@fullcalendar/react@7.1.5` 31.7 KB gzip (main entry), `temporal-polyfill@1.0.7` 19.5 KB gzip | bundlephobia.com |

### 0.2 Assumptions, each proven or disproven in F1 **[A]**

A1 locale path `@fullcalendar/react/locales/en-gb` · A2 `multiMonthMaxColumns`, `titleFormat`, `eventDisplay`, `dayMaxEvents` behave
as in v6 · A3 `getApi()` drives `PeriodNavigator` · A4 Forma + our token palette re-colours everything, light and dark · A5 the app shell's
global CSS does not break v7 · A6 background events can paint per-day washes **under** top-content pills · A7 a `dayGridMonth` drop keeps
the meeting's clock time and duration · A8 per-event `editable` and `moreLinkClick` → our dialog · A9 a full-cell button fits inside a day
cell with documented hooks only · A10 actual keyboard behaviour of day cells · A11 screen-reader experience of `table`/`cell` + our buttons ·
A12 bundle and render performance within the §5 rule · A13 v7 builds under Vite 8 / rolldown, Storybook and vitest.

### 0.3 Local facts **[V]/[M]**

- **Bundle today [M]:** the calendar chunk is preloaded on every page; see §5.1.
- **Bootstrap [V]:** `scripts/postcss-kit-exemption.ts` exempts only `[data-slot]` elements from Bootstrap's unlayered `!important` utilities. The shadcn registry's Tailwind class-hook theme (`border`, `p-*`, `m-*` on FullCalendar elements) would lose to Bootstrap, so **we do not use the registry file**. The packaged CSS theme uses opaque classes.
- **Consumers [V]:**
  - `MeetingsList` renders in `calendar/views/Meetings.tsx` (2 routes), `ProjectMeetings.tsx` (project and contact, read-only) and `ShowEmployeeDetailsToggle.tsx:259` (read-only); helpers only in `CalendarConfigure.tsx:36` and `MeetingsOverviewTab.tsx:30`; Table = kit `DataTable`.
  - `ApplyLeave` is statically reachable from My Leaves (`PersonalAttendanceView`), admin `EmployeesAttendanceView` **[M]**, approvals `domains/registry.ts`→`LeaveDetail`, and the workspace calendar.
- **v6 overrides [M]/[A]:** `CustomCalendar.premium.css` has 66 `.fc` selectors and Metronic `_fullcalendar.scss` / `_full-calendar.scss` target v6 classes. v7 uses opaque classes **[E]**, so they are expected to stop matching **[A]**. The workspace restyle therefore happens in the upgrade.
- **Workspace (rev. 1, still true):**
  - 21 requests per mount and per year change;
  - unused `fetchAllColors()` (`:470`);
  - former-employee anniversaries never load;
  - date/data bugs (Audit §7.1, holidays = PD4);
  - mobile sheet without a focus trap;
  - the unreachable Create New Event modal (removed 2026-12-03; see W1).
- **No tests** on `MonthGrid` or `LeaveCalendar`. `MeetingsList` has no dark mode (163 hex literals, 0 dark references).

---

## 1. Changes across revisions

**Rev. 1 → 2 (product direction):**
- v6 → v7;
- one thin shared wrapper;
- Meetings Month, Attendance and Apply Leave evaluated for FullCalendar;
- theme from the packaged Forma CSS plus our palette.

**Rev. 2 → 3:** see the table above.

**Unchanged:**
- the workspace cleanup, builder, data and accessibility chunks;
- Table views stay;
- business rules stay in features;
- date pickers out of scope.

---

## 2. Per-calendar evaluation

### 2.1 Workspace (`CustomCalendar.tsx`, 2,145 lines, FullCalendar v6 today)

| Dimension | Assessment |
|---|---|
| Native | `dayGridDay/Week/Month`, `multiMonthYear`, `dayMaxEvents` + popover, `select`, `dateClick`, `eventClick`, focusable events, `datesSet`, `getApi()` **[E]** |
| Custom | `eventContent` (avatar/dot, time, short/full title, `:2072-2145`); category icons → `dayCellTopContent`; today marker (PD6) |
| Preserved | Filters (localStorage), right panel, chooser (Holiday / Leave / Meeting), cards, admin birthday card, meeting chip → Meetings tab with date, mobile sheet, year columns 2→1 under 768 px, long-press 1000 ms |
| Redesigned | Visual layer (Forma + token palette replaces v6 `.fc` overrides); v7 renames (§0.1) |
| Gaps / risks | Visible restyle (design sign-off); A1–A3 |
| Performance | Today FullCalendar is in every page's startup load (§5.1). After B0 and F2 it loads only with calendars |
| A11y / mobile | Events focusable; keyboard day path via the panel's day stepper (verify, W5); focus trap (W5) |
| Compatibility | APIs unchanged; React 19 ✓ **[E]**; dark mode via kit tokens (A4) |

**Verdict: migrate (F2).**

### 2.2 Meetings Month (`MeetingsList.tsx`, 3,177 lines; month view `:2861-3000`)

| Dimension | Assessment |
|---|---|
| Native | Meetings as events; `dayMaxEvents` per breakpoint + "+N more"; drag between days (`editable`, `eventDrop`, `revert`) **[E]**; drop highlight |
| Custom | `dayCellTopContent`: day button (date + AM/PM `HalfPill`s) that opens the day dialog. Day washes (today / timesheet pending / filled) as one background event per day with the configured colour (A6). `eventContent` = today's chip look |
| Preserved | AM/PM rule (`:188-205`); lifecycle and timesheet colours; stats (Meetings, Upcoming, Clear days, Part-free days); legend; create on a half; phone agenda; `focusDate`; drag gated by permission and not-cancelled, **off on phones** (`:2350`) and on read-only consumers; Calendar/Table switch; `DataTable` |
| Redesigned | Month bar → `PeriodNavigator` + Today. "+N more" uses `moreLinkClick` → **our** day dialog (A8). Drag becomes FullCalendar's (A7) |
| Gaps / risks | A6, A7, A8. Phone chip caps become numeric `dayMaxEvents` (count may differ: design check) |
| Performance | Lazy-import `FullCalendarBase` inside `MeetingsList`, so helper importers never pull the calendar chunk |
| A11y / mobile | Today: 42 day `<button>`s. After: one day button per cell (same) + focusable chips (improvement). Phone: narrow mode + agenda |
| Compatibility | `handleReschedule` takes `{startDate, endDate}`, so the `updateMeeting` payload is unchanged |

**Verdict: migrate Month (M1); keep Table.** Week/Day is optional (PD2).

### 2.3 Attendance (`AttendanceCalendarPanel` + `MonthGrid` 357 lines + `DayCell` 239)

| Dimension | Assessment |
|---|---|
| Native | Month layout, fixed 6 weeks, `firstDay`, today flag, adjacent-month days, navigation **[E]** |
| Custom | Everything inside the cell: a full-cell `<button>` in `dayCellTopContent` wrapping today's `DayCell` paint (status tone, modifier dots, today halo, structural tones, legend dimming, `DayTooltip`) (A9) |
| Preserved | Server-resolved days (`useAttendanceCalendar`: React Query, sockets, prefetch), `DayDetailPanel` + corrections, legend filters, summary tiles, loading overlay, error/retry, configurable colours and labels, **keyboard parity** |
| Redesigned | Header → `PeriodNavigator` + Today (year arrows → click-to-jump, PD13). Keyboard: whatever F1 proves FullCalendar lacks (A10) is added **inside A1**, not before |
| Gaps / risks | `role="grid"` today vs `table`/`cell` (A11); full-cell layout (A9); Bootstrap reset on our button (the `MonthGrid` inline-radius workaround, `:318-321`) |
| Performance | Today: the attendance calendar chunk is **6.7 KB gzip** **[M]**, lazy; FullCalendar is already in the startup load. After B0: this route fetches the calendar chunk when the calendar renders (§5.3) |
| Compatibility | API untouched; `DayCell` already dark-aware |

**Verdict: migrate only if gate G passes (§7.2).** Otherwise keep `MonthGrid`.

### 2.4 Apply Leave (`LeaveCalendar.tsx` 499 lines, inside `ApplyLeave.tsx`)

| Dimension | Assessment |
|---|---|
| Native | Month layout, `firstDay`, today flag, navigation **[E]**. FullCalendar selection is drag-based **[E]**, so it stays **off** |
| Custom | Full-cell `<button>` per day carrying today's `st` paint unchanged (tones, charged band, sandwich, blocked, range caps, hover preview, today fill); our tooltip, legend, holiday chips |
| Preserved | **All rules stay in `ApplyLeave` / `useApplyLeave`:**<br>• `pick` (`:481-494`): first tap = one day, same day = deselect, other = range;<br>• fiscal-year floor, joining date, blocked, worked-today, PM-only today;<br>• backdating penalty;<br>• view-mode → edit;<br>• sandwich preview;<br>• admin colours, `small` mode, `React.memo` |
| Redesigned | Navigation ‹ › → `PeriodNavigator`. Keyboard as proven necessary in F1 (A10) |
| Gaps / risks | Highest business risk; hover preview re-renders cells (A12); modal width with 40 px cells (A9); A11 |
| Performance | Today `ApplyLeave` (incl. `LeaveCalendar`) is a 22.1 KB gzip chunk **[M]**. Lazy-load `LeaveCalendar` so My Leaves, admin attendance and approvals don't fetch the calendar chunk until the modal opens |
| Compatibility | No API change |

**Verdict: migrate last, only if gate G passes (§7.2).** Otherwise keep `LeaveCalendar`.

---

## 3. Shared architecture

| Unit | Holds | Never holds |
|---|---|---|
| **`FullCalendarBase`** (one file, about 80 lines) | v7 `FullCalendar` + Forma plugin + `skeleton.css` + `theme.css`; base plugin `dayGrid` (consumers pass `multiMonth` / `interaction` / `timeGrid`); `locale` en-gb; `firstDay={APP_WEEK_START}`; `headerToolbar={false}`; `height="auto"`; root `<div data-slot="full-calendar">` (palette scope). Forwards `ref`; every other prop passes through and wins | views, events, render hooks, handlers, toolbar, data, permissions, keyboard, feature branches |
| **Token palette** | A block in the **existing** `ds/styles/components.css` ("Kit COMPONENT rules … scoped to kit [data-slot] elements"): `[data-slot="full-calendar"] { --fc-forma-…: var(--…) }` mapped to raw kit tokens, so light and dark follow the kit | feature colours (admin-configured colours stay data) |
| **Toolbar** | Existing `PeriodTabs` + `PeriodNavigator` + common `Button` (Today) | — |
| **Keyboard** | **Nothing up front.** If F1 (A10) shows day cells need arrow navigation and both Attendance and Apply Leave pass their gate, a small `src/hooks/useCalendarDayKeyboard.ts` is created in A1 and reused in L1. If only one calendar needs it, the code stays in that feature | — |

**Not created:**
- a calendar framework, a config registry or factory;
- one component with feature flags;
- a meetings month component (`MeetingsList` lazy-imports `FullCalendarBase`);
- a new CSS file;
- registry toolbar, icons or demo;
- a shared "day cell" component;
- the headless library.

**Files**

```
NEW   src/components/common/calendar/FullCalendarBase.tsx           F2  shared wrapper (app-level shared → components/common, like button/)
NEW   src/components/common/calendar/FullCalendarBase.stories.tsx   F2  Storybook convention (stories beside components)
NEW   src/lib/constants/calendar/workspace-event-type.ts            W2  enum + category meta (AGENTS.md: enums, feature constants)
NEW   src/app/pages/employee/calendar/workspace-events.ts (+ .test.ts)  W2  pure event derivation; tests pin output across the engine swap
NEW   src/hooks/useWorkspaceCalendarData.ts (+ test)                W4  caching / parallel requests
COND  src/hooks/useCalendarDayKeyboard.ts                           A1  only if F1 proves the need (above)
EDIT  CustomCalendar.tsx (+ .premium.css: .fc section removed) · MeetingsList.tsx · AttendanceCalendarPanel.tsx · DayCell.tsx (context type)
      LeaveCalendar.tsx · ApplyLeave.tsx (lazy) · ds/styles/components.css (palette) · vite.config.ts · package.json · pnpm-lock.yaml · PrivateRoutes.tsx
DELETE MonthGrid.tsx + tw/index.ts export (X1, only if A1 shipped) · _metronic …/_full-calendar.scss + "fullcalendar" imports (F2)
```

Hooks keep the folder's camelCase naming (`useAttendanceCalendar.ts`).

---

## 4. Decisions

| Implementation | Decision | Why |
|---|---|---|
| Workspace | **Refactor + upgrade** (W1–W6, F2) | Bugs, dead code, data waste, no dark mode; v7 engine |
| Meetings Month | **Replace** grid with FullCalendar inside `MeetingsList` (M1) | One engine; native drag, overflow, highlight |
| Meetings Table | **Keep** | Kit `DataTable` |
| Meetings Week/Day | **Add only if PD2** (M2) | New capability |
| `MonthGrid` | **Replace if gate G passes** (A1), delete in X1; else **Keep** | Parity first |
| Attendance paint and logic | **Keep** | Feature-owned |
| `LeaveCalendar` grid | **Replace if gate G passes** (L1); else **Keep** | Engine only; rules untouched |
| `ApplyLeave` / `useApplyLeave` | **Keep** (one lazy import) | Business rules |
| `calendarDayTones`, `PeriodTabs`, `PeriodNavigator` | **Keep** | Shared already |
| Metronic FullCalendar SCSS, `.fc` part of the premium CSS | **Delete** in F2 | Dead on v7 (A5 confirms) |
| Calendar chunk grouping in `vite.config.ts` | **Fix** in B0 | FullCalendar preloaded on every page [M] |
| Registry `event-calendar*` files | **Not used** | Bootstrap collisions, arbitrary values |
| Date pickers and date entry | **Out of scope** | Completed |

---

## 5. Bundle and performance (measured)

**Build:** `ANALYZE=1 pnpm run build:bundle`, 2 Dec 15:47, working tree at `8b9a1d84` (uncommitted changes are non-calendar). Sizes are gzip.
Route numbers are each route chunk's **static** import closure minus what the entry already loads (script: walk `import … from "./x.js"`).

### 5.1 Startup **[M]**

| Finding | Value |
|---|---|
| `vendor-calendar` chunk | **77.9 KB** gzip |
| Preloaded at startup? | **Yes.** `dist/index.html` modulepreloads it; the entry chunk imports it directly; 330 chunks import it statically |
| Why | The `react` package (and `react-dom`'s entry) were grouped **into** `vendor-calendar`, so everything that uses React imports it. Module-gzip shares (not additive): `@fullcalendar/*` 98.1 (core 64.1, timegrid 11.0, interaction 9.6, daygrid 9.5, multimonth 2.9, react 1.0), `preact` 8.1, `react` 4.3, `react-dom` 2.0 |
| Consequence | Every page pays for FullCalendar v6 + Preact today, including the unused `timegrid` |
| Wider issue (out of scope, flagged) | `index.html` preloads **290** JS files; the entry's static closure is 3.0 MB gzip |

### 5.2 Route baseline today (route-only static JS beyond the entry) **[M]**

| Route chunk | KB gzip | Calendar features reached statically |
|---|---|---|
| `Calendar` (workspace page) | 92.0 | `CustomCalendar` 14.9, `MeetingsList` 13.9, `ApplyLeave` 22.1 |
| `MeetingsMain` | 63.6 | `MeetingsList` |
| `EntityDetailPage` | 137.7 | `MeetingsList` |
| `ContactMainToggle` | 53.5 | `MeetingsList` |
| `ShowEmployeeDetailsToggle` | 68.3 | `MeetingsList` |
| `PersonalAttendanceView` | 74.2 (+ 6.7 lazy calendar) | `ApplyLeave` |
| `EmployeesAttendanceView` | 108.7 | `ApplyLeave` |
| `Approvals` | 47.8 | `ApplyLeave` |

### 5.3 Recommended budget (rule now, numbers after B0 and F1)

1. **Startup:** zero FullCalendar or `temporal-polyfill` code in the entry's static closure or `index.html` preloads. *Evidence:* today it is 77.9 KB on every page (§5.1). B0 achieves this on v6; F2 must keep it.
2. **Calendar chunk:** the v7 chunk (FullCalendar + `temporal-polyfill`, no React) ≤ **B0's measured v6 calendar chunk + 20 KB gzip**.
   *Evidence:* the polyfill alone is 19.5 KB **[E]**. Everything else should not grow, because v7 drops Preact (8.1) and the unused `timegrid` (11.0).
   If F1 exceeds this, trim imports before F2.
3. **Routes:** each route's own JS (excluding the calendar chunk) grows ≤ 5 % over §5.2. The calendar chunk is fetched only where a calendar renders: statically on the Calendar page; lazily for the Meetings month, the attendance calendar and the Apply Leave grid.

Other measurable items:

| # | Item | Today | Target | Measure |
|---|---|---|---|---|
| P3 | Workspace requests per mount / per year change | 21 / 21 **[V]** | 20 / ≤ 2 | Network (W1, W4) |
| P4 | Workspace render work | New `events` array each render; per-cell O(E) filter **[V]** | Memoised events + per-day `Map` | React Profiler vs W0 |
| P5 | Gate G render performance | — | ≤ today + 10 % (month change, day click, leave hover) | React Profiler |
| P6 | v6 `.fc` rules in global CSS | 56 rules, 5.3 KB **[M]** | 0 | `grep` built CSS |

---

## 6. Storybook, docs, inventory (calendar entries only)

**Storybook** (stories beside components; stories use the kit `Avatar` and common `Button`):
- **F2:** `Components/Full Calendar` (`FullCalendarBase.stories.tsx`).
  - Fixtures for month, dayGrid week, year and a `dayCellTopContent` demo, in light and dark.
  - Play tests: Tab reaches events; Enter fires `eventClick`; `PeriodNavigator` prev/next changes the title.
  - a11y addon: 0 violations.
- **M1 / A1 / L1:** stories for the migrated meetings month, attendance grid and `LeaveCalendar`, all fixture-driven, with play tests for their gate items.
- **Must stay green on every chunk:** the frozen picker stories (`Components/Calendar`, `Forms/Date & Time/*`), `Patterns/Period Navigator`, `Screens/Apply Leave`.

**`docs/PROJECT-INVENTORY.md`** (D1, needs approval). Edit only the calendar entries of the Calendar / Date Picker row, tag the shared
component "latest", and add no counts from this work:
1. FullCalendar entry: "Shared `FullCalendarBase` — latest, use for calendar interfaces (v7)", plus its consumers as they ship.
2. Add the Meetings month grid (`MeetingsList`), which is missing today.
3. "Custom" entry: `MonthGrid` and `LeaveCalendar` status updated as A1 and L1 land.
4. **Untouched:** React Aria, MUI X, Flatpickr, Native, `DateInput`, `FiscalYearRangeField` text.

**Other docs (D1):**
- `COMPONENT_USAGE.md`: a new "Calendars" section for `FullCalendarBase` only.
- `FUTURE_ENHANCEMENTS.md`: only the calendar-interface statements (the `LeaveCalendar` line, the FullCalendar list at `:260`); picker statements unchanged.
- Audit: an errata line pointing here.

---

## 7. Gates

### 7.1 F1 proof matrix (all on a throw-away branch)

Each assumption must end as **Proven** (with evidence) or **Failed** (with the consequence applied).

| ID | Capability | Docs **[E]** | Proof in F1 | Pass | If it fails |
|---|---|---|---|---|---|
| A1–A3 | Locale path, v6-option parity, `getApi()` + `PeriodNavigator` | Renames listed; rest not mentioned | Port the workspace grid; option checklist | Every option behaves as v6 | Find the v7 equivalent or adjust before F2 |
| A4 | Forma theme on kit tokens, light and dark | Palette variables exist | Storybook + app screenshots; no palette import, ours only | No foreign colours; contrast passes; dark follows `.dark` | Extend the palette; else revisit the theme choice |
| A5 | **App-shell compatibility** | — | Render inside the real Calendar page (dev server), compare computed styles with Storybook; sidebar collapse, tab switch, theme toggle, phone width | No Bootstrap/Metronic rule wins on a FullCalendar element; identical to Storybook | **Blocks F2** |
| A6 | **Meetings washes** as background events under the pills | Background events exist | Month prototype: washes + pills + chips + "+N more" | Matches today's wash; pills and chips above it; light and dark | Wash via `dayCellClass` with a CSS variable set in `dayCellDidMount`; if neither works, M1 keeps its grid |
| A7 | **Drag keeps time and duration** in `dayGridMonth` | `eventDrop` / `revert` exist | Drop 5 fixtures (morning, afternoon, multi-hour, overnight, cancelled) | Payload equals today's `rescheduleTo` output; cancelled not draggable | Compute `{startDate, endDate}` from `delta.days` as today; still FullCalendar drag |
| A8 | Per-event `editable`; `moreLinkClick` → our dialog; phones not draggable | Options exist | Prototype | Behaviour as §2.2 | **Blocks M1** |
| A9 | **Full-cell button** via `dayCellClass` (`relative`) + `dayCellTopContent` | Only top content documented | Attendance month + leave month prototypes, 360–1440 px, in a modal | Whole cell clickable, hoverable, focusable; **no `.fc-*` overrides, no DOM mutation** | **Blocks A1 and L1** (keep the existing grids) |
| A10 | Real keyboard behaviour of day cells | Not documented | Keyboard walk + DOM audit (tabindex, roles) | Recorded result | Decides whether any custom keyboard code is needed (§3) |
| A11 | Screen-reader experience | `table` / `cell` stated | NVDA + Chrome, VoiceOver + Safari (macOS and iOS) on the prototypes vs today | Date, state, reason, selection all announced; no lost focus | **Blocks A1 / L1** (PD11) |
| A12 | Bundle + render | Sizes partly known | Same build and route script as §5; Profiler | §5.3 rules; P5 | Trim imports; if still over, stop and report |
| A13 | Toolchain | React 19 stated | `pnpm build`, `pnpm build-storybook`, `pnpm test`, `pnpm type-check` | All green | **Blocks F2** |

**Approvals after F1 are separate:** F2 needs A1–A5, A12, A13. M1 needs A6–A8 + F2 merged. A1 and L1 need A9–A11 + gate G.

### 7.2 Gate G: Attendance (A1) and Apply Leave (L1)

All eight must pass. Results are recorded in the PR.

1. **Feature parity:** every "Preserved" item of §2.3 / §2.4. For Apply Leave, also the 15-point list in §8 L1.
2. **Keyboard only:** do the whole task without a mouse (Attendance: change month, move between days, open and close a day; Apply Leave: single day, range both directions, deselect, change month, submit). Focus always visible, no traps, no more key presses than today.
3. **Screen reader:** NVDA + Chrome, VoiceOver + Safari macOS, VoiceOver iOS (Apply Leave). A side-by-side table vs today. Date, status or reason, and selection state are never lost.
4. **Responsive:** 360, 390, 768, 1024 and 1440 px. Apply Leave in its modal and `small` mode at 360. No horizontal scroll; touch targets no smaller than today (leave 40 px); tap-to-explain works on touch.
5. **Performance:** §5.3 rule 3 and P5. No layout shift on month change.
6. **Automated a11y:** axe shows 0 new violations (Storybook a11y addon + `@axe-core/playwright`).
7. **Visual:** light and dark diffs approved by design.
8. **No-go rule.** Any one of these means **keep the existing component** and record why:
   - FullCalendar DOM must be mutated (roles, tabindex, attributes) to restore behaviour or semantics;
   - its generated classes must be overridden, or `!important` fights are needed;
   - a second focus system fights FullCalendar's own;
   - FullCalendar's grid or date maths would be duplicated in parallel;
   - the package would need a patch or fork;
   - **any** accessibility regression vs today.

---

## 8. Implementation chunks

**Standard gate for every chunk:** `pnpm type-check` · `pnpm lint` · `pnpm test` · `pnpm test-storybook` · `pnpm visual:check` (same-day
baseline and check). "Integration" means Storybook play tests in a real browser (vitest storybook project), because FullCalendar is not
exercised in jsdom.

**Rollback:** one PR per chunk, revertible alone. Replaced code is deleted only in X1, one release after its replacement ships.

**W0 — Baselines.**
- **Files:** `e2e/visual/screens.ts`. Add Workspace (`/employees/calendar/calendar`), Meetings tab, All Meetings, Attendance overview (`/employee/attendance-and-leaves`) and My Leaves with an Apply Leave dialog state, all in light and dark. The §5 numbers go in the PR description. The route-measurement script stays out of the repo unless the team asks for it.
- **Preserve:** everything (no app code).
- **Packages:** none.
- **Accept:** snapshots pass on a same-day re-run; §5 numbers recorded.
- **Risk:** live data drifts, handled by the same-day rule.

**W1 — Workspace dead code (v6), kept clear of F1.**
- **Files:** `CustomCalendar.tsx`, `PrivateRoutes.tsx:26`; optional `my-leaves/PersonalLeaves.tsx` + `my-leaves/Holidays.tsx`.
- **Done (2026-12-03):** the unreachable Create New Event modal with its Formik form, Yup schema, handlers, state and imports. Flatpickr and its wrapper are gone with the date-picker migration. Add New Holiday is **reachable** (the "Select Event Type" options modal → Create a Holiday) and stays.
- **Scope (remaining):** the unused `timeGrid` / `bootstrap` imports, `fetchAllColors()`, the dead work in `handleDayCellClassNames`, and the unused lazy import.
- **Non-interference with F1:**
  - no change to `package.json`, lockfile, `vite.config.ts`, any CSS or SCSS, or any FullCalendar **option in use**;
  - the rendered calendar must be pixel-identical to W0, so W0 stays F1's reference;
  - F1 branches from the W1 merge.
- **Optional deletions, evidence (2 Dec) [V]:**
  - `PersonalLeaves.tsx` has **0 references** outside itself in `src`, `e2e`, `.storybook` (no static, dynamic, lazy, barrel, story or test import);
  - `Holidays.tsx` is imported **only** by `PersonalLeaves.tsx:6`;
  - re-run the same greps plus `pnpm build` at implementation time, and drop the deletion if anything changed.
- **Preserve:** chooser options, meeting chip → Meetings tab, birthday card, filters, Year view, mobile sheet.
- **Accept:** no visual diff; −1 request.
- **Tests:** visual + manual checklist.
- **Risk:** low.

**B0 — Calendar chunk grouping (v6).**
- **Files:** `vite.config.ts` only.
- **Scope:** make `react` / `react-dom` resolve to `vendor-react` and keep FullCalendar + Preact in `vendor-calendar`. First reproduce why `react` lands in `vendor-calendar` (§5.1) under rolldown.
- **Preserve:** all behaviour.
- **Accept:**
  - FullCalendar absent from the entry's static closure and from `index.html` preloads;
  - startup JS drops by the calendar share (measure);
  - app smoke (login, dashboard, Calendar, Attendance) passes;
  - `visual:check` passes.
- **Risk:** the chunk graph changes for other vendors. Mitigation: compare chunk lists before and after; revert if anything else moves unexpectedly.

**W2 — Workspace event builder (behaviour-identical).**
- **Files:** new `workspace-events.ts` (+ test), `workspace-event-type.ts`; `CustomCalendar.tsx`.
- **Scope:** `buildWorkspaceEvents()`, typed `extendedProps`, enum.
- **Why:** pins event output with tests before the engine swap.
- **Accept:** no visual diff.
- **Tests:** unit tests pinning output (active/inactive/external, own-date dedupe, weekend rows filed as weekly offs, under-1-year anniversaries dropped, filter keys).

**F1 — v7 spike (throw-away, not merged).**
- **Scope:** run the §7.1 matrix.
- **Packages:** installed on the spike branch only.
- **Output:** a matrix with evidence per ID, the §5.3 numbers, and a go/no-go per downstream chunk.

**F2 — Foundation + Workspace on v7.**
- **Files:** `package.json`, `pnpm-lock.yaml`, `vite.config.ts`, new `FullCalendarBase.tsx` + story, `ds/styles/components.css` (palette block), `CustomCalendar.tsx` (v7 renames), `CustomCalendar.premium.css` (`.fc` section removed), Metronic SCSS imports + `_full-calendar.scss` deleted.
- **Packages:** `@fullcalendar/react` 6→7.1.5; add `temporal-polyfill`; remove `@fullcalendar/core`, `daygrid`, `timegrid`, `interaction`, `multimonth`, `bootstrap`.
- **Preserve:** all of §2.1.
- **Accept:**
  - §5.3 rules 1–2;
  - design-approved light diff, new dark snapshots;
  - P6 = 0;
  - W2 tests unchanged;
  - manual checklist.
- **Tests:** unit (W2), Storybook play + a11y, visual.
- **Risk:** medium; v6 and v7 can't coexist, so the engine swap and restyle are one PR. **Rollback:** revert, packages included.

**W3 — Workspace correctness.**
- **Scope:** recurring dates in the visible range; holidays for each year in range; 31 Dec weekly off; working days left from the branch week; Today / Upcoming / Overview cards on a today-anchored set.
- **Tests:** updated W2 tests + cross-year and branch-week cases.
- **Risk:** intended behaviour change.

**W4 — Workspace data and render.**
- **Scope:** `useWorkspaceCalendarData` (React Query, parallel; rosters `staleTime` 5 min, configs 0; holidays and contacts keyed by year; invalidate on holiday create); memoised events and render hooks.
- **Accept:** P3, P4.
- **Tests:** hook test; Profiler numbers.

**W5 — Workspace accessibility.**
- **Scope:** `useFocusTrap` on the mobile sheet; focus returns on close; verify the keyboard day path.
- **Accept:** Playwright keyboard test at phone width; axe clean.

**W6 — PD-gated data fixes**, one PR each: PD5, PD3, PD4.

**M1 — Meetings Month on FullCalendarBase** (needs A6–A8).
- **Files:** `MeetingsList.tsx` only.
- **Scope:**
  - lazy-import `FullCalendarBase`; remove the hand grid and DnD handlers (`:2861-3000`);
  - month bar → `PeriodNavigator`;
  - events from `byDay`; washes per A6; `dayCellTopContent` day button + `HalfPill`s; chip `eventContent`;
  - `moreLinkClick` → day dialog; per-event `editable`; off on phones and read-only;
  - `eventDrop` → existing `rescheduleTo` / `handleReschedule` + `revert()` on failure.
- **Preserve:** §2.2 for all three rendering consumers.
- **Accept:**
  - same `updateMeeting` payload;
  - read-only pages can't drag;
  - stats, legend, dialog and phone agenda identical;
  - helper importers don't fetch the calendar chunk (route script).
- **Tests:** existing `meetingHalves`/`meetingToday` unit tests; Storybook story (AM/PM, wash, overflow, read-only) with a drag play test asserting the payload; visual on 5 routes.
- **Rollback:** revert.

**M2 — Meetings Week/Day** (only if PD2): `timeGridWeek`/`timeGridDay` in the layout switch; `eventDrop`/`eventResize` → `handleReschedule`; tablet and up.

**A1 — Attendance on FullCalendarBase** (needs A9–A11 + gate G).
- **Files:** `AttendanceCalendarPanel.tsx`, `DayCell.tsx` (context type off `MonthGrid`); conditional `useCalendarDayKeyboard.ts`.
- **Scope:** `MonthGrid` → `FullCalendarBase` (`dayGridMonth`); full-cell button wrapping `DayCell`; `PeriodNavigator` + Today; `datesSet` → existing `onMonthChange`.
- **Accept:** gate G.
- **Tests:** Storybook story (every status, modifier, filter) with keyboard, tooltip and open-panel play tests; visual.
- **Rollback:** revert; `MonthGrid` remains until X1.

**L1 — Apply Leave on FullCalendarBase** (last; needs A9–A11 + gate G).
- **Files:** `LeaveCalendar.tsx`, `ApplyLeave.tsx` (lazy import only).
- **Scope:** grid → `FullCalendarBase`; `st` paint moved unchanged into the cell renderer; `pick`, tooltip, legend and chips unchanged; keyboard reuses A1's hook if one was created.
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
  15. keyboard + per-day `aria-label`.
- **Accept:** gate G including this list.
- **Tests:** play tests for items 1–7, 12, 15; visual of the My Leaves dialog state; manual leave flow through submit, including admin-on-behalf from `EmployeesAttendanceView`.
- **Rollback:** revert.

**X1 — Cleanup** (one release after A1 / L1 ship): delete `MonthGrid.tsx` + export and the dead grid code. **Accept:** no importer.

**D1 — Docs** (§6, calendar entries only).

**Order:** W0 → W1 → B0 → W2 → **F1** → (approval per §7.1) → F2 → {W3, W4, W5, W6} ∥ M1 → (M2) → A1 → L1 → X1 → D1.

---

## 9. Risks and decisions

| Risk | Mitigation |
|---|---|
| B0 changes other vendor chunks | Before/after chunk list; smoke + visual; revert |
| Bootstrap or Metronic rules hit FullCalendar or our day buttons | F1 A5 / A9; packaged theme uses opaque classes |
| F2 restyle is visible | Design approval; dark mode is the payoff |
| Gate G fails for Attendance or Apply Leave | Keep the existing component; nothing partial merges |
| Apply Leave regression in a business-critical flow | Last in order; 15-point list; revertible; old grid kept until X1 |
| Visual tests depend on live data | Same-day rule |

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
10. **PD12:** do you approve the §5.3 budget **rule** (numbers filled in by B0 and F1)?
11. **PD13:** can `PeriodNavigator` click-to-jump replace the attendance year arrows?

**Flagged, outside this plan:** the app preloads 290 JS files (3.0 MB gzip entry closure, §5.1). It deserves its own investigation.

---

## Recommended first chunk

**W0 + W1.**
- **W0:** visual baselines for all four calendars plus the recorded §5 numbers.
- **W1:** workspace dead-code removal. It leaves packages, build config, CSS and in-use FullCalendar options alone, so it cannot affect F1.

Then **B0**, a measured startup win for every page (FullCalendar out of the initial load), then W2, then **F1**.
