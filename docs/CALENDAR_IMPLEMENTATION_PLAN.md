# Calendar Implementation Plan

**Date:** 2026-12-11 · **Revision 5, corrected 2026-12-11 (for approval): Core Calendar first** · **Status:** Phase 1 in progress on the working
branch (uncommitted); the workspace is unchanged. Revision 4, with its full evidence tables, is this file at commit `1f2565dc`.

**The two official calendar documents:**

- **This plan** holds the execution: phases, requirements, responsibilities, acceptance criteria, dependencies and progress.
- **`docs/CALENDAR_ARCHITECTURE_AUDIT.md`** (_Audit §n_) holds the architecture: what exists, the findings, the decisions with their
  rationale (_Audit AD1–AD12_), the scope, and the F1 evidence (`docs/F1_SPIKE_REPORT.md`).

Neither repeats the other. Supporting documents, such as `COMPONENT_USAGE.md`, `KitMap.mdx`, `PROJECT-INVENTORY.md`,
`FUTURE_ENHANCEMENTS.md` and the Storybook docs, are updated by the phases below when the work requires it. They keep their own purpose
and carry no calendar planning.

**Tags.** **[V]** verified in code · **[M]** measured in a production build · **[E]** official FullCalendar docs, npm or package types ·
**[PD]** product/design decision. Paths are relative to `src/` unless they start with `docs/` or `scripts/`, or name a root file. Code is
referred to by name; sizes are as of `1f2565dc`.

**Direction (2026-12-11):** first build one shared FullCalendar v7 component, the **Core Calendar**. Prove it in Storybook, then move the
workspace calendar onto it. After that, decide with evidence which other calendars should use it. FullCalendar stays the engine. Each
feature keeps its own data, rules, permissions and interactions.

**Date entry is never edited by any phase** (scope: Audit §0.1, AD12). That covers:

- the date-entry fields and the kit engine (`ds/ui/calendar.tsx`, `date-picker.tsx`, `date-field.tsx`);
- their stories, usage-doc entries and inventory entries;
- the date-entry guard `ds/consistency.test.ts`, which `EventCalendar` passes unchanged.

The toolbar's `PeriodNavigator` embeds the date-entry `Calendar` and is used as is, so if `EventCalendar` seems to need a change to it, stop and ask.

---

## 1. Why Revision 5

Revision 4 put 13 chunks, a 14-item proof matrix, a separate approval round and gated migrations of all four calendars around the shared
component, and that component was an 80-line wrapper of defaults. Revision 5 keeps the engine and changes the order of work:

- **The shared component comes first, and it is complete.** It owns what every FullCalendar screen needs: engine, theme, toolbar,
  responsive views and accessibility. Defaults alone are not enough.
- **No more spikes and no proof stage.** F1 (2026-12-10) already answered the technical questions. Its open items (app shell, tablets,
  screen readers) become checks in the phase that naturally exercises them.
- **Only the workspace is planned in detail.** The other calendars are evaluated once the workspace runs on the Core Calendar. F1 already
  showed that Attendance and Apply Leave cannot use FullCalendar without breaking accessibility rules, so they are not scheduled (§8).
- **v6 and v7 side by side (Audit AD7, revised 2026-12-11).** v6 and v7 share the npm name `@fullcalendar/react`, but an npm alias
  installs both: v7 is `@fullcalendar/react`, used only by `EventCalendar`, and the workspace keeps v6 as `@fullcalendar/react-v6`
  (6.1.20) with its v6 CSS until Phase 3 ports it. Phase 1 therefore leaves the workspace look and behaviour unchanged; its only
  workspace edit is that import line. **Phases 1–3 are still reviewed as separate PRs and released together** (§2).

---

## 2. Sequence

```
Done:    W0 baselines · W1 dead code · B0 chunk fix · W2 split + builder · F1 spike      (kept, §11)
Phase 1  Core Calendar on v7 (workspace stays on v6, aliased)   ─┐
Phase 2  Storybook validation, design and a11y sign-off          ├─ released together
Phase 3  Workspace integration (finish, UI, data, checks)       ─┘
Phase 4  Evaluate Meetings, Attendance, Apply Leave → one decision each
Phase 5  Cleanup of replaced and dead code
```

**Release model (settled 2026-12-11):**

- Phases 1, 2 and 3 are separate PRs. Each is reviewed on its own and passes the standard gate (§10).
- They merge into the calendar working branch, not into a branch that releases to users.
- That branch is released once, after Phase 3 is accepted.

Phase 1 changes no screen users see (nothing in the app renders `EventCalendar` yet); Phase 3 does, so the release waits for its
checks and the design approval. The working
branch today is `revamp/mustafa/fullcalendar-revamp-all` (to confirm, §13).

**Prerequisite (a person; does not block starting Phase 1):** `pnpm visual:login`, then `pnpm visual:baseline` on the current v6 build.
These baselines are the "before" image for every visual check below. They are W0's unfinished part.

| Phase | Delivers                                                                                   | Exit                                                                                                 |
| ----- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| 1     | `EventCalendar` (registry Monarch) on v7; the workspace unchanged on v6 via the `@fullcalendar/react-v6` alias | Standard gate; budget rules 1–2; workspace unchanged                                 |
| 2     | Stories with play tests; usage docs                                                        | Design sign-off (look, PD6); a11y addon 0 violations (including `aria-hidden-focus`); screen-reader pass |
| 3     | Workspace complete on the Core Calendar                                                    | Parity checklist; real-page and tablet checks; visual diff approved; `CustomCalendar.tsx` ≤ 600 lines → **release** |
| 4     | A decision per calendar; a Meetings chunk only if it is a go                               | Decision recorded in Audit §0.2 (AD9–AD11)                                                           |
| 5     | Dead and replaced code removed                                                             | No importers; gate green                                                                             |

---

## 3. The Core Calendar

**What and where:** `EventCalendar` in `src/ds/patterns/event-calendar.tsx`, with `event-calendar.stories.tsx` beside it (Storybook
`Components/Calendar/Event Calendar`, the only entry under `Components/Calendar`; the date-entry pickers keep their
`Forms/Date & Time` stories). The location, responsibilities and theme are architecture
decisions with their rationale in Audit AD1–AD6.
This section lists what the component must do.

**Owns** (what every FullCalendar screen needs):

| Area                       | Detail                                                                                                                                                                                                                                       |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Engine                     | FullCalendar v7 with the plugins its views need: `dayGrid` (Month), `timeGrid` (Week and Day, with a time axis; PD7), `multiMonth` (Year), `interaction` (click, select, drag) |
| Defaults (each overridable) | `locale` en-gb; `firstDay` Monday (= `APP_WEEK_START`; ds keeps its own constant, as `ds/ui/calendar.tsx` does); `height="auto"`; `dayMaxEvents` ("+N more", which opens the day dialog); `fixedWeekCount={false}`, except Year, where every month keeps six rows so the months line up; times follow the user's hour cycle |
| Toolbar                    | The registry toolbar (`ds/patterns/event-calendar-toolbar.tsx`) built from kit parts, as the live workspace toolbar: kit `ToggleList` tabs for the views at the start (Day, Week, Month, Year; shown when there is more than one; Month opens first); at the end the kit `PeriodNavigator`, used as is (‹ › step by the view's unit; the label is the view title, "7 – 13 Dec 2026" for a week, and opens the kit picker at day / month / year granularity), then the `actions` slot (+ New). No Today button |
| "+more"                    | Opens `ds/patterns/event-calendar-day-dialog.tsx`: the kit `FormDialog` (read-only, one Close button) listing the day's events as kit `ItemCard` rows (its `onClick` now also passes the click event, a type-only widening). A row closes the dialog and calls the page's `eventClick`. Each row leads with the page's `eventIcon`, else a dot in the event's colour |
| Icons                      | `eventIcon(event, size)`: an event's leading visual (a person's photo as the kit `SmartAvatar` at `size` px, a category icon), 16 px in its Badge (not in a phone-width cell, where the title gets the room) and 32 px in the "+more" dialog; inside an event it takes the label's colour. `dayIcons(date)`: decorative icons at the end of a day cell's top row, with the date at its start (24 px, 16 px on narrow cells; several icons wrap onto a second line), e.g. a cake on a birthday and a tent (`TentTree`) on a weekly off; not in Year. They sit in FullCalendar's `aria-hidden` top content, so they stay decorative (AD5) |
| Theme                      | The official FullCalendar shadcn registry, **Monarch** flavor, on our tokens (Audit AD4): `ds/patterns/event-calendar-views.tsx` sets FullCalendar's class-name options on shadcn tokens, plus `skeleton.css`. The root carries `data-slot="event-calendar"`, so the kit's Bootstrap exemption covers the whole grid; nothing renders outside it. The views file's arbitrary values are named utilities in `ds/styles/components.css`; time-axis event text is black or white by the fill's lightness (`text-event-contrast`). Radii follow Maia: the frame and Year-view months are `rounded-2xl` (as Card), events are pills, time-grid blocks `rounded-lg`. Light and dark follow `.dark`. Today: a solid primary circle on the date, and a primary border with a `bg-primary/5` tint on its cell (Month) or column (Week, Day) (PD6). A day-row event (Month, Year, the all-day row) is the kit `Badge` as its docs show it (Custom Colour): the event's colour, a white label, its own width (a multi-day event spans its days), inset from the cell edges; a timed event shows a dot, not its time. Times show only on the Week and Day time axis, whose events stay `rounded-lg` blocks. On phones Month rows are taller (`aspectRatio` 0.7, against FullCalendar's 1.35) so a day keeps an event and its "+N" inside the cell |
| Responsive                 | Uses the existing `useIsMobile` (`ds/hooks/use-mobile.ts`, below 768 px): Year view goes from 2 columns to 1, `singleMonthMinWidth` narrows, the toolbar wraps. This code moves out of `CustomCalendar.tsx` |
| Accessibility              | Events are focusable where they are clickable (FullCalendar does this when `eventClick` is set); toolbar controls are labelled; focus is visible in kit tokens. **`dayCellTopContent` is decorative only: no buttons, links or other focusable elements, because FullCalendar renders it inside `aria-hidden` (Audit AD5, F1 A9).** No `.fc-*` overrides, no `!important`, no DOM mutation of FullCalendar elements (AD6) |
| Access                     | `ref` to FullCalendar for `getApi()`                                                                                                                                                                                                         |

**Props:** every FullCalendar option passes through and wins over the defaults. The component adds only `availableViews` (which tabs
show) and `actions`. A consumer's `datesSet` runs after the internal handler that sets the title. Exact names are settled in the PR; the
shape stays this small.

**Feature-owned, never in the Core Calendar:**

- data fetching and caching;
- turning API rows into events (`workspace-events.ts`);
- event types, colours, legend and filters (`workspace-event-type.ts`); admin-configured colours stay data;
- the `eventContent` and `dayCellTopContent` renderers. Top content stays decorative (AD5); day-level actions use `dateClick` / `select`,
  events, a side panel, or `navLinks` + `navLinkDayClick`;
- the handlers (`select`, `dateClick`, `eventClick`, `eventDrop`) and their permission checks;
- the side panel, cards, dialogs and page title.

**Not created:**

- per-page wrappers;
- a calendar context or provider;
- a config registry or factory;
- feature flags inside the component;
- a new hook (`useIsMobile` is reused);
- a new CSS file;
- the registry's demo block and scheduler items (Audit AD4);
- the headless library's API;
- the `list` plugin.

---

## 4. Project guidelines (apply to every phase)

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
11. Verify that every change follows the applicable project documentation before marking a phase complete.

**Priority:** this plan defines WHAT needs to be done. `AGENTS.md` and the relevant project documentation define HOW it must be
implemented. Both must be followed throughout every phase.

---

## 5. Phase 1: build the Core Calendar (first development task)

**Files:**

- `package.json` and `pnpm-lock.yaml`:
  - `@fullcalendar/react` goes from 6.1.20 to 7.1.5 (it brings its own `@fullcalendar/core` 7 and `@full-ui/headless-calendar`, F1);
  - add `temporal-polyfill`, its required peer;
  - the workspace's v6 stays, pinned at 6.1.20: `@fullcalendar/react-v6` (`npm:@fullcalendar/react@6.1.20`) plus `core`, `daygrid`,
    `interaction` and `multimonth`. Phase 3 removes them;
  - remove the unused v6 `timegrid` and `bootstrap` (no importer).
- **New**, from the registry's Monarch flavor (§3, Audit AD4): `src/ds/patterns/event-calendar.tsx`,
  `event-calendar-toolbar.tsx`, `event-calendar-day-dialog.tsx` and `event-calendar-views.tsx` (all in `ds/patterns`: the views file is the
  pattern's private theme, not a standalone `ds/ui` primitive), and the view names as an enum in `src/ds/lib/event-calendar-view.ts`; plus
  `event-calendar.stories.tsx` with smoke stories only (the full set is Phase 2). The registry's icons file and its popover and `list`
  styling are not kept: the kit dialog replaces the popover, and `list` is not used.
- **Removed:** `src/ds/ui/calendar.stories.tsx` (the old `Components/Calendar` date-entry stories, which duplicated the
  `Forms/Date & Time` ones; requested 2026-12-11). The date-entry components and their `Forms/Date & Time` stories are unchanged.
- `src/ds/styles/components.css`: the event-calendar block (the named utilities that replace the views
  file's arbitrary values).
- `CustomCalendar.tsx`: only its `FullCalendar` import moves to `@fullcalendar/react-v6`. Nothing else in the workspace changes.
- `scripts/measure-route-chunks.mjs`: add `@full-ui/headless-calendar` to the calendar-module pattern (F1 finding) when a route first
  loads v7, so the startup check covers it.
- `vite.config.ts`: no change (B0 removed the calendar chunk group).

**Deferred to Phase 3 (revised 2026-12-11; the user asked that no app page use `EventCalendar` yet):**

- the workspace port onto `EventCalendar`:
  - render `<EventCalendar>` in place of `<FullCalendar>`;
  - apply F1's renames (A2):
    - `dayCellClassNames` → `dayCellClass`, which now returns one string;
    - `dayCellContent` → `dayCellTopContent`;
    - `multiMonthMinWidth` → `singleMonthMinWidth`;
    - event `backgroundColor` → `color`;
    - `textColor` / `borderColor` → `contrastColor`;
    - `EventContentArg` → `EventDisplayInfo`;
  - drop the page's own view tabs, navigator and year-column code in favour of the Core Calendar's toolbar. The filter and New buttons
    pass in as `actions`;
  - for the Monarch look (requested 2026-12-11): Week and Day become `timeGrid`; the event content drops its own tinted pill and dot
    (the kit draws the fill and the dot) and keeps the avatar, time and title; the category icons (`WORKSPACE_EVENT_META`) are Lucide,
    which replaces the configured `KTIcon` / image day badges: through `dayIcons`, every all-day category on a day (birthdays,
    anniversaries, holidays, weekly offs) shows its icon once, in its colour, whatever "Configure …" picks; events keep the person's
    photo, and "+more" rows show the photo, else the category icon;
  - nothing else changes;
- **remove the v6-only CSS.** It targets v6 class names, and v7's are opaque, so it can only collide; it also forces white cells in dark
  mode. That means the Metronic `_fullcalendar.scss` and `pages/employees/_full-calendar.scss` with their imports, and the `.fc` rules in
  `CustomCalendar.premium.css`;
- remove the `@fullcalendar/react-v6` alias and the v6 packages.

**Accept:**

- the standard gate (§10). The new file is clean on every lint rule, and no lint baseline grows;
- W2's builder tests unchanged;
- `pnpm build` and `pnpm build-storybook` green (F1's A13 check, re-run on the real code);
- budget rules 1–2 (§10), checked with `pnpm measure:routes`;
- the workspace unchanged: same v6 look and behaviour (its only diff is the aliased import).

**Risk:** low. The workspace keeps its v6 engine and CSS. **Rollback:** revert the PR, packages included. **Merges into** the calendar
working branch only (§2).

---

## 6. Phase 2: Storybook validation

Phase 2 can share Phase 1's PR. It is listed separately because its exit is a sign-off.

- **Stories** (fixture-driven; kit `Avatar` and `Button` only; reuse F1's fixtures):
  - Month, dense enough to show "+N more";
  - Week, Day and Year;
  - all-day, timed and multi-day events;
  - many colours, including admin-style custom ones;
  - an empty month;
  - `actions`;
  - a custom `eventContent` and a custom `dayCellTopContent` (the extension points). The top-content example is decorative (AD5);
  - selectable;
  - editable (drag).
- **Play tests:**
  - the view tabs switch the view and the title;
  - prev, next, Today and click-to-jump work;
  - Tab reaches the toolbar, then the events;
  - Enter on an event fires `eventClick`;
  - `dateClick` and `select` fire;
  - "+N more" opens the day dialog; Escape closes it and focus returns;
  - a drag logs the drop with the clock time kept.
- **Themes:** every story in light and dark, with axe `color-contrast` at 0.
- **Responsive:** at 360, 768, 1024 and 1440 px there is no horizontal scroll, Year shows 1 or 2 columns, and the toolbar wraps cleanly.
- **Accessibility:**
  - a11y addon: 0 violations on every story. That includes `aria-hidden-focus`, which catches focusable content in day top content
    (F1 A9);
  - a keyboard-only pass;
  - a screen-reader pass by a person (NVDA + Chrome, VoiceOver + Safari) on Month and the day dialog.
- **Design sign-off:** the look in light and dark, on phone and desktop; the today marker (PD6); and Monarch's solid events with black or
  white text by fill (Audit AD4).
- **Must stay green:** `Components/Calendar/Event Calendar`, `Forms/Date & Time/*`, `Patterns/Period Navigator`, `Screens/Apply Leave`.
  Two failures already exist at `e70a8130` and must not get worse: `Date Picker Field > Range With Confirm` and
  `Date Picker Field > Plain Title`. (The third, `Calendar > Keyboard`, left with the removed `Components/Calendar` stories.)
- **Supporting docs** (they document the component, not the plan):
  - the component's Storybook docs page (from the story);
  - a `COMPONENT_USAGE.md` "Event Calendar" entry: use `EventCalendar` for event calendars. The date-picker entries stay as they are
    (**done 2026-12-11**);
  - a `KitMap.mdx` entry (**done 2026-12-11**);
  - the inventory's FullCalendar entry (calendar entries only). It needs approval; Phase 5 finishes the row.

---

## 7. Phase 3: workspace integration

- **Port first:** the workspace port, the v6 CSS removal and the v6 package removal deferred from Phase 1 (§5).
- **Finish the move:** delete the code the Core Calendar now owns: view state, title, pick value, and the resize listener for year
  columns. These stay in the workspace: `eventIcon` (the event Badge is the Core Calendar's), `dayIcons` (decorative, AD5), handlers,
  permissions, panel, cards, dialogs and filters.
- **UI:**
  - map the `.mrd` hex palette to kit tokens, so the panel, cards and toolbar follow light and dark. The page has no dark mode today
    (Audit §7.1 #6);
  - delete the `.mrd` rules that the Core Calendar or kit components now cover;
  - take category colours from `workspace-event-type.ts` wherever they are not admin-configured.
- **Data:** new `src/hooks/useWorkspaceCalendarData.ts` (+ test), following `useAttendanceCalendar`:
  - React Query with parallel requests;
  - rosters cached (`staleTime` 5 min), configs always fresh, holidays and contacts keyed by year;
  - invalidated when a holiday is created;
  - memoised events and a per-day map.

  There are two reasons for the hook. `CustomCalendar.tsx` is 862 lines (AGENTS.md: 600), and every year change refetches 20 requests
  (P3). If the file is still over 600 lines, a fifth file needs approval first.
- **Accessibility:**
  - the existing `useFocusTrap` on the mobile sheet;
  - focus returns when the sheet closes;
  - the keyboard day path through the panel's day stepper works.
- **Checks F1 could not run (they need a login):**
  - app shell (A5): no Bootstrap or Metronic rule wins on a calendar element; check sidebar collapse, tab switch, theme toggle and phone
    width;
  - dark mode in the app (A4, app half);
  - React Profiler against the v6 build (P4);
  - B0's logged-in smoke.
- **Touch (A14, workspace):**
  - devices: a real iPad (Safari) and a real Android tablet (Chrome), at 768 and 1024 px, portrait and landscape, side by side with the
    v6 build;
  - checks: long press selects, scrolling never selects, tapping an event works, tapping a day works;
  - a real-device cloud counts; emulation does not;
  - any difference needs PD14.

**Preserve (parity checklist):**

- filters, saved in `localStorage` `wt_calendar_hidden_cats`;
- the right panel: day timeline, the "Select Event Type" chooser (Holiday / Leave / Meeting) with its permission gates, Upcoming Events
  and filters;
- the summary cards and the admin birthday card;
- meeting chip → Meetings tab with the date;
- the mobile sheet;
- Year view going from 2 columns to 1 under 768 px;
- long-press select;
- every API contract.

**Accept:**

- the parity checklist;
- the standard gate and budget rules 1–3;
- `visual:check`: non-workspace screens unchanged (the SCSS removal is global); the workspace's light diff and new dark snapshots
  approved by design;
- P6: 0 v6 `.fc` rules in the built CSS;
- axe 0 on the page (`@axe-core/playwright`), including `aria-hidden-focus`;
- A4 (app half), A5 and A14 recorded in the PR;
- `CustomCalendar.tsx` ≤ 600 lines;
- P3 and P4 measured.

**Then the working branch with Phases 1–3 is released (§2).**

**Deferred to workspace follow-ups after release.** These are verified bugs and product calls, one PR each, and they do not block
Phase 4:

- **W3 correctness:**
  - birthdays and anniversaries built for the visible range (today they vanish from other years);
  - the 31 Dec weekly off;
  - working days left counted from the branch week;
  - cards anchored on today.

  Its tests extend W2's.
- **W6 data fixes** behind PD3, PD4 and PD5.
- **Generic event creation** (PD1).

---

## 8. Phase 4: evaluate reusability

Phase 4 starts once the workspace runs on the Core Calendar and is stable. Each calendar is evaluated on its own. The outcome is recorded
as an architecture decision in Audit §0.2 (AD9 to AD11, revised 2026-12-15). This section keeps
the evaluation inputs and the acceptance criteria for a go. No shared code is added for a calendar that is not migrating.

| Calendar                                                                       | Needs                                                                                                                                   | F1 evidence (2026-12-10)                                                                                                                                                                                                                                                                                                                                       | Starting position                                                                                                                                                                                       |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Meetings month** (`MeetingsList`, 3,244 lines; its Table layout stays `DataTable`) | Events with start and end; AM/PM availability pills; day washes; "+N more" into its own day dialog; drag-to-reschedule under today's rules; phone agenda | Proven: washes (A6); drag keeps the clock time and duration, DST included (A7); the drag rules hold (A8), with one deviation: "+more" on an adjacent-month day also changes the month. **Finding T:** Forma's fixed 24 px today circle clips next to the pills. Overnight meetings render on both days (`nextDayThreshold` is the lever to try). **A9 also applies here:** today each day is a `<button>` that opens the day dialog **[V]**, and in `dayCellTopContent` it would sit inside `aria-hidden` | **Feasible only with an AD5-compliant day entry; decide first:** the day-entry route (PD16), finding T (part of PD6), the "+more" deviation, how overnight meetings show, PD2 (Week/Day), PD8 (dark mode) and PD15 (split `MeetingsList` first) |
| **Attendance** (`MonthGrid` + `DayCell`)                                       | One state per day plus modifiers; a whole-cell button; one tab stop with arrows, Home/End, PageUp/PageDown                              | **A9 failed:** day top content is rendered inside `aria-hidden`; a button covers only 18–55 % of the cell; `navLinks` adds 42 tab stops. **A10 failed:** day cells have no keyboard support. Fixing either needs DOM mutation or `.fc-*` overrides                                                                                                                   | **No FullCalendar (AD10).** New calendar: `EmployeeAttendanceCalendar` on `CalendarMonthGrid`. The live screen keeps `MonthGrid` until it moves                                                                                                                      |
| **Apply Leave** (`LeaveCalendar` inside `ApplyLeave`)                          | Range pick with rules; disabled days with reasons; hover preview; 40 px cells in a modal; the same keyboard model                     | Same as Attendance                                                                                                                                                                                                                                                                                                                                             | **No FullCalendar (AD11).** New calendar: `ApplyLeaveCalendar` on `CalendarMonthGrid`. The live screen keeps `LeaveCalendar` until it moves                                                                                                        |

**2026-12-15:** the reusable calendar, `components/meetings/MeetingsCalendar`, is built on `EventCalendar` and documented in Storybook. No
screen uses it yet; switching the screens over is the chunk below. `EmployeeAttendanceCalendar` and `ApplyLeaveCalendar` are ready in
Storybook too, both on the common `CalendarMonthGrid`; moving their screens is a separate task that needs approval.

**If Meetings is a go**, it is one chunk, and Revision 4's M1 acceptance still applies:

- **Lazy import.** `MeetingsList` lazy-imports `EventCalendar`. `MeetingViewModal` puts `MeetingsList` in the startup closure **[M]**, so
  a static import would load the calendar on every page. The W0 script must show no calendar code in the entry.
- **Drag, exactly today's rules [V]:**
  - the grid is draggable only when `onReschedule` is given and the screen is wider than 600 px. So `Meetings` routes allow drag,
    `ProjectMeetings` allows it only with Write, and `ShowEmployeeDetailsToggle` never does;
  - each meeting is draggable only when `!isCancelled(m) && viewerCanManage(m)`;
  - a drop runs `info.revert()`, then `rescheduleTo(meeting, dropDay)`. That keeps the `viewerCanManage` re-check, the
    `MEETING_MANAGE_DENIED` dialog, the whole-day shift and the `{ startDate, endDate }` payload.
- **Day entry, per AD5:**
  - no focusable element inside `dayCellTopContent`;
  - the AM/PM pills stay decorative (they are `aria-hidden` today);
  - the day dialog opens through the route PD16 picks. The documented option is `navLinks` + `navLinkDayClick`, which F1 found passes
    axe and gives one tab stop per day, the same count as today.
- **Preserve:** the `splitHalves` AM/PM rule, lifecycle and timesheet colours, stats, legend, create on a half, phone agenda,
  `focusDate`, and the Calendar/Table switch.
- **Tests:**
  - the existing `meetingHalves` and `meetingToday` tests;
  - a story with play tests for the drag payload, Write and no-Write, the denied path, and keyboard day entry. axe must report 0,
    including `aria-hidden-focus`;
  - visual checks on the 5 meetings routes;
  - A14 drag on real tablets.

**The bar for any future Attendance or Apply Leave attempt** (Revision 4's gate G, kept so the evidence is not lost):

- no focusable element inside `dayCellTopContent` (AD5);
- no DOM mutation of FullCalendar elements;
- no `.fc-*` overrides and no `!important`;
- no second focus system;
- no duplicated visible-range, week-row or navigation logic;
- no patch or fork of the package;
- no accessibility regression.

Revision 4's keyboard rule let our own day buttons move focus between themselves. F1 showed that such buttons can only sit inside
FullCalendar's `aria-hidden` top content (A9). The rule therefore applies only if a FullCalendar release offers a documented, accessible
place for them.

Apply Leave must also keep its 15-point parity list (Revision 4 §8 L1): the tap rules, hover preview, disabled reasons, hints, bands and
caps, sandwich days, tones, today, view → edit, `small` mode, legend and chips, and the keyboard with per-day labels.

---

## 9. Phase 5: cleanup

Remove only code with a verified replacement or with no importer. Re-run the greps and `pnpm build` in the PR.

- **Workspace:** `.mrd` rules left unused after Phase 3, and the stale `CustomCalendar` entry on the legacy-UI lint baseline (regenerate;
  baselines only shrink).
- **No importers today [V]:**
  - `createCalendarEvent` and `archiveEvent` in `services/calendar.ts`. Their only callers were the removed modal and code that was
    commented out. `ICalendarEvent` in `models/calendar.ts` goes too, if nothing else then uses it;
  - `my-leaves/PersonalLeaves.tsx` and `my-leaves/Holidays.tsx` (0 importers on 2026-12-10).
- **Meetings**, only if Phase 4 migrated it: confirm that no hand-grid or HTML5-drag code is left.
- **The spike branch:** delete the local `spike/f1-fullcalendar-v7` once Phase 2 has taken its fixtures.
  `docs/F1_SPIKE_REPORT.md` and `docs/f1-spike/` stay as evidence.
- **Supporting docs:**
  - the inventory's Calendar / Date Picker row: the FullCalendar entry (`EventCalendar` and its consumers) and the Meetings grid, which
    is missing today. This needs approval and covers calendar entries only; the React Aria and kit-field entries stay as they are;
  - `FUTURE_ENHANCEMENTS.md`: update only the entries the shipped work changes; no calendar planning goes there.
- **Official docs:** this plan's progress, and Audit §0 wherever a phase changed a decision or a finding's status.
- **Not touched:** `MonthGrid` and `LeaveCalendar` (the live screens use them until they move to `CalendarMonthGrid`), date entry, `ds/ui/calendar.tsx`, and the picker stories.

---

## 10. Checks for every phase

- **Standard gate:** `pnpm type-check` · `pnpm lint` · `pnpm test` · `pnpm test-storybook` · `pnpm visual:check` (same-day baseline).
  "Integration" means Storybook play tests in a real browser, because FullCalendar does not run in jsdom. New files pass every lint rule,
  and baselines never grow.
- **Budget:** run `ANALYZE=1 pnpm run build:bundle`, then `pnpm measure:routes` (gzip level 9).
  1. **Startup:** no FullCalendar, `temporal-polyfill` or headless-calendar code in the entry's static closure or in the `index.html`
     preloads.
  2. **Calendar chunk:** v7 calendar code ≤ B0's v6 calendar code + 20 KB. That is 66.8 + 20 = **86.8 KB**; F1 measured **71.7 KB**
     **[M]**.
  3. **Routes:** each route's own JS grows by at most 5 % over the W0 numbers (Revision 4 §5.2). The calendar chunk loads only where a
     calendar renders.

  Also measured:
  - P3: workspace requests per year change, from 20 to ≤ 2;
  - P4: React Profiler against v6;
  - P6: 0 v6 `.fc` rules in the built CSS.
- **FullCalendar rules (Audit AD5, AD6), checked in every PR:**
  - no focusable element inside `dayCellTopContent`;
  - no DOM mutation of FullCalendar elements;
  - no `.fc-*` overrides and no `!important`;
  - no patch or fork of the package.
- **Date-entry guard (Audit AD12):** no diff touches date-entry files or `ds/consistency.test.ts`. Their stories stay green as listed in
  Phase 2.
- **Rollback:** each PR can be reverted on its own. Reverting Phase 1 includes the packages.

---

## 11. Revision 4 → Revision 5

| Revision 4 item                                                                     | Revision 5                                                                                                                                                                                                                                      | Reason                                                                                                                     |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| W0 baselines + measurement script                                                   | **Kept** (done, `e70a8130`). The visual baselines it could not take become the §2 prerequisite. Its separate tablet record is **dropped**: A14 compares side by side with the v6 build in Phase 3                                                 | No device was available to pre-record, and a side-by-side check gives the same protection                                  |
| W1 workspace dead code                                                              | **Kept** (done, `aa976831`)                                                                                                                                                                                                                      | —                                                                                                                          |
| B0 calendar chunk grouping                                                          | **Kept** (done, `eee010e3`). Its logged-in smoke moves to Phase 3                                                                                                                                                                                | Budget rule 1 depends on it                                                                                                |
| W2 split + event builder                                                            | **Kept** (done, `512332ad`, `41398618`). Its 18 tests are the workspace regression net. No further split except the Phase 3 data hook                                                                                                             | Already done; the 600-line limit is a project rule                                                                         |
| F1 v7 spike                                                                         | **Kept as evidence. No further spike.** Phases 1–2 reuse its renames and fixtures                                                                                                                                                              | It already answered the technical questions                                                                                |
| §7.1 proof matrix and the separate approval round after F1                          | **Removed as a stage.** The open items become phase checks: A13 re-run → Phase 1; A11 → Phase 2 (Core Calendar only); A4 app half and A5 → Phase 3; A14 → Phase 3 (workspace) and Phase 4 (meetings)                                                    | The extra approval round added a stop but no evidence                                                                      |
| `FullCalendarBase`, a defaults-only wrapper in `components/common`                  | **Replaced** by `EventCalendar` in `ds/patterns`, which also owns the toolbar, the responsive views and the theme                                                                                                                                | A defaults wrapper left each page to rebuild the same toolbar and year-view code; design-system code lives in `src/ds`     |
| Shared defaults Revision 4 removed (`fixedWeekCount`, `dayMaxEvents`, `eventDisplay`) | **Restored**, each overridable                                                                                                                                                                                                                  | They were removed because Attendance needs six-week months, and Attendance is no longer migrating                          |
| F2 foundation + workspace on v7                                                     | **Split** into Phase 1 (packages, component, theme; the workspace stays on v6 via an npm alias) and Phase 3 (port, v6 CSS removal, finish, real-page checks, design approval) | Core first; the alias (AD7, revised 2026-12-11) lets the workspace wait for Phase 3                                        |
| W3 workspace correctness                                                            | **Deferred** to the first workspace PR after release                                                                                                                                                                                            | An intended behaviour change, best reviewed apart from the engine swap                                                     |
| W4 data hook                                                                        | **Merged** into Phase 3                                                                                                                                                                                                                         | Needed for the 600-line rule and the per-year refetch                                                                      |
| W5 workspace accessibility                                                          | **Merged** into Phase 3                                                                                                                                                                                                                         | Small, and part of the integrated page                                                                                     |
| W6 PD-gated data fixes                                                              | **Deferred** (PD3–PD5)                                                                                                                                                                                                                          | Product decisions                                                                                                          |
| M1 Meetings month                                                                   | **Moved** to Phase 4 as an evaluation; its acceptance list is kept (§8)                                                                                                                                                                         | Decide once the Core Calendar is proven in the workspace                                                                   |
| M2 Meetings Week/Day                                                                | **Deferred** (PD2, decided in Phase 4)                                                                                                                                                                                                          | A new capability                                                                                                           |
| A1 Attendance, L1 Apply Leave, gate G                                               | **Not scheduled.** F1 failed A9 and A10, which Revision 4 itself made blocking. Gate G and the 15-point list stay as the bar for any future attempt (§8)                                                                                         | Evidence, not preference                                                                                                   |
| `useCalendarDayKeyboard` (conditional)                                              | **Dropped**                                                                                                                                                                                                                                     | Only A1 and L1 needed it                                                                                                   |
| X1 delete `MonthGrid`                                                               | **Dropped**; Phase 5 removes only what was actually replaced                                                                                                                                                                                    | `MonthGrid` stays                                                                                                          |
| D1 docs                                                                             | **Split:** usage doc, KitMap and the inventory entry in Phase 2; status lines in Phase 5                                                                                                                                                        | A component is documented when it lands                                                                                    |
| The `ds/consistency.test.ts` comment (L1 only)                                      | **Dropped**                                                                                                                                                                                                                                     | The file guards date entry, which is complete and not touched. Its test passes with `EventCalendar` unchanged              |
| Budget rules, P3–P6, standard gate, rollback                                        | **Kept** (§10)                                                                                                                                                                                                                                  | Safeguards                                                                                                                 |
| The Bootstrap / registry finding                                                    | **Superseded 2026-12-11:** the exemption also covers `[data-slot] *`, so the registry is adopted (Audit AD4)                                                                                                                                    | The finding misread the script                                                                                             |
| Settled items 2026-12-10                                                            | 1 is amended: FullCalendar stays the engine for event calendars; Attendance and Apply Leave keep their grids (AD10, AD11). 2 (drag rules) is kept in §8. 3 (the keyboard rule) is kept in §8, limited by F1 A9. 4 (the split) is done. 5 (real tablets only) is kept; a real-device cloud counts. 6 (PD15) is kept for `MeetingsList`. 7 is history | —                                                                                                                          |

**Corrected 2026-12-11, same revision:**

- **Moved to the audit:** scope, architecture decisions with their rationale, the F1 evidence and v7 facts (old §14), and the table of
  superseded audit recommendations (old §12). They are now Audit §0.
- **Added:**
  - the `dayCellTopContent` rule (AD5), with its axe check in Phases 2–4;
  - the Meetings day-entry constraint (PD16).
- **Settled:** the release model, including where Phase 1–3 PRs merge.
- **Fixed:**
  - Apply Leave's wording now says the `RangeCalendar` migration is superseded;
  - the keyboard rule is limited by A9.
- **Confirmed:** `ds/consistency.test.ts` is not edited.

---

## 12. Relation to the audit

This plan does not repeat the architecture. The audit holds it:

- scope: Audit §0.1;
- decisions with their rationale: §0.2;
- the F1 evidence and v7 facts: §0.3;
- every superseded audit recommendation, including Apply Leave's former `RangeCalendar` migration: §0.4;
- where each finding stands: §0.5.

When a phase changes a decision or a finding's status, the same PR updates Audit §0.

---

## 13. Decisions

| #     | Question                                                        | When                     | Status                                                                                                              |
| ----- | --------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| —     | Release model: Phases 1–3 reviewed separately, released together (§2) | —                        | **Settled 2026-12-11**                                                                                              |
| —     | Which branch is the calendar working branch for Phase 1–3 PRs (today `revamp/mustafa/fullcalendar-revamp-all`) and how it reaches release | Before the Phase 1 PR    | **Open:** confirm                                                                                                   |
| PD1   | Should users create and edit generic workspace events?          | After release            | Open                                                                                                                |
| PD2   | Do meetings need Week/Day?                                      | Phase 4                  | Open                                                                                                                |
| PD3   | Should the workspace show past meetings?                        | After release            | Open                                                                                                                |
| PD4   | Should it show only the viewer's branch holidays?              | After release            | Open                                                                                                                |
| PD5   | Enable "Former employees" anniversaries?                        | After release            | Open                                                                                                                |
| PD6   | Today marker: kit ring or Monarch's filled circle? (It also settles finding T for Meetings) | Phase 2 | **Closed 2026-12-11:** a solid primary circle plus a bordered, tinted cell or column, the user's choice              |
| PD7   | Workspace Week/Day: all-day blocks or a time axis?              | Before Phase 1 ends      | **Closed 2026-12-11:** a time axis (`timeGrid`), the user's choice                                                  |
| PD8   | Meetings chips and pills in dark mode                           | Phase 4                  | Open                                                                                                                |
| PD11  | Screen-reader results for Attendance and Apply Leave            | —                        | **Closed:** neither is migrating                                                                                    |
| PD12  | The budget rule (§10)                                           | Phase 1                  | Open: approve the rule (F1's numbers pass it)                                                                       |
| PD13  | `PeriodNavigator` in place of the attendance year arrows        | —                        | **Closed:** `EmployeeAttendanceCalendar` uses it                                                                        |
| PD14  | Any tablet difference A14 finds                                 | Phases 3–4               | When found                                                                                                          |
| PD15  | Split `MeetingsList` (3,244 lines) along responsibilities before a Meetings migration | Phase 4 | Settled 2026-12-10. The `ApplyLeave` (1,225) half is no longer triggered; it stays a recorded 600-line exception, outside this plan |
| PD16  | Meetings on FullCalendar: how users open a day (and create on a half) with no focusable element in `dayCellTopContent`. `navLinks` + `navLinkDayClick` to the day dialog is the documented option; it makes each day a link rather than a button | Phase 4 | Open (AD5, AD9) |

(PD9 and PD10 are unused; the numbers are kept so earlier references stay valid. The app-wide preload issue is out of scope: Audit
§0.1.)

---

## First development task

**Phase 1:** create `EventCalendar` in `src/ds/patterns/event-calendar.tsx` on FullCalendar v7. That means the package swap (§5) and
the registry's Monarch files with the kit toolbar (Audit AD4). The workspace stays on v6 through the `@fullcalendar/react-v6` alias;
its port, with F1's rename list, is Phase 3. It goes in as one PR into the calendar working branch (§2), once the branch question in §13 is confirmed.

In parallel, and without blocking it, a person captures the visual baselines on the current v6 build (§2).
