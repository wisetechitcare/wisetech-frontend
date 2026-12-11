# F1 spike report: FullCalendar v7 (plan Rev4 §7.1)

Throw-away branch `spike/f1-fullcalendar-v7`, cut from B0 (`eee010e3`). Never merged. Run on 2026-12-10.

> **Historical record.** Current decisions and phases are in `docs/CALENDAR_ARCHITECTURE_AUDIT.md` (§0) and
> `docs/CALENDAR_IMPLEMENTATION_PLAN.md` (§11 maps the Revision 4 names used below).

- **Installed (spike only):** `@fullcalendar/react@7.1.5` (brings `@fullcalendar/core` and `@full-ui/headless-calendar` 7.1.5) and
  `temporal-polyfill@1.0.9`. All seven v6 packages were removed. The pnpm supply-chain policy refused nothing.
- **Ported:** `src/app/pages/employee/CustomCalendar.tsx` (the workspace grid).
- **Palette:** a `[data-slot="full-calendar"]` block in `src/ds/styles/components.css`, built from raw kit tokens only. No packaged
  palette is imported.
- **Prototypes:** `src/storybook/spike/FullCalendarV7Spike.stories.tsx`, 12 stories with play tests. The Storybook vitest project
  passes 12/12.
- **Evidence:** `scripts/f1-spike-matrix.mjs` (real mouse and keyboard on a static Storybook build) writes
  `docs/f1-spike/results.json` and the screenshots in `docs/f1-spike/`.

## Matrix

| ID | Result | Evidence | Artifact |
|---|---|---|---|
| A1 | **Proven** | `@fullcalendar/react/locales/en-gb` resolves in tsc and the build. The first column is Monday and the title reads "December 2026" | `Workspace` play |
| A2 | **Proven, with renames** | Every workspace option behaves as in v6. Renames applied: `dayCellClassNames`→`dayCellClass`, which must now return **one string** (arrays are a type error); `dayCellContent`→`dayCellTopContent`; `multiMonthMinWidth`→`singleMonthMinWidth`; `event.backgroundColor`→`event.color`; `EventContentArg`→`EventDisplayInfo`. Event `textColor`/`borderColor` inputs are ignored (`contrastColor` replaces them; W2/F2). Observed: `fixedWeekCount={false}` gives 5 week rows; `dayMaxEvents` gives "+N more" with `height="auto"`; a click logs `select` and `dateClick`; a drag across days logs `select 2026-12-07..2026-12-11`; the year view has 2 columns at 1280 px | `Workspace` play; `results.json` `a2WorkspaceOptions` |
| A3 | **Proven** | `ref.getApi()` drives `PeriodNavigator`. Next→"January 2027", `gotoDate`→"March 2027", `changeView('multiMonthYear')` renders the year. Title comes from `datesSet` | `Workspace` play |
| A4 | **Proven in Storybook. App half Incomplete: needs a logged-in session** | Forma's `theme.css` reads 18 `--fc-forma-*` variables: 16 come from our block and 2 are internal ones it sets itself. Its hard-coded colours are print-only plus neutral shadows. Every computed colour on every `.fc-*` element resolves to a kit token, except event-derived tints (the event's data colour, or `--primary` via `--fc-forma-event`, mixed with `--card`) and background events at 15 %. axe `color-contrast` 0 in Workspace and Meetings, light and dark. Dark follows `.dark` (`--card` goes from `oklch(1 0 0)` to `oklch(0.225 0.045 255)`). **Visual change for design approval:** block events are a tint with a coloured left edge, not v6's solid fill | `workspace-light/dark.png`, `meetings-light/dark.png`, `results.json` `a4Palette` |
| A5 | **Incomplete: needs a logged-in session on the real Calendar page** | Not attempted: no credentials, and auth must not be bypassed. To watch for there: the dev-mode Storybook run logs `ResizeObserver loop completed with undelivered notifications` about 20 times. The static build logs 0 page errors | — |
| A6 | **Proven** (washes) | Background events paint the 12-03, 12-04 and 12-08 washes. Hit-testing the centre of the AM pill lands on the pill, not the wash. Chips sit above the washes. Light and dark both checked. See **finding T** for today's cell | `MeetingsMonthDrag` play, `meetings-light/dark.png` |
| A7 | **Proven** | Real-mouse drops in Europe/London. `eventDrop` → `info.revert()` → the `rescheduleTo` copy. In every case the drop day equals the target cell, the local clock time and duration are kept, and the chip reverts. See the A7 table below. Note: the overnight meeting renders as one bar across 10–11, while today's grid shows it on its start day only; grabbing the bar's second day would shift the drop day by one (documented `nextDayThreshold` is the M1 lever) | `results.json` `a7Drags` |
| A8 | **Proven, with one deviation to approve** | Drag is possible exactly where it is today: Meetings and ProjectMeetings+Write at 1280 and 768 px. It is never possible for cancelled or not-manageable meetings, ProjectMeetings without Write, ShowEmployeeDetailsToggle, or at ≤ 600 px; only `morning` drops were logged, and only where allowed. In-month "+more" opens **our** dialog with no FullCalendar popover and the view unchanged. **Deviation:** "+more" on an adjacent-month day (2027-01-02) opens our dialog **and** moves to January 2027, because `moreLinkClick` has no "none" action (a returned string calls `zoomTo`). Today's grid does not navigate | `results.json` `a8DragRules`, `a8MoreLinks`; `MeetingsMonthDrag` play |
| A9 | **Failed** | (1) FullCalendar renders `dayCellTopContent` inside `aria-hidden="true"` unless `navLinks` is on (`chunks/2e5357d6.js` L1053–1056), so our buttons fail axe `aria-hidden-focus` ×42. (2) The top wrapper is `position: relative !important` (`skeleton.css`), so `dayCellClass="relative"` cannot make the cell the containing block: the button covers 18–55 % of the cell (1440→360 px; 39–64 % in a modal) and only 2–3 of 5 points in the cell hit it. (3) The documented alternative (`navLinks` + `navLinkDayClick` + `dayCellTopInnerClass`) passes axe, but the control is FullCalendar's `role="link"` with `tabindex="0"` on all 42 days (14–50 % coverage). Today's attendance and leave grids have a single roving tab stop. Fixing any of the three needs DOM mutation or `.fc-*` overrides: no-go. **Consequence applied:** A1 and L1 keep the existing grids | `DayButtons`, `DayButtonsInModal`, `DayLinks` plays; `day-*.png`; `results.json` `a9Coverage`, `axe` |
| A10 | **Failed** | **What FullCalendar does:** day cells are `role="cell"` and not focusable. With `navLinks`, each day is a tab stop with Enter/Space only; ArrowRight leaves focus in place. Tab stops counted: Workspace 8 (events), Meetings 54 (42 days + events), `DayLinks` 42. **Our §7.2 prototype** works: arrows ±1/±7, Home/End, PageDown through `gotoDate` with focus after `datesSet`, and Enter all pass in the play test. It only works on buttons inside FullCalendar's `aria-hidden` subtree (A9), so it cannot ship without breaking a no-go rule. **Consequence:** keep the existing grids | `DayButtons` play; `results.json` `a10Keyboard` |
| A11 | **Incomplete: needs a person with NVDA + Chrome and VoiceOver (macOS, iOS)** | Moot for A1 and L1, which A9 already blocks. Automated signal: the `aria-hidden-focus` finding means screen readers would not get our day buttons | — |
| A12 | **Proven** | §5.3 rules 1–3 pass (numbers below). Practical profile: a month change in the static Storybook (headless Chromium) has a median of 105 ms over 6 runs. A React Profiler comparison with W0 (P4/P5) needs the logged-in page | `results.json` `a12Render` |
| A13 | **Proven** | `pnpm build` (tsc + vite, 7 m 52 s) ✓ · `pnpm build-storybook` ✓ · `pnpm type-check` ✓ · `NODE_OPTIONS=--no-webstorage pnpm test` 202 files, 1779 tests ✓ · spike stories in the Storybook vitest project 12/12 ✓ | logs not committed |
| A14 | **Incomplete: needs a real iPad (Safari) and Android tablet (Chrome)** | Emulation does not count. The v7 option names exist in the types: `longPressDelay`, `eventLongPressDelay`, `selectLongPressDelay` | — |

### A7 drops (Europe/London)

| Fixture | From | Dropped on | Logged local result |
|---|---|---|---|
| morning | 12-08 09:00–10:00 | 12-22 | 2026-12-22 09:00→10:00 |
| afternoon | 12-08 15:30–16:15 | 12-23 | 2026-12-23 15:30→16:15 |
| multi-hour | 12-09 10:00–14:00 | 12-24 | 2026-12-24 10:00→14:00 |
| overnight | 12-10 22:00 → 12-11 01:00 | 12-29 | 2026-12-29 22:00 → 12-30 01:00 |
| DST | 2027-03-27 09:00–10:00 (GMT) | 2027-03-29 (BST) | 2027-03-29 09:00→10:00 (08:00Z) |

### Finding T: Forma's today marker versus top-content pills (blocks M1 as designed)

When the top text equals the day number, Forma sizes today's number as a fixed 24 px circle (`themes/forma/index.js` L181–186,
`.fc-forma-ilz { width: 24px }`). Top content that is wider than the number, such as the meeting AM/PM pills, overflows into the
previous cell and clips the circle. The evidence:

- screenshot: `meetings-today-with-pills.png`;
- the `MeetingsTodayWithPills` story asserts a width of 24 and `scrollWidth > 24`;
- axe `color-contrast` failed at 1.04 in light and 1.11 in dark before `now` was pinned.

No documented hook changes this without overriding `.fc-forma-*`, which is a no-go. M1 needs a decision before it starts.

## §5.3 numbers

`ANALYZE=1 pnpm build`, then `pnpm measure:routes`, on the spike.

- **Rule 1, startup:** **pass.**
  - `Calendar-CqaM2G8-.js`: in entry closure *no*, preloaded *no*, static importers 0.
  - An extra check that also covers `@full-ui/headless-calendar`: no calendar file is preloaded. Every FullCalendar,
    headless-calendar and temporal-polyfill module is in the Calendar chunk only.
  - Entry closure: 298 files, 2839.2 KB (B0: 2839.6 KB).
- **Rule 2, calendar chunk:** **pass.**
  - v6 calendar code = 86.9 (B0 Calendar chunk) − 20.1 (the Calendar chunk without FullCalendar, W1) = **66.8 KB**.
  - Budget = 66.8 + 20 = **86.8 KB**.
  - v7 calendar code = 91.8 (spike Calendar chunk) − 20.1 = **71.7 KB**. The spike edits to `CustomCalendar` move the 20.1 KB share by
    about 0.1 KB.
  - 71.7 ≤ 86.8: that is +4.9 KB over v6, with 15.1 KB of headroom. The total includes the Forma theme plugin.
  - Module shares, which do not add up: `@fullcalendar/react` 98.2, `temporal-polyfill` 12.4, `@full-ui/headless-calendar` 6.2.
  - CSS: `Calendar-DBQYCDC9.css` 8.2 KB gzip (skeleton + Forma), lazy, not in `index.html`.
- **Rule 3, routes:** **pass.** Own KB is unchanged against §5.2: MeetingsMain 29.3, EntityDetailPage 58.1, ContactMainToggle 4.7,
  ShowEmployeeDetailsToggle 15.2, PersonalAttendanceView 4.4, EmployeesAttendanceView 31.1, Approvals 10.1, ApplyLeave 22.3,
  MeetingsList 14.4, AttendanceCalendarNext 6.7.
- **For F2:** the `CALENDAR_MODULE` pattern in `scripts/measure-route-chunks.mjs` does not match `@full-ui/headless-calendar`, which is
  a v7 dependency. F2 should add it.

## Approvals (plan §7.1)

| Chunk | Needs | Verdict |
|---|---|---|
| **F2** | A1–A5, A12, A13, A14 (Workspace) | **No-go for now.** A1–A3, A12 and A13 are proven, and A4 is proven in Storybook. Still open: the A4 app half and A5 (a logged-in session), and A14 Workspace (real tablets) |
| **M1** | A6–A8, A14 (Meetings), F2 merged | **No-go.** A6 and A7 are proven. A8 is proven but its adjacent-month "+more" navigation needs approval. Finding T needs a decision. A14 Meetings is incomplete, and F2 is not merged |
| **A1 / L1** | A9–A11, A14, gate G | **No-go (plan consequence).** A9 and A10 failed, so the existing `MonthGrid` and `LeaveCalendar` stay. Gate G is not reached |
