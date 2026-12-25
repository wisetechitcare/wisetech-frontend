# Data Visualization Audit

**Date:** 2026-12-16 · **Scope:** `wisetech-frontend`, branch `codebase-revamp` at commit `27b978b7` · **Status:** audit only, nothing was changed. Waiting for approval before any implementation.

**Update 2026-12-22:** the chart engine is decided: **TanStack Charts**. The target and the work plan are in [Decision and plan](#decision-and-plan-tanstack-charts). Sections 1 to 10 are the original audit of 2026-12-16 and still describe the code as it is. Where sections 7 to 10 recommend Recharts, the decision section replaces them. `ChartCard`, `DonutChart` and `CartesianChart` (chunks 1 and 2), and `RankedBarList`, `ProgressRing` and the `Progress` and `BreakdownBar` stories (chunk 3), are built in Storybook; no app screen uses them yet.

## Chart library comparison

Added 2026-12-21.

| Library | Your colours, no-code dark mode | React tooltip (safe) | Keyboard + screen reader | All your chart shapes |
|---|---|---|---|---|
| TanStack Charts | Yes | Yes | Yes | Yes (donut, funnel, gauge as recipes) |
| ECharts | No (colours set in code) | No (HTML) | Partly† | Yes |
| ApexCharts | Partly (needs `refreshTokens()`) | No (HTML) | Yes | Yes† |
| Highcharts | Partly† | No (HTML)† | Yes, best† | Yes, with modules† |
| Recharts | Yes | Yes | Yes | Yes (no calendar heatmap) |
| visx | Yes | Yes | No† | Partly (you build each) |
| Nivo | Partly† | Yes | Partly† | Partly† |
| Unovis | Yes | No (HTML)† | Partly† | Partly (no funnel, gauge)† |
| Chart.js | No (canvas) | No | No† | Partly (plugins)† |
| MUI X Charts | Partly† | Yes | Partly† | Partly (some paid)† |
| AG Charts | No† | No (HTML)† | Yes† | Partly (some paid)† |

† = from general knowledge, not checked against the library's documentation.

Sources: [TanStack Charts comparison](https://tanstack.com/charts/latest/docs/comparison.md), [TanStack Charts theming](https://tanstack.com/charts/latest/docs/guides/themes-and-styling.md), [ECharts 6 features](https://echarts.apache.org/handbook/en/basics/release-note/v6-feature), [ApexCharts 8.8 release](https://apexcharts.com/blog/apexcharts-8-8-release/), [ApexCharts accessibility](https://apexcharts.com/accessibility/), [Unovis theming](https://rokotyan.github.io/unovis/docs/guides/theming).

## Chart types in the app

Every chart and graph shape in live code, with the screen that shows it. Taken from the inventory in [section 3.3](#33-inventory-by-module), which links every call site.

Run the app with `pnpm dev`. It opens at [http://localhost:5173](http://localhost:5173), the port set in [vite.config.ts](../vite.config.ts). Tabbed pages link to the tab that shows the chart. URLs with `:id`, `:employeeId` and similar need a real record id, so they are not links.

| Type | Screen | URL | Drawn with |
|---|---|---|---|
| Pie / donut | Dashboard (lead and project charts) | [http://localhost:5173/dashboard](http://localhost:5173/dashboard) | ApexCharts |
| Pie / donut | Leads overview | [http://localhost:5173/leads/overview](http://localhost:5173/leads/overview) | ApexCharts |
| Pie / donut | My attendance<br>Employees attendance<br>My team overview<br>Employee profile | [http://localhost:5173/employee/attendance-and-leaves](http://localhost:5173/employee/attendance-and-leaves)<br>[http://localhost:5173/employees/attendance-and-leaves](http://localhost:5173/employees/attendance-and-leaves)<br>[http://localhost:5173/my-team/overview](http://localhost:5173/my-team/overview)<br>`http://localhost:5173/employees/:employeeId` | ApexCharts |
| Pie / donut | Companies overview | [http://localhost:5173/companies/overview](http://localhost:5173/companies/overview) | ApexCharts |
| Pie / donut | Tasks overview | [http://localhost:5173/tasks/overview](http://localhost:5173/tasks/overview) | TanStack Charts (`DonutChart`, chunk 6). Was ApexCharts |
| Pie / donut | Loan details | `http://localhost:5173/finance/loans/:loanId` | ApexCharts |
| Pie / donut | Salary report | [http://localhost:5173/finance/salary](http://localhost:5173/finance/salary)<br>`http://localhost:5173/employees/:employeeId` | Recharts |
| Pie / donut | Reimbursements (status) | [http://localhost:5173/finance/reimbursements](http://localhost:5173/finance/reimbursements)<br>`http://localhost:5173/employees/:employeeId` | Recharts (kit Chart) |
| Pie / donut | Lead / project detail (audit) | `http://localhost:5173/leads/:id`<br>`http://localhost:5173/project/:id` | SVG |
| Half donut / gauge | Leads overview (acquisition) | [http://localhost:5173/leads/overview](http://localhost:5173/leads/overview) | ECharts |
| Half donut / gauge | My attendance<br>Employees attendance<br>My team overview<br>Employee profile | [http://localhost:5173/employee/attendance-and-leaves](http://localhost:5173/employee/attendance-and-leaves)<br>[http://localhost:5173/employees/attendance-and-leaves](http://localhost:5173/employees/attendance-and-leaves)<br>[http://localhost:5173/my-team/overview](http://localhost:5173/my-team/overview)<br>`http://localhost:5173/employees/:employeeId` | SVG |
| Half donut / gauge | Leads and projects overview (pipeline health) | [http://localhost:5173/leads/overview](http://localhost:5173/leads/overview)<br>[http://localhost:5173/projects/overview](http://localhost:5173/projects/overview) | SVG |
| Progress ring | My attendance<br>Employees attendance<br>My team overview<br>Employee profile | [http://localhost:5173/employee/attendance-and-leaves](http://localhost:5173/employee/attendance-and-leaves)<br>[http://localhost:5173/employees/attendance-and-leaves](http://localhost:5173/employees/attendance-and-leaves)<br>[http://localhost:5173/my-team/overview](http://localhost:5173/my-team/overview)<br>`http://localhost:5173/employees/:employeeId` | SVG |
| Progress ring | Company detail (rating) | `http://localhost:5173/companies/:companyId` | SVG |
| Column bar | Leads overview | [http://localhost:5173/leads/overview](http://localhost:5173/leads/overview) | ApexCharts |
| Column bar | Contacts overview | [http://localhost:5173/contacts/overview](http://localhost:5173/contacts/overview) | ApexCharts |
| Column bar | Companies overview (by location and status) | [http://localhost:5173/companies/overview](http://localhost:5173/companies/overview) | ApexCharts |
| Column bar | Billing dashboard (billed vs received) | [http://localhost:5173/billing](http://localhost:5173/billing) | Recharts (kit Chart) |
| Column bar | Lead / project detail (audit activity) | `http://localhost:5173/leads/:id`<br>`http://localhost:5173/project/:id` | SVG |
| Stacked bar | Company detail<br>Contact detail | `http://localhost:5173/companies/:companyId`<br>`http://localhost:5173/contacts/:contactId` | ApexCharts |
| Bar + line | Leads overview (yearly, against target) | [http://localhost:5173/leads/overview](http://localhost:5173/leads/overview) | Recharts |
| Bar + line | Salary (yearly comparison) | [http://localhost:5173/finance/salary](http://localhost:5173/finance/salary)<br>`http://localhost:5173/employees/:employeeId` | ApexCharts |
| Bar + line | Reimbursements (trend) | [http://localhost:5173/finance/reimbursements](http://localhost:5173/finance/reimbursements)<br>`http://localhost:5173/employees/:employeeId` | Recharts (kit Chart) |
| Line | Leads overview (monthly and yearly, against target) | [http://localhost:5173/leads/overview](http://localhost:5173/leads/overview) | Recharts |
| Area | Leads overview | [http://localhost:5173/leads/overview](http://localhost:5173/leads/overview) | ApexCharts |
| Area | Projects overview | [http://localhost:5173/projects/overview](http://localhost:5173/projects/overview) | ApexCharts |
| Area | Increment (growth) | [http://localhost:5173/finance/increment](http://localhost:5173/finance/increment)<br>`http://localhost:5173/employees/:employeeId` | Recharts |
| Ranked horizontal bar | Leads overview (referrals, cancellation reasons) | [http://localhost:5173/leads/overview](http://localhost:5173/leads/overview) | ECharts |
| Ranked horizontal bar | Leads and projects overview (service, category, location) | [http://localhost:5173/leads/overview](http://localhost:5173/leads/overview)<br>[http://localhost:5173/projects/overview](http://localhost:5173/projects/overview) | ECharts |
| Ranked horizontal bar | Projects overview (teams) | [http://localhost:5173/projects/overview](http://localhost:5173/projects/overview) | ECharts |
| Ranked horizontal bar | My attendance<br>Employees attendance<br>My team overview<br>Employee profile | [http://localhost:5173/employee/attendance-and-leaves](http://localhost:5173/employee/attendance-and-leaves)<br>[http://localhost:5173/employees/attendance-and-leaves](http://localhost:5173/employees/attendance-and-leaves)<br>[http://localhost:5173/my-team/overview](http://localhost:5173/my-team/overview)<br>`http://localhost:5173/employees/:employeeId` | CSS |
| Ranked horizontal bar | Leads and projects overview (pipeline) | [http://localhost:5173/leads/overview](http://localhost:5173/leads/overview)<br>[http://localhost:5173/projects/overview](http://localhost:5173/projects/overview) | CSS |
| Ranked horizontal bar | Lead / project detail (audit) | `http://localhost:5173/leads/:id`<br>`http://localhost:5173/project/:id` | CSS |
| Ranked horizontal bar | Companies overview (by type) | [http://localhost:5173/companies/overview](http://localhost:5173/companies/overview) | CSS |
| Ranked horizontal bar | Task detail (time share) | `http://localhost:5173/tasks/:taskId` | CSS |
| Ranked horizontal bar | Increment (growth per year) | [http://localhost:5173/finance/increment](http://localhost:5173/finance/increment)<br>`http://localhost:5173/employees/:employeeId` | CSS |
| Ranked horizontal bar | Reimbursements (categories) | [http://localhost:5173/finance/reimbursements](http://localhost:5173/finance/reimbursements)<br>`http://localhost:5173/employees/:employeeId` | CSS |
| Ranked horizontal bar | Recruitment overview | [http://localhost:5173/recruitment](http://localhost:5173/recruitment) | CSS |
| Ranked horizontal bar | Lead import dialog | Opens from [http://localhost:5173/leads](http://localhost:5173/leads), [http://localhost:5173/projects](http://localhost:5173/projects) and [http://localhost:5173/dashboard](http://localhost:5173/dashboard) | CSS |
| Funnel | Dashboard (lead status) | [http://localhost:5173/dashboard](http://localhost:5173/dashboard) | ECharts |
| Treemap | Dashboard (lead services) | [http://localhost:5173/dashboard](http://localhost:5173/dashboard) | ECharts |
| Sparkline | Dashboard<br>Leads overview | [http://localhost:5173/dashboard](http://localhost:5173/dashboard)<br>[http://localhost:5173/leads/overview](http://localhost:5173/leads/overview) | SVG |
| Stacked segment bar | Apply leave dialog | Opens from the attendance, calendar and approvals screens | CSS |
| Stacked segment bar | Lead import dialog | Opens from [http://localhost:5173/leads](http://localhost:5173/leads), [http://localhost:5173/projects](http://localhost:5173/projects) and [http://localhost:5173/dashboard](http://localhost:5173/dashboard) | CSS |
| Stacked segment bar | Lead / project detail (audit) | `http://localhost:5173/leads/:id`<br>`http://localhost:5173/project/:id` | CSS |
| Stacked segment bar | Increment (year summary) | [http://localhost:5173/finance/increment](http://localhost:5173/finance/increment)<br>`http://localhost:5173/employees/:employeeId` | CSS |
| Stacked segment bar | Gift management overview | [http://localhost:5173/gift-management/overview](http://localhost:5173/gift-management/overview) | CSS |
| Map | Dashboard<br>My attendance (check-in location) | [http://localhost:5173/dashboard](http://localhost:5173/dashboard)<br>[http://localhost:5173/employee/attendance-and-leaves](http://localhost:5173/employee/attendance-and-leaves) | Leaflet |
| Map | Companies<br>Projects<br>Contacts | [http://localhost:5173/companies/map](http://localhost:5173/companies/map)<br>[http://localhost:5173/projects/map](http://localhost:5173/projects/map)<br>[http://localhost:5173/contacts/map](http://localhost:5173/contacts/map) | Leaflet |
| Map | Company profile (dot map) | [http://localhost:5173/company-profile](http://localhost:5173/company-profile) | SVG |
| Switched off (renders nothing) | Dumbbell, bar and calendar heatmap on My attendance, Employees attendance, My team overview, Employee profile | [http://localhost:5173/employee/attendance-and-leaves](http://localhost:5173/employee/attendance-and-leaves)<br>[http://localhost:5173/employees/attendance-and-leaves](http://localhost:5173/employees/attendance-and-leaves)<br>[http://localhost:5173/my-team/overview](http://localhost:5173/my-team/overview)<br>`http://localhost:5173/employees/:employeeId` | – |

KPI cards (94 sites), progress bars (37) and timelines are not charts, so they are not listed here. Section 3.3 lists them by screen, and section 6.1 groups them.

**Corrections after the on-screen check (2026-12-22).** The table above comes from reading the code. Screenshots of the running app and a second look at the code found four rows that are wrong. The rows are kept as they were:

- **Treemap** (Dashboard, lead services): the component is called `LeadServiceTreemap`, but it draws a donut ([LeadServiceTreemap.tsx:57](../src/app/pages/dashboard/leadAnalytics/LeadServiceTreemap.tsx#L57)). Its subtitle on screen still says "treemap".
- **Half donut / gauge** (Leads and projects, pipeline health): it is a three-quarter arc ([PipelineHealthRing.tsx:28](../src/app/pages/dashboard/leadAnalytics/PipelineHealthRing.tsx#L28)).
- **Column bar** (Billing dashboard): the screen cannot be reached. Its tab is commented out in [billingNav.ts:32](../src/app/pages/billing/constants/billingNav.ts#L32), and routes are built only for the listed tabs ([BillingRoutes.tsx:57](../src/app/pages/billing/routes/BillingRoutes.tsx#L57)).
- **Sparkline** (Dashboard, Leads overview): never drawn. `KpiStatCard` draws one only when it gets trend data ([KpiStatCard.tsx:106](../src/app/pages/dashboard/leadAnalytics/KpiStatCard.tsx#L106)), and no live screen passes any. The only code that builds it, `computeYearlyKpis` ([yearlyAnalyticsUtils.ts:149](../src/app/pages/dashboard/leadAnalytics/yearlyAnalyticsUtils.ts#L149)), is never imported.

Not seen on screen yet: the ranked bars on the Projects "Services & Insights" and "Location" tabs. They use the same component as Leads, which was seen.

## Decision and plan (TanStack Charts)

Added 2026-12-22. This is the target and the work plan. **Tasks overview is the only app screen that uses it so far** ([chunk 6](#chunk-6-tasks-overview)): the app's other charts are still the ones sections 1 to 6 describe.

**Decisions**

- **One chart engine: TanStack Charts**, `@tanstack/charts` pinned at 1.5.1.
- **Existing charts stay untouched.** Recharts, ECharts and ApexCharts, and their packages, stay until each screen's migration is done and checked. That includes Reimbursements on the kit Chart ([chart.tsx](../src/ds/ui/chart.tsx)).
- **Design-system components first, in Storybook.** From chunk 6 on, app screens move to them one at a time.
- **Only types seen in the live app are built.**
- **Leads › Sources gets a full donut.** There is no half-donut variant, which answers question 4 in [section 10.6](#106-decisions-needed).
- **Stacked columns are deferred.** They are only in code (Lead Reference on company and contact detail) and were not seen on screen. *Lifted on 2026-12-23: chunk 4 found stacked charts on screen, and [chunk 5](#chunk-5-stacking-series-colours-and-selection) added stacking.*

### Visualization types to support

| Type | Seen on screen | Only in code | Component |
|---|---|---|---|
| Donut / pie | Dashboard, Leads (Custom, Sources), Companies status, Tasks, My attendance, Salary, Project audit | Loan, Reimbursements | `DonutChart` |
| Columns | Contacts by roles, Companies by locations, Leads projects by subcategory | Audit activity (last 14 days) | `CartesianChart` |
| Grouped columns with a line | Leads inquiry vs received (target), Salary yearly (average) | Reimbursement trend | `CartesianChart` |
| Line with dashed target and forecast | Leads yearly and monthly | – | `CartesianChart` |
| Area (smooth, step, several series) | Leads and Projects monthly trend, Increment | – | `CartesianChart` |
| Ranked horizontal bars | Leads, Projects teams, Companies by type, Recruitment, Attendance working pattern, Audit, Increment | Projects services and location, Reimbursement categories, Task time share | `RankedBarList` |
| Ring or gauge for one value | Working time, company rating, pipeline health (¾ arc), attendance (half arc) | – | `ProgressRing` |
| Segment bar (parts of a whole) | Gift management, Audit impact, Increment year summary | Apply leave, Lead import | `BreakdownBar` (exists) |
| Progress bar | Attendance, Gift management, Salary | – | `Progress` (exists) |

- **Stacked areas and columns:** `CartesianChart`, since chunk 5.
- **No design-system component:** the funnel (one use, on the Dashboard). Write it in place with TanStack when that screen moves. Maps, KPI cards and timelines are not chart-engine work.
- **Not built:** treemap, sparkline and the Billing chart (see the corrections above), the three switched-off attendance charts, and the Metronic demo widgets.

### Components

| Component | Built with | Status |
|---|---|---|
| `ChartCard`: the frame, with loading, empty and error states | Kit Card, Skeleton, EmptyState | Chunk 1. In Storybook |
| `DonutChart`: pie and donut | TanStack | Chunk 2. In Storybook, waiting for review |
| `CartesianChart`: columns, grouped columns, line, area, bar + line | TanStack, `d3-shape` curves | Chunk 2. In Storybook, waiting for review |
| `RankedBarList` | TanStack | Chunk 3. In Storybook, waiting for review |
| `ProgressRing`: full, ¾ and half arc | TanStack, `role="meter"` | Chunk 3. In Storybook, waiting for review |
| `BreakdownBar` | TanStack | Same props as before. Chunk 3 checked it fits Gift management, Audit and Increment, and added a story for each. No app users yet |
| `Progress` | Kit | Exists, unchanged. Chunk 3 added its story |

What they share:

- **Theming:** one CSS rule maps TanStack's colours to the kit's chart tokens, on the chart's own wrapper ([tokens.css](../src/ds/styles/tokens.css)). A second rule gives the focused chart the kit's focus ring.
- **Tooltip and legend:** in [chart-parts.tsx](../src/ds/patterns/chart-parts.tsx). Since chunk 3 the tooltip is the shared `Tooltip` ([tooltip.tsx](../src/ds/ui/tooltip.tsx), unchanged), in the popover's white. TanStack's built-in tooltip, focus dot and legend are not used.
- **Data shape:** `DonutChart`, `RankedBarList` and `BreakdownBar` take the same items, `{ label, value, tone?, display? }`. That is the `BreakdownSegment` type that [breakdown-bar.tsx](../src/ds/patterns/breakdown-bar.tsx) already has.
- **Helpers:** colours set by admins go through `toneStyle()` ([tone.ts](../src/ds/lib/tone.ts)), and short numbers through `formatCurrencyCompact` ([currency.ts](../src/utils/currency.ts)).

**`CartesianChart` stays simple.** It is one component for columns, grouped columns, lines, areas and bar + line. It takes the rows, the x field and a list of series. Each series has a field, a label, a mark (bar, line or area) and, only where a screen needs it, a curve, a dashed line, a colour or a stack name. There are no booleans for every option and no generic config object. Dual axes, zoom and brush wait until a screen needs them.

### Chunks

| Chunk | Scope | Status |
|---|---|---|
| 1. Foundation and engine check | Add `@tanstack/charts` 1.5.1 at an exact version. Map the tokens in CSS. Build `ChartCard`, and put one TanStack donut in its story to test the engine | Done |
| 2. TanStack charts | `DonutChart` and `CartesianChart`, without stacked columns or a half donut | Done in Storybook, waiting for review |
| 3. CSS and SVG pieces | `RankedBarList`, `ProgressRing`, a `Progress` story, and a check that `BreakdownBar` fits Gift management, Audit and Increment. Also: the charts' tooltip moves to the shared `Tooltip` | Done in Storybook, waiting for review |
| 4. Remaining types and migration map | Audit of what the shared components do not cover, and a map from each live chart to its shared component. The light and dark checks, play tests and docs first planned here were done in chunks 2 and 3 | Done, waiting for review |
| 5. `CartesianChart` gaps | Stacking, a colour per series, the series in `onSelect`. Storybook only | Done in Storybook, waiting for review |
| 6. Tasks overview | The first app screen: `TaskCustomChart` draws with `DonutChart` in `ChartCard` | Done, waiting for review |
| 7. Leads overview | Every chart on Leads › Overview, in all periods | Done, waiting for review |
| Later, separately | Moving screens, then removing ECharts and ApexCharts, and Recharts once Reimbursements moves | Order proposed in [chunk 4](#recommended-next-chunk) |

### Chunk 1: engine check

Done on 2026-12-22 against `@tanstack/charts` 1.5.1. The check is the donut in the `Components/Charts/Chart Card` story ([chart-card.stories.tsx](../src/ds/patterns/chart-card.stories.tsx)). Its play test runs in a real browser. **No app screen was changed.**

| Area | Result |
|---|---|
| API | A chart is a definition (`defineChart`) plus marks. Pie and donut use `pie`, `polar` and `radialArc`, and differ only in the inner radius. Types follow the data with no casts, and the type-check passes. The React `Chart` comes from `@tanstack/charts/react`, or from `@tanstack/charts/react/tooltip` for a React tooltip body. The docs ship inside the package |
| Accessibility | `ariaLabel` is required by the types. The chart is announced as an image with that name (tested). Reduced motion is respected by default (from the docs, not tested). There is no built-in data table; the docs recommend one written by the app |
| Keyboard | On by default. Tab focuses the chart, the arrow keys move between slices, and Enter selects one and calls `onSelect` (all three tested). Escape closes a pinned tooltip (from the docs). **Open:** the arrow keys follow screen position (left to right), not slice order; chunk 2 decides whether `DonutChart` sets slice order. The browser's default focus outline shows; chunk 2 can give it the kit's ring |
| Tooltip | A React body works (tested in light and dark). With one, TanStack drops its own tooltip box, so the body carries kit classes. This also lets amounts go through `SensitiveValue` |
| Theming | One CSS rule (tested): each slice uses a kit chart token in light and dark, and text inherits the kit font. **Open:** the dark theme changes no chart colour, so colour 1 (the brand navy) is low contrast on a dark card. Fixing it means dark values for the kit's chart tokens, which also changes Reimbursements (Recharts) in dark mode. It needs approval |
| Size | The engine check's imports (definition, pie and arc, tooltip, React adapter) bundle to 41.9 kB gzip, 118.6 kB minified (esbuild, React excluded). The package is marked side-effect free and split into subpaths |
| Maintainability | MIT. 1.5.1 came out on 2026-12-15. 1.6.0 came out on 2026-12-22 and was not taken, because it was only hours old. The library is young (1.0 in October 2026), so the version is pinned exactly; read the changelog before each upgrade. It installs 13 d3 packages, but only the imported marks reach the bundle |

**Result:** the engine fits the plan. Two items stay open for chunk 2: dark chart colours and slice-order keyboard navigation.

### Chunk 2: DonutChart and CartesianChart

Done on 2026-12-22, in Storybook (`Components/Charts/Donut Chart` and `Components/Charts/Cartesian Chart`). **No app screen was changed.** Recharts, Reimbursements included, is untouched. Both items left open by chunk 1 are settled below.

| Area | Result |
|---|---|
| API | `DonutChart` ([donut-chart.tsx](../src/ds/patterns/donut-chart.tsx)) takes `items` (the `BreakdownSegment` shape), `variant` (donut or pie), an optional centre figure and caption, `formatValue` and `onSelect`. `CartesianChart` ([cartesian-chart.tsx](../src/ds/patterns/cartesian-chart.tsx)) takes the rows, the `x` field and the series. Each series has a field, a label, a mark (bar, line or area) and, only where needed, a curve (smooth or step) or `dashed`. Both take `aria-label`. Fixed sets are enums, as AGENTS.md asks, so `ChartCard`'s `status` became one too |
| Types covered | Donut, pie, columns, grouped columns, line, line with dashed target, line with dashed forecast (an empty value ends one line and starts the other), smooth area, step area, bar + line. Five Cartesian stories cover the eight types: target and forecast are one story because the app shows them together, and grouped columns come with their line because every screen that has them does |
| Keyboard | Tab focuses the chart, the arrow keys move, Enter selects and calls `onSelect` (tested on both). **The donut keeps TanStack's order, by position on screen.** Slice order would need our own hover hit-testing, because TanStack only hit-tests for its built-in focus modes. The legend lists the slices in order, in text. Columns move one month at a time, and the tooltip shows every series of that month (tested) |
| Hover | Checked in a browser: a point on a donut slice shows that slice, a column shows its month |
| Theming | Light and dark checked on every story. **Colour 1 is now `--primary`**, which dark mode lightens, so the brand slice reads on a dark card. The change is in the charts' own rule, so `--chart-1` and Reimbursements are unchanged. The focus dot takes the card colour, and a focused chart shows the kit's rounded focus ring |
| Motion | A data change tweens for 300 ms. With reduced motion it snaps (tested in a browser) |
| Responsive | Width follows the card. Under 28rem of width the donut's legend moves under it. Both charts still fit at 296 px |
| Steps | Centred on each month (`curveStep`). The app's Recharts chart steps after each point, which leaves the last month as a spike |
| ChartCard | Its body now centres a chart shorter than the body, so a donut no longer leaves a gap at the bottom |
| Dependency | `d3-shape` 3.2.0, with `@types/d3-shape` 3.1.8, added for the smooth and step curves. TanStack leaves curves to `d3-shape` and already installs this exact version, so nothing new was downloaded |
| Tests | 12 play tests in the three chart story files pass in Chromium. Type-check and lint pass |

Known limits: there are five chart colours, so more than five parts without tones repeat a colour (COMPONENT_USAGE.md says so). The legend shows a dot for a dashed line too.

### Chunk 3: CSS and SVG pieces, and the shared tooltip

Done on 2026-12-22, in Storybook (`Components/Charts/Ranked Bar List`, `Components/Charts/Progress Ring`, `Components/Progress`, `Patterns/Breakdown Bar`). **No app screen was changed.** Recharts and Reimbursements are untouched, and so is the shared `Tooltip` component.

**Update 2026-12-24:** `RankedBarList`, `ProgressRing` and `BreakdownBar` are now drawn with TanStack Charts too, with the same props. The table below records the first, CSS and SVG version.

| Area | Result |
|---|---|
| Tooltip | `DonutChart` and `CartesianChart` now show the shared `Tooltip` ([tooltip.tsx](../src/ds/ui/tooltip.tsx), not changed) in place of TanStack's. TanStack reports the focused points with their pixel position; a 1px marker at that point is the Tooltip's trigger, so Base UI places, flips and animates the bubble as it does every other tooltip. As decided in review, it takes the popover's white, arrow included (a rule in tokens.css draws the bubble's border along the arrow's outer edges, whichever side it opens on), and TanStack's focus dot under it is off. Base UI keeps tooltips from screen readers, so a polite status line repeats the text, as TanStack's tooltip did. Checked in a browser: it follows the arrow keys and the pointer, stays on screen at an edge, closes when the pointer leaves, light and dark. The series colours are scoped to the chart, so one CSS rule in [tokens.css](../src/ds/styles/tokens.css) gives them to the bubble too |
| `RankedBarList` | [ranked-bar-list.tsx](../src/ds/patterns/ranked-bar-list.tsx). Takes `items` (the `BreakdownSegment` shape), and optionally `max` (the value of a full bar; the largest by default), `total` (adds each row's share), `formatValue` and `onSelect`. The screen sorts. With `onSelect` each row is the kit's ghost `Button`: Tab and Enter work and a row of 0 is disabled (tested). Tones go through `toneStyle`; the stories use admin hex colours. Three stories: lead referrals (click, share), working pattern (admin colours, out of 22 days), task time share (amounts as durations) |
| `ProgressRing` | [progress-ring.tsx](../src/ds/patterns/progress-ring.tsx). A full ring, a ¾ gauge and a half arc (`ProgressRingArc`). The value in the middle is text, by default the percentage of `max`; `formatValue` and a caption change it. It is a `meter` to screen readers, which hear "62% of workday" (tested). The arc moves smoothly when the value changes. Four stories: working time, company rating, pipeline health (¾), attendance (half) |
| `BreakdownBar` | Not changed: it already fits all three. Gift handover uses the inline legend and the admin's status colours. Audit impact puts the share in `display` ("3 · 10%"). The increment year passes `total: 12`, so months still to come stay empty. One story each; the old `Inline` story became Gift handover |
| `Progress` | Not changed. A new story file, one story per use: a completion percentage (gift management), time against a target in words (attendance), an admin's colour (leave balance). Its percentage counts up to the value (Animate UI) |
| Theming | Light and dark checked on every new story and on the tooltip |
| Responsive | At 360 px no story scrolls sideways. Ranked-bar labels truncate and the amounts stay |
| Motion | Bars and arcs ease to new values. Under reduced motion the kit's global rule makes it instant |
| Tests | 30 story tests in Chromium pass, each file run on its own: the four chunk 3 files (16), the three chart files (12, the tooltip checks now read the shared bubble and the status line) and the shared Tooltip's own (2). Type-check and lint pass. Not tested: a screen reader, browsers other than Chromium, the live app's 13px font. After the 23 Dec review fixes: the kit consistency test (`src/ds/consistency.test.ts`, run by `pnpm test`) passes, the RankedBarList (3) and ProgressRing (4) story files pass again, and lint passes. The arrow was checked in a browser on the shared Tooltip's story dressed as the chart tooltip, light and dark, opening above and below. After `pnpm install`, the DonutChart (3), CartesianChart (5) and ChartCard (4) story files pass again |

Known limits: a ring does not sweep in on first load, as the live rings do; it only moves when the value changes. `RankedBarList` has no "view all" for long lists: the screen passes the top rows. A ring's caption is plain text, because screen readers read it.

### Chunk 4: remaining types and migration map

Done on 2026-12-23. An audit only: **no component and no app screen was changed.** Sources: the code of every live chart, its call sites, and the screenshots of the running app. The app itself was not run.

#### What is still missing

**One capability: stacking. No new component is needed.**

| Type | Where | Seen on screen | Covered today? |
|---|---|---|---|
| Stacked areas | Leads and Projects monthly trends ([YearlyStatusCountChart.tsx:82](../src/app/pages/employee/projects/commonComponents/YearlyStatusCountChart.tsx#L82)) | Yes | **No.** Chunk 2 counted them as plain areas. Every live call stacks, but `CartesianChart` draws each area from zero, so they would overlap |
| Stacked columns | Lead Reference on company and contact detail ([LeadReferralAnalytics.tsx:330](../src/app/pages/employee/companies/companies/components/LeadReferralAnalytics.tsx#L330)) | No | **No** |
| Stacked columns beside a plain column, with a line | Salary, yearly ([MonthlySalaryComparison.tsx:195](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/MonthlySalaryComparison.tsx#L195)) | Yes | **No.** Chunk 2 counted it as grouped columns with a line. Net pay and the deductions are one stack, and Basic stands beside it |
| Funnel | Dashboard, Leads by Status ([LeadStatusFunnel.tsx](../src/app/pages/dashboard/leadAnalytics/LeadStatusFunnel.tsx)) | Yes | `RankedBarList` can show the same data (question 2 below) |

Everything else fits `DonutChart`, `CartesianChart`, `RankedBarList`, `ProgressRing`, `BreakdownBar` or `Progress`. The table below maps each one.

**Gaps in `CartesianChart`:**

1. **Stacking**, for bars and areas. TanStack stacks repeated positions by default (from its docs, not tried here), so this needs no new package.
2. **A colour per series.** The statuses on these charts have colours set by admins, and a series cannot take one today.
3. **The series in `onSelect`.** It returns the month only. The monthly trends' code opens the leads of one month *and* one status.

Two axes, zoom and brush are still not used by any live chart.

#### Decisions recorded

- **`ProgressRing`** gets no sweep on first load.
- **The tooltip** stays as chunk 3 left it: the shared `Tooltip`, white, no focus dot, with its documented styling exception.
- **`RankedBarList`: "View all" is needed, fullscreen is not, and neither goes into the component.** The live chart shows the top 10 and a "View All" button above that ([RankedBarChart.tsx:34](../src/app/pages/dashboard/leadAnalytics/RankedBarChart.tsx#L34)). It is in real use: Projects by External Team shows "View All 18". Its fullscreen view is only how "View all" opens. When the first of these screens moves, the screen shows ten rows and opens a kit `Dialog` with the same `RankedBarList` and every row. The sort control (volume or A–Z, up or down) stays in the screen too.

#### Correction

**Task time share is a segment bar, not ranked bars.** It is one bar split by person ([TaskTimePanel.tsx:471](../src/app/pages/employee/tasks/components/TaskTimePanel.tsx#L471)), so it maps to `BreakdownBar`. The `RankedBarList` story "Time Share" shows a use the app does not have.

#### Migration map

"Ready" means the shared component needs no change. Every item belongs to one record in [PROJECT-INVENTORY.md](PROJECT-INVENTORY.md): the "Charts / Graphs / Bars" row. Full call sites are in [section 3.3](#33-inventory-by-module).

**ECharts**

| Existing component | Shared component | Screen | Required changes and what to keep | Risk, dependencies |
|---|---|---|---|---|
| `RankedBarChart` (9 places) | `ChartCard` + `RankedBarList`. Ready | Leads and Projects: services, categories, clients, locations, teams, cancellation reasons | Keep: click to drill down, sort, View all, Number / Amount, admin colours. Drop rows of 0 in the screen. Lost: the tooltip with count and amount together, and shares to one decimal (the shared one rounds) | **Medium.** Most-used chart. Revenue shows only with the `canViewCommercial` permission |
| `AcquisitionGauge` (3) | `DonutChart`. Ready | Leads › Sources | Full donut (decided). Keep: top 8, total in the centre, Number / Amount, drill-down | Low |
| `LeadServiceTreemap` | `DonutChart`. Ready | Dashboard | Keep: drill-down. Fix the "treemap" subtitle | Low |
| `LeadStatusFunnel` | `RankedBarList` in lifecycle order (question 2) | Dashboard | Keep: stage order, status colours, drill-down | Low. The look changes |
| `AnalyticsCard` (frame) | `ChartCard`. Ready | Dashboard, Leads, Projects | Insight lines go in `footer`, tabs in `action` | Low. Moves with its charts |

**ApexCharts**

| Existing component | Shared component | Screen | Required changes and what to keep | Risk, dependencies |
|---|---|---|---|---|
| `TaskCustomChart` | `DonutChart`. **Moved in chunk 6** | Tasks overview (4 periods) | None: no click, filter or dialog | Done |
| `CustomChart` | `DonutChart`. Ready | Companies by status | Keep the filter | Low |
| `CustomPieCharts` (10) | `DonutChart`. Ready | Dashboard, Leads › Custom | Keep: drill-down, filter, and the "New Status / Service / Category" buttons with their 6 dialogs. The component picks the button from words in the chart's title, so move the buttons to the screens as `ChartCard` `action`. Amounts sit under each legend label today | **High.** Touches lead settings. Known fault: the Projects status chart's "New Status" opens the lead form |
| `Donut`, `Polar` in `Graphs.tsx` | `DonutChart`. Ready | Attendance (My, Employees, My team, employee profile), Loan detail | Items of 0 show dimmed today, and `DonutChart` drops them. Loan detail shows "Present" and "Attendance Rate", which is wrong there | Medium. Four routes share the file |
| `YearlyStatusCountChart` (5) | `CartesianChart` area. **Needs gaps 1, 2 and 3** | Leads (Monthly, Yearly, All Time, Custom), Projects overview | Keep: stacking, status colours, drill-down by month and status. From the code, the click may not work today; check it in the app before the move | **High.** Blocked until the gaps close |
| `LeadReferralAnalytics` | `CartesianChart` columns. **Needs gaps 1 and 2** | Company and contact detail | Keep: Number / Amount, click opens the period, status cards. Not covered: totals above the columns, and the cut axis for very large amounts | Medium. Check on screen first |
| `CustomBarChart` (2) | `RankedBarList`. Ready | Contacts by roles, Leads › Custom (projects by subcategory) | Keep: a colour per bar, sort (Contacts remembers it), drill-down, header cards. Contacts had 38 roles on screen, so it needs View all | Low. Columns become rows (question 4) |
| `CompaniesByLocationAndSatatus` | `CartesianChart` columns. Ready | Companies overview | Keep in the screen: the location and status filters, sort, click opens the companies, count or amount by permission. Lost: the count inside each bar | Medium |
| `MonthlySalaryComparison` | `CartesianChart`. **Needs gap 1, plus a stack beside a plain column** | Salary, yearly | Keep: amounts hidden until shown, desktop only. Months are fixed to April–March (known fault) | **High.** Sensitive amounts. Decide its layout when Salary moves |

**Recharts** (Reimbursements and the unreachable Billing dashboard are out of scope)

| Existing component | Shared component | Screen | Required changes and what to keep | Risk, dependencies |
|---|---|---|---|---|
| `IncrementGrowthChart` | `CartesianChart` area. Ready | Increment | Keep: hidden amounts, through `formatValue`. Steps are centred on the month (chunk 2) | Low |
| `MonthlyLeadsChart`, `YearlyPerformanceAnalytics` | `CartesianChart` line, dashed target and forecast. Ready | Leads, monthly and yearly | Keep in the screen: period navigation, Inquiry / Received, Compact / Digits, Set Target, fullscreen, the summary line. Lost: extra tooltip lines (lead counts, gap to target, daily pace) | Medium (question 3). Commercial permission |
| `MonthlyBarWithTarget` | `CartesianChart` grouped columns + line. Ready | Leads, yearly | As above. Also lost: the labels on the bars | Medium (question 3) |
| `MonthlySalaryPieChart` | `DonutChart` + `Progress`. Ready | Salary report | Keep: hidden amounts, through `display` (it replaces the amount in the legend and the tooltip), overtime note, insight. Lost: hovering the legend highlights its slice, and the grouped "Deductions" legend | Medium. Sensitive amounts |

**CSS and SVG** (all Ready)

| Existing component | Shared component | Screen | Required changes and what to keep | Risk, dependencies |
|---|---|---|---|---|
| `PipelineHealthRing`, `PipelineDistribution` | `ProgressRing` (¾), `RankedBarList` with `total` | Leads and Projects | Keep: drill-down, icons. Lost: the row tooltip | Low |
| `ProgessBar`, `OverviewProgessBar`, `StokedCircle` | `ProgressRing` (full, half) | Attendance | The overview ring's extra lines move below it | Low. Same four routes as `Donut` |
| `MultipleRadialBar` | `RankedBarList`, `max` = working days | Attendance | Icons go in the label | Low |
| `StreakIndicator`, `TotalWorkingTime`, `OverviewAttendance` | `Progress` | Attendance | None | Low |
| `ScoreRing` | `ProgressRing` | Company detail | None. `FactorMeter` beside it (10 segments, one use) can stay | Low |
| Audit `Donut`, `ImpactBar`, `Bar`, `VolumeChart` | `DonutChart`, `BreakdownBar`, `RankedBarList`, `CartesianChart` | Lead and project detail › Audit | None | Low |
| Recruitment `BarRow` | `RankedBarList` | Recruitment overview | Keep: click, rows of 0 not clickable | Low |
| Task time share, gift `SegmentBar`, `CompositionBar`, leave split bar, `YearSummaryPanel` bar | `BreakdownBar` | Task detail, Gift management, Lead import, Apply leave, Increment | None | Low |
| `FieldList` | `RankedBarList` | Lead import | "And N more", and the sentence for equal rows, stay in the screen | Low |

**Leave as they are:** `CompaniesByTypeChart` (a searchable tree, one use), `GrowthPerYearBreakdown` (richer than a ranked list, one use), maps, KPI cards and timelines.

**Removing a library.** ECharts can go after its first four rows and the unused files in [section 6.2](#62-unused-code). ApexCharts also needs the Metronic demo widgets removed. Recharts stays while Reimbursements uses it.

#### Questions to answer first

| # | Conflict or question | Recommendation |
|---|---|---|
| 1 | Stacked columns are deferred because they were "not seen on screen". The screenshots show stacked areas (Leads, Projects) and stacked columns (Salary) | Lift the deferral and add stacking to `CartesianChart` |
| 2 | This plan says to write the funnel in place with TanStack. COMPONENT_USAGE.md says never to import TanStack in a feature | Use `RankedBarList` in lifecycle order. That keeps the rule and needs no new component |
| 3 | Extra tooltip lines and bar labels on the Leads target charts have no shared equivalent | Show those figures as text in the card. Extend the tooltip only if the team misses them |
| 4 | Contacts by roles and Projects by subcategory change from columns to rows | Accept. Long names read better in rows, and each keeps its own colour |
| 5 | The ApexCharts and ECharts legends hide a series on click. The shared legend is text only | Drop it, unless users rely on it |
| 6 | [FUTURE_ENHANCEMENTS.md](FUTURE_ENHANCEMENTS.md) still says "Charts onto Recharts" (2026-11-03) | Update it to TanStack |

#### Recommended next chunk

**Chunk 5: close the `CartesianChart` gaps, in Storybook only.** Add stacking, a `tone` per series, and the series in `onSelect`, with one story for stacked areas and one for stacked columns. It needs a yes to question 1.

Then move screens, one group at a time:

1. Tasks overview: the pilot, with the simplest chart. Done in chunk 6.
2. Increment, Companies by status, the audit tab and the segment bars.
3. The ECharts group, which lets that package go.
4. Attendance and Contacts.
5. The Leads and Projects trends, Lead Reference and the Leads target charts.
6. `CustomPieCharts` and Salary, the riskiest.

**Not verified:** whether the monthly trends' click works today, Lead Reference on screen, and TanStack stacking in our own component.

### Chunk 5: stacking, series colours and selection

Done on 2026-12-23, in Storybook (`Components/Charts/Cartesian Chart`). It closes the three gaps chunk 4 found, so no chart in the migration map waits on `CartesianChart` any more. **No app screen was changed**, and there is no new component or package.

| Area | Result |
|---|---|
| Stacking | A series takes an optional `stack` name. Bars or areas with the same name pile up, the first series at the bottom; amounts below zero pile up downwards. Lines never stack. Without `stack` a chart draws as before |
| A stack beside a column | Works, for the yearly salary chart. TanStack either groups or stacks, not both, so `CartesianChart` works out where each segment starts and ends, and gives TanStack's group layout one place per stack |
| Colour | A series takes an optional `tone`, through the same `chartColor` as `DonutChart`: a status, a hue or an admin's hex. It colours the mark, the legend and the tooltip |
| Selection | `onSelect(row, selection?)`. `selection` is `{ series, value }`: the series clicked and its amount in that row. It is a second argument, so callbacks that take only the row still work |
| Keyboard | The arrow keys still move by category. Enter therefore picks the whole category, and `selection` is left out when the chart has several series. The screen opens the month's full list |
| Stories | Stacked leads trend, stacked projects trend, stacked lead reference, stacked salary. All use sample data |

Known limits: on a smooth area, clicks are matched against straight lines between the points, so a click very close to a curved edge can pick the neighbour. Amounts are not written on the marks, and stack totals are not shown.

### Chunk 6: Tasks overview

Done on 2026-12-23. The first app screen on the shared charts. The chart is a pie, so it uses `DonutChart` (pie), as the map says, and not `CartesianChart`.

| Area | Result |
|---|---|
| Changed | `TaskCustomChart` became `ChartCard` + `DonutChart`. It and the four period views were then merged into one [TaskOverview.tsx](../src/app/pages/employee/tasks/taskOverView/TaskOverview.tsx) |
| Kept | The request, the grouping by status, the admin's status colours, the title, and "5 tasks" / "1 task" |
| Looks different | Shares move from the slices to the legend and the tooltip, as whole numbers (38%, was 37.5%). The legend shows every status without scrolling, with longer names. Dark mode text is readable, and the legend is no longer cut off at tablet width |
| New | The arrow keys move between slices, and screen readers get the chart's name and values |
| Fixed in the shared tooltip | The bubble could cover the slice under the pointer, which ended the hover and closed the bubble. The pointer now passes through it (`ChartTooltip` in [chart-parts.tsx](../src/ds/patterns/chart-parts.tsx)). No prop changed |

A failed request now shows an error with Retry.

### Chunk 7: Leads overview

Done on 2026-12-25. Every chart on Leads › Overview now uses the shared components, in all six periods. No shared component changed. The call sites and line numbers in the sections below describe the code before this chunk.

| Was | Now |
|---|---|
| `PipelineHealthRing`, `PipelineDistribution` | `ProgressRing` (¾) + `RankedBarList`, in `LeadPipelineCard` |
| `RankedBarChart`, `CustomBarChart` | `RankedBarList`, in `LeadRankingCard` (sort, top 10, View all) |
| `AcquisitionGauge`, `CustomPieCharts` | `DonutChart`, in `LeadDonutCard` |
| `MonthlyLeadsChart`, `YearlyPerformanceAnalytics`, `MonthlyBarWithTarget` | `CartesianChart`, in `LeadTargetCard`. The old tooltip's extra figures are text under the chart |
| `YearlyStatusCountChart` | `CartesianChart` (stacked areas, or one stacked bar for a single month), in `LeadTrendCard` |

Deleted, with no users left: `AcquisitionGauge`, `CategorySunburst`, `LocationBubbleChart`, `YearlyGrowthChart`, `YearlyInsightsPanel`, `YearlyCumulativePerformance`.

Still on the old charts because other screens use them: `RankedBarChart`, `AnalyticsCard`, `PipelinePerformance` and `YearlyStatusCountChart` (Projects), `CustomPieCharts` (Dashboard), `CustomBarChart` (Contacts, Companies).


**How this was checked.** An import graph of `src` was built from the code (2,403 modules, 1,718 reachable from `src/main.tsx`). Every visual component was traced from its call sites to its route, and the live chart files were read. Every path and line number in this document was checked against the code at the commit above. The app and Storybook were not run, so anything about on-screen appearance is marked *not verified in a browser*.

**How to read it.** Sections 1 to 6 are findings from the code. Sections 7 to 10 are recommendations. Where a finding is a likely risk and not a proven fault, it says so.

**What counts as one occurrence.** One place in reachable code where a visual component is rendered. A wrapper is counted where it is used, not again inside itself. Calendars, date pickers and status badges are not counted. Calendars have their own document, the [Calendar Architecture Audit](CALENDAR_ARCHITECTURE_AUDIT.md).

---

## 1. Executive Summary

WiseTech has a good charting foundation in the design system, but only two screens use it. Almost every other chart was built separately, on one of three chart libraries or by hand.

| Measure | Count |
|---|---|
| Live visualization occurrences | 324 |
| Call sites that render nothing (charts switched off) | 11 |
| Unique live components | 99 |
| Occurrences drawn by a chart library | 59, from 21 components |
| Chart libraries installed / actually drawing charts | 4 / 3 |
| Map library | 1 (Leaflet) |
| Design-system visual components | 6 (one has no app users) |
| Duplicated implementations | 68, doing 8 jobs |
| App modules with visuals | 20, plus shared forms |
| App modules with library charts | 12 |

**Main findings**

1. **Every visitor downloads every chart and map library, including on the sign-in page.** That is about 758 kB compressed. The cause is one static import of the dashboard.
2. **The same shape is built many times.** Pie and donut charts exist in 7 live versions besides the design-system one, and KPI tiles in 24.
3. **The Leads page changes chart engine when the period changes.** Daily, weekly and custom use ApexCharts. Monthly, yearly and all-time use ECharts and Recharts for the same metrics.
4. **None of the 19 charts outside the design system use colour tokens or handle dark mode**, although the app has a dark theme.
5. **Seven confirmed faults** were found, including a click action that never fires and an attendance label on the loan page (section 5.2).
6. **Seven installed packages can be removed now** because nothing uses them.

**Recommendation in one line:** keep Recharts inside the existing kit Chart as the only chart engine (already decided on 2026-11-03), add three small components, then retire ECharts first and ApexCharts second.

---

## 2. Technology Inventory

### 2.1 Libraries in use

All are direct dependencies in [package.json](../package.json).

| Library | Installed | Live use | Wrapped or direct | Assessment |
|---|---|---|---|---|
| `recharts` | 3.8.0 | 10 occurrences, 7 components | 5 components direct, 2 through the kit Chart | **Keep.** The chosen engine |
| `apexcharts`, `react-apexcharts` | 4.7.0, 1.9.0 | 35 occurrences, 10 components, plus 18 Metronic demo widgets | 6 shared wrappers, 2 in `Graphs.tsx`, 2 direct | Overlaps with Recharts |
| `echarts`, `echarts-for-react` | 6.1.0, 3.0.6 | 14 occurrences, 4 components | 1 shared wrapper, 3 direct | Overlaps with Recharts. The largest chunk |
| `chart.js`, `@types/chart.js` | 4.3.0, 2.9.37 | **None.** Only registered in [main.tsx:33](../src/main.tsx#L33) and [main.tsx:78](../src/main.tsx#L78) | – | Unused |
| `leaflet`, `react-leaflet` | 1.9.4, 5.0.0 | 4 map occurrences, 2 components, plus the address picker (4 sites) | Direct | Keep. No overlap with charts |

### 2.2 Installed but never imported

| Package | Installed | Evidence |
|---|---|---|
| `react-leaflet-cluster` | 4.1.3 | No import in `src`, `scripts`, `devtools` or `e2e` |
| `supercluster`, `@types/supercluster` | 8.0.1, 7.1.3 | No import |
| `@react-google-maps/api` | 2.20.8 | Named only in [vite.config.ts:135](../vite.config.ts#L135) |
| `@vis.gl/react-google-maps` | 1.8.3 | Named only in [vite.config.ts:135](../vite.config.ts#L135) |

With `chart.js` and its types, that makes **seven removable packages**. `@types/chart.js` also brings in `moment`.

Despite its name, [GoogleMaps.tsx](../src/app/pages/employee/attendance/personal/views/overview/GoogleMaps.tsx) uses Leaflet.

### 2.3 Transitive packages

| Package | Comes from |
|---|---|
| `d3-*`, `victory-vendor` | Recharts |
| `zrender` | ECharts |
| `@svgdotjs/*`, `@yr/monotone-cubic-spline` | ApexCharts |

D3 (direct), Nivo, Visx, Tremor, Highcharts and MUI X Charts are not installed.

### 2.4 Visuals with no chart library

| Technique | Occurrences | Components |
|---|---|---|
| CSS bars, tiles and lists | 113 | 48 |
| Hand-written SVG (rings, sparklines, small charts) | 18 | 11 |
| MUI (`LinearProgress`, `StatTile`, KPI cards) | 60 | 11 |
| Design-system components | 65 | 6 |
| Table with score columns | 5 | 1 |

`<canvas>` is used only for decorative backgrounds: [BackgroundEngine.tsx:50](../src/components/background/BackgroundEngine.tsx#L50) and [liquid-swirl.tsx:340](../src/ds/effects/liquid-swirl.tsx#L340).

### 2.5 Download cost

Measured on the local production build of 2026-12-11.

| Chunk | Raw | Compressed (gzip) | Contents |
|---|---|---|---|
| `vendor-echarts` | 1,136 kB | 373 kB | ECharts |
| `vendor-charts` | 1,173 kB | 334 kB | ApexCharts, Recharts, chart.js |
| `vendor-maps` | 161 kB | 51 kB | Leaflet |

The build's `index.html` preloads all three, so they download before sign-in. The chain is:

1. [AppRoutes.tsx:13](../src/app/routing/AppRoutes.tsx#L13) imports `PrivateRoutes` statically.
2. [PrivateRoutes.tsx:8](../src/app/routing/PrivateRoutes.tsx#L8) imports `DashboardWrapper` statically, while most other pages there use `lazy()`.
3. The dashboard imports ECharts, ApexCharts and Leaflet.
4. Separately, [main.tsx:33](../src/main.tsx#L33) imports chart.js at startup.

The comment at [vite.config.ts:128](../vite.config.ts#L128) says only lazy routes import ECharts. That is no longer true. The chart.js and dashboard problem was already reported in [CODEBASE_AUDIT_2026-11-17.md](CODEBASE_AUDIT_2026-11-17.md) (item C2) and is still open.

---

## 3. Complete Application Usage Inventory

### 3.1 Totals by module

| Module | Live occurrences | Components | Of which library charts | Switched off |
|---|---|---|---|---|
| Dashboard | 14 | 8 | 6 | – |
| Attendance & Leave | 64 | 17 | 9 | 11 |
| Leads | 24 | 12 | 19 | – |
| Leads + Projects (shared analytics) | 7 | 3 | 5 | – |
| Projects | 6 | 4 | 3 | – |
| Lead / Project detail | 28 | 12 | – | – |
| Companies | 7 | 7 | 3 | – |
| Contacts | 4 | 3 | 1 | – |
| Tasks | 20 | 6 | 4 | – |
| KPI | 19 | 4 | – | – |
| Salary & Payroll | 12 | 9 | 2 | – |
| Increment | 7 | 6 | 1 | – |
| Loans | 1 | 1 | 1 | – |
| Reimbursements | 22 | 4 | 4 | – |
| Billing | 26 | 7 | 1 | – |
| Recruitment | 8 | 4 | – | – |
| Gift management | 16 | 4 | – | – |
| Meetings & Calendar | 5 | 4 | – | – |
| Documents | 6 | 2 | – | – |
| Organization & Settings | 17 | 3 | – | – |
| Company profile | 2 | 2 | – | – |
| Shared forms & wizards | 9 | 3 | – | – |
| **Total** | **324** | **99 unique** | **59** | **11** |

### 3.2 Reading the tables

- **Used at** links to every call site. **Defined in** is the component's file. Paths are relative to `src/`.
- **Implementation:** *Kit* = design system. *Shared* = reused app component. *Direct* = calls the library itself. *Page-local* or *Inline* = exists only for that screen.
- **Data source:** no mock data was found in the live visuals that were traced. "API" names the service where it was traced, "Redux" means it is loaded into the store first, and "Page data (props)" means the parent passes it in. The one mock-data file is unused (section 6.2).
- **Storybook:** *Yes* = the component has stories. *Base only* = only the kit Chart underneath has stories.
- **Status:** *Active* = in use. *Legacy* = uses ApexCharts or ECharts, which are due to be retired. *Duplicated (n)* = belongs to duplicate group n in section 6.1. *Disabled* = called but renders nothing. Unused components are listed in section 6.2.

### 3.3 Inventory by module

#### Dashboard

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| KpiStatCard | `/dashboard` | [LeadAnalyticsPanel.tsx:60](../src/app/pages/dashboard/leadAnalytics/LeadAnalyticsPanel.tsx#L60) | [app/pages/dashboard/leadAnalytics/KpiStatCard.tsx](../src/app/pages/dashboard/leadAnalytics/KpiStatCard.tsx) | KPI card + sparkline | None (SVG) | Shared (leads only) | API → computed | Medium | No | Active, Duplicated (3) |
| LeadStatusFunnel | `/dashboard` | [LeadAnalyticsPanel.tsx:83](../src/app/pages/dashboard/leadAnalytics/LeadAnalyticsPanel.tsx#L83) | [app/pages/dashboard/leadAnalytics/LeadStatusFunnel.tsx](../src/app/pages/dashboard/leadAnalytics/LeadStatusFunnel.tsx) | Funnel | ECharts | Direct | API getLeadsByStatusAnalytics | Low | No | Active, Legacy |
| LeadServiceTreemap | `/dashboard` | [LeadAnalyticsPanel.tsx:96](../src/app/pages/dashboard/leadAnalytics/LeadAnalyticsPanel.tsx#L96) | [app/pages/dashboard/leadAnalytics/LeadServiceTreemap.tsx](../src/app/pages/dashboard/leadAnalytics/LeadServiceTreemap.tsx) | Treemap | ECharts | Direct | API getLeadsByServiceAnalytics | Low | No | Active, Legacy |
| CustomPieCharts (LeadsCustomGraph) | `/dashboard` | [DashboardGraph.tsx:312](../src/app/pages/dashboard/DashboardGraph.tsx#L312), [:338](../src/app/pages/dashboard/DashboardGraph.tsx#L338), [:359](../src/app/pages/dashboard/DashboardGraph.tsx#L359), [:380](../src/app/pages/dashboard/DashboardGraph.tsx#L380) | [app/pages/employee/leads/overview/commonComponents/LeadsCustomGraph.tsx](../src/app/pages/employee/leads/overview/commonComponents/LeadsCustomGraph.tsx) | Pie ×3, donut ×1 | ApexCharts | Shared wrapper | API getLeadsByProjectCategoryAnalytics, getProjectStatusCount, getProjectTeamCount, getProjectCategoryCount | Medium | No | Active, Legacy, Duplicated (1) |
| EmployeeStatGrid | `/dashboard` | [DashboardDailyAttendanceOverview.tsx:947](../src/app/pages/dashboard/DashboardDailyAttendanceOverview.tsx#L947) | [app/modules/common/components/EmployeeStatGrid.tsx](../src/app/modules/common/components/EmployeeStatGrid.tsx) | KPI tiles (head counts) | None (CSS) | Shared | API, computed | High | No | Active, Duplicated (3) |
| StatCard | `/dashboard`, `/employee/attendance-and-leaves` | [AttendanceOverview.tsx:119](../src/app/pages/employee/attendance/personal/views/overview/AttendanceOverview.tsx#L119), [:128](../src/app/pages/employee/attendance/personal/views/overview/AttendanceOverview.tsx#L128), [:136](../src/app/pages/employee/attendance/personal/views/overview/AttendanceOverview.tsx#L136), [:144](../src/app/pages/employee/attendance/personal/views/overview/AttendanceOverview.tsx#L144) | [ds/patterns/stat-card.tsx](../src/ds/patterns/stat-card.tsx) | KPI card | Kit | Kit | API, computed | High | Yes | Active |
| PerformanceBadge (ScoreBar) | `/dashboard` | [DashboardWrapper.tsx:241](../src/app/pages/dashboard/DashboardWrapper.tsx#L241) | [app/pages/employee/kpis/personal/components/PerformanceBadge.tsx](../src/app/pages/employee/kpis/personal/components/PerformanceBadge.tsx) | Score + segment bar | None (CSS) | Shared (KPI) | Redux KPI statistics | Medium | No | Active, Duplicated (5) |
| GoogleMaps (Leaflet) | `/dashboard`, `/employee/attendance-and-leaves` | [MarkAttendance.tsx:1041](../src/app/pages/employee/attendance/personal/views/overview/MarkAttendance.tsx#L1041) | [app/pages/employee/attendance/personal/views/overview/GoogleMaps.tsx](../src/app/pages/employee/attendance/personal/views/overview/GoogleMaps.tsx) | Map (check-in location) | Leaflet | Direct | Browser location | Low | No | Active |

#### Attendance & Leave

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| Donut | `/employee/attendance-and-leaves`, `/employees/attendance-and-leaves`, `/my-team/overview`, `/employees/:employeeId` | [Weekly.tsx:387](../src/app/pages/employee/attendance/personal/views/my-attendance/Weekly.tsx#L387)<br>[Monthly.tsx:335](../src/app/pages/employee/attendance/personal/views/my-attendance/Monthly.tsx#L335)<br>[Yearly.tsx:320](../src/app/pages/employee/attendance/personal/views/my-attendance/Yearly.tsx#L320)<br>[Custom.tsx:299](../src/app/pages/employee/attendance/personal/views/my-attendance/Custom.tsx#L299) | [app/modules/common/components/Graphs.tsx](../src/app/modules/common/components/Graphs.tsx) | Donut + legend bars | ApexCharts | Shared (attendance) | Redux attendance statistics | Low | No | Active, Legacy, Duplicated (1) |
| Polar | `/employee/attendance-and-leaves`, `/employees/attendance-and-leaves`, `/my-team/overview`, `/employees/:employeeId` | [Daily.tsx:120](../src/app/pages/employee/attendance/personal/views/my-attendance/Daily.tsx#L120)<br>[Weekly.tsx:389](../src/app/pages/employee/attendance/personal/views/my-attendance/Weekly.tsx#L389)<br>[Monthly.tsx:337](../src/app/pages/employee/attendance/personal/views/my-attendance/Monthly.tsx#L337)<br>[Yearly.tsx:322](../src/app/pages/employee/attendance/personal/views/my-attendance/Yearly.tsx#L322)<br>[Custom.tsx:301](../src/app/pages/employee/attendance/personal/views/my-attendance/Custom.tsx#L301) | [app/modules/common/components/Graphs.tsx](../src/app/modules/common/components/Graphs.tsx) | Donut | ApexCharts | Shared (attendance) | Redux attendance statistics | Low | No | Active, Legacy, Duplicated (1) |
| ProgessBar | `/employee/attendance-and-leaves`, `/employees/attendance-and-leaves`, `/my-team/overview`, `/employees/:employeeId` | [Daily.tsx:108](../src/app/pages/employee/attendance/personal/views/my-attendance/Daily.tsx#L108) | [app/modules/common/components/Graphs.tsx](../src/app/modules/common/components/Graphs.tsx) | Progress ring | None (SVG) | Shared (attendance) | Redux attendance statistics | Low | No | Active, Duplicated (6) |
| StokedCircle | `/employee/attendance-and-leaves`, `/employees/attendance-and-leaves`, `/my-team/overview`, `/employees/:employeeId` | [Monthly.tsx:338](../src/app/pages/employee/attendance/personal/views/my-attendance/Monthly.tsx#L338)<br>[Yearly.tsx:323](../src/app/pages/employee/attendance/personal/views/my-attendance/Yearly.tsx#L323)<br>[Custom.tsx:302](../src/app/pages/employee/attendance/personal/views/my-attendance/Custom.tsx#L302) | [app/modules/common/components/Graphs.tsx](../src/app/modules/common/components/Graphs.tsx) | Half gauge | None (SVG) | Shared (attendance) | Redux attendance statistics | Low | No | Active, Duplicated (6) |
| MultipleRadialBar | `/employee/attendance-and-leaves`, `/employees/attendance-and-leaves`, `/my-team/overview`, `/employees/:employeeId` | [Weekly.tsx:388](../src/app/pages/employee/attendance/personal/views/my-attendance/Weekly.tsx#L388)<br>[Monthly.tsx:336](../src/app/pages/employee/attendance/personal/views/my-attendance/Monthly.tsx#L336)<br>[Yearly.tsx:321](../src/app/pages/employee/attendance/personal/views/my-attendance/Yearly.tsx#L321)<br>[Custom.tsx:300](../src/app/pages/employee/attendance/personal/views/my-attendance/Custom.tsx#L300) | [app/modules/common/components/Graphs.tsx](../src/app/modules/common/components/Graphs.tsx) | Ranked CSS bars | None (CSS) | Shared (attendance) | Redux attendance statistics | Low | No | Active, Duplicated (7) |
| StreakIndicator | `/employee/attendance-and-leaves`, `/employees/attendance-and-leaves`, `/my-team/overview`, `/employees/:employeeId` | [Monthly.tsx:339](../src/app/pages/employee/attendance/personal/views/my-attendance/Monthly.tsx#L339)<br>[Yearly.tsx:324](../src/app/pages/employee/attendance/personal/views/my-attendance/Yearly.tsx#L324)<br>[Custom.tsx:303](../src/app/pages/employee/attendance/personal/views/my-attendance/Custom.tsx#L303)<br>[StatisticsOverview.tsx:44](../src/app/pages/employee/attendance/personal/views/overview/StatisticsOverview.tsx#L44) | [app/modules/common/components/Graphs.tsx](../src/app/modules/common/components/Graphs.tsx) | Progress bar | None (CSS) | Shared (attendance) | Redux attendance statistics | Low | No | Active, Duplicated (5) |
| TotalWorkingTime | `/employee/attendance-and-leaves`, `/employees/attendance-and-leaves`, `/my-team/overview`, `/employees/:employeeId` | [Daily.tsx:119](../src/app/pages/employee/attendance/personal/views/my-attendance/Daily.tsx#L119)<br>[Weekly.tsx:403](../src/app/pages/employee/attendance/personal/views/my-attendance/Weekly.tsx#L403)<br>[Monthly.tsx:343](../src/app/pages/employee/attendance/personal/views/my-attendance/Monthly.tsx#L343)<br>[Yearly.tsx:329](../src/app/pages/employee/attendance/personal/views/my-attendance/Yearly.tsx#L329)<br>[Custom.tsx:308](../src/app/pages/employee/attendance/personal/views/my-attendance/Custom.tsx#L308) | [app/modules/common/components/Graphs.tsx](../src/app/modules/common/components/Graphs.tsx) | Progress bar | None (CSS) | Shared (attendance) | Redux attendance statistics | Low | No | Active, Duplicated (5) |
| Dumbell | `/employee/attendance-and-leaves`, `/employees/attendance-and-leaves`, `/my-team/overview`, `/employees/:employeeId` | [Weekly.tsx:393](../src/app/pages/employee/attendance/personal/views/my-attendance/Weekly.tsx#L393)<br>[Monthly.tsx:346](../src/app/pages/employee/attendance/personal/views/my-attendance/Monthly.tsx#L346) | [app/modules/common/components/Graphs.tsx](../src/app/modules/common/components/Graphs.tsx) | Dumbbell (renders nothing) | None (CSS) | Shared (attendance) | Redux attendance statistics | Low | No | Disabled |
| Bar | `/employee/attendance-and-leaves`, `/employees/attendance-and-leaves`, `/my-team/overview`, `/employees/:employeeId` | [Weekly.tsx:396](../src/app/pages/employee/attendance/personal/views/my-attendance/Weekly.tsx#L396)<br>[Monthly.tsx:347](../src/app/pages/employee/attendance/personal/views/my-attendance/Monthly.tsx#L347)<br>[Yearly.tsx:332](../src/app/pages/employee/attendance/personal/views/my-attendance/Yearly.tsx#L332)<br>[Custom.tsx:311](../src/app/pages/employee/attendance/personal/views/my-attendance/Custom.tsx#L311)<br>[OverviewView.tsx:398](../src/app/pages/employee/attendance/admin/OverviewView.tsx#L398) | [app/modules/common/components/Graphs.tsx](../src/app/modules/common/components/Graphs.tsx) | Bar (renders nothing) | None (CSS) | Shared (attendance) | Redux attendance statistics | Low | No | Disabled |
| HeatMap | `/employee/attendance-and-leaves`, `/employees/attendance-and-leaves`, `/my-team/overview`, `/employees/:employeeId` | [Weekly.tsx:406](../src/app/pages/employee/attendance/personal/views/my-attendance/Weekly.tsx#L406)<br>[Monthly.tsx:348](../src/app/pages/employee/attendance/personal/views/my-attendance/Monthly.tsx#L348)<br>[Yearly.tsx:333](../src/app/pages/employee/attendance/personal/views/my-attendance/Yearly.tsx#L333)<br>[Custom.tsx:312](../src/app/pages/employee/attendance/personal/views/my-attendance/Custom.tsx#L312) | [app/modules/common/components/Graphs.tsx](../src/app/modules/common/components/Graphs.tsx) | Calendar heatmap (renders nothing) | None (CSS) | Shared (attendance) | Redux attendance statistics | Low | No | Disabled |
| OverviewProgessBar | `/employee/attendance-and-leaves` | [StatisticsOverview.tsx:42](../src/app/pages/employee/attendance/personal/views/overview/StatisticsOverview.tsx#L42) | [app/pages/employee/attendance/personal/views/overview/StatisticsOverview.tsx](../src/app/pages/employee/attendance/personal/views/overview/StatisticsOverview.tsx) | Progress ring | None (SVG) | Page-local | API fetchEmpAttendanceStatistics | Low | No | Active, Duplicated (6) |
| OverviewAttendance | `/employee/attendance-and-leaves` | [StatisticsOverview.tsx:43](../src/app/pages/employee/attendance/personal/views/overview/StatisticsOverview.tsx#L43) | [app/pages/employee/attendance/personal/views/overview/StatisticsOverview.tsx](../src/app/pages/employee/attendance/personal/views/overview/StatisticsOverview.tsx) | Progress bar + counts | None (CSS) | Page-local | Redux, API fetchEmpYearlyStatistics | Low | No | Active, Duplicated (5) |
| StatCard | `/employee/attendance-and-leaves`, `/employees/attendance-and-leaves`, `/my-team/overview`, `/employees/:employeeId` | [Overview.tsx:1431](../src/app/pages/employee/attendance/admin/views/overview/Overview.tsx#L1431)<br>[AllTimeRecords.tsx:137](../src/app/pages/employee/attendance/personal/views/overview/AllTimeRecords.tsx#L137)<br>[CurrentYearOverview.tsx:182](../src/app/pages/employee/attendance/personal/views/overview/CurrentYearOverview.tsx#L182), [:183](../src/app/pages/employee/attendance/personal/views/overview/CurrentYearOverview.tsx#L183), [:184](../src/app/pages/employee/attendance/personal/views/overview/CurrentYearOverview.tsx#L184), [:186](../src/app/pages/employee/attendance/personal/views/overview/CurrentYearOverview.tsx#L186) | [ds/patterns/stat-card.tsx](../src/ds/patterns/stat-card.tsx) | KPI card | Kit | Kit | Redux / API | High | Yes | Active |
| EmployeeStatGrid | `/employees/attendance-and-leaves`, `/my-team/overview` | [Overview.tsx:609](../src/app/pages/employee/attendance/admin/views/overview/Overview.tsx#L609) | [app/modules/common/components/EmployeeStatGrid.tsx](../src/app/modules/common/components/EmployeeStatGrid.tsx) | KPI tiles (head counts) | None (CSS) | Shared | API, computed | High | No | Active, Duplicated (3) |
| DayBreakdown | `/employees/attendance-and-leaves`, `/my-team/overview` | [PeriodAttendanceSummary.tsx:484](../src/app/pages/employee/attendance/admin/views/overview/PeriodAttendanceSummary.tsx#L484) | [app/pages/employee/attendance/admin/views/overview/PeriodAttendanceSummary.tsx](../src/app/pages/employee/attendance/admin/views/overview/PeriodAttendanceSummary.tsx) | Per-day breakdown | None (CSS) | Page-local | API, computed | Low | No | Active |
| StatTile (Tailwind) | `/employee/attendance-and-leaves` | [AttendanceCalendarPanel.tsx:179](../src/app/pages/employee/attendance/personal/views/overview/calendar/AttendanceCalendarPanel.tsx#L179) | [app/modules/common/components/ui/tw/Patterns.tsx](../src/app/modules/common/components/ui/tw/Patterns.tsx) | Stat tile | None (CSS) | Shared | Computed | Medium | No | Active, Duplicated (3) |
| TimeStat | `/employees/attendance-and-leaves` | [DailyShiftTime.tsx:576](../src/app/pages/employee/attendance/AttendanceConfig/component/DailyShiftTime.tsx#L576), [:577](../src/app/pages/employee/attendance/AttendanceConfig/component/DailyShiftTime.tsx#L577), [:612](../src/app/pages/employee/attendance/AttendanceConfig/component/DailyShiftTime.tsx#L612) | [app/pages/employee/attendance/AttendanceConfig/component/DailyShiftTime.tsx](../src/app/pages/employee/attendance/AttendanceConfig/component/DailyShiftTime.tsx) | Stat tile | None (CSS) | Page-local | Computed | Low | No | Active, Duplicated (3) |
| LeaveBalanceItem | `/employee/attendance-and-leaves`, `/employees/attendance-and-leaves`, `/my-team/overview`, `/employees/:employeeId` | [BalanceProgress.tsx:590](../src/app/pages/employee/attendance/personal/views/my-leaves/BalanceProgress.tsx#L590), [:612](../src/app/pages/employee/attendance/personal/views/my-leaves/BalanceProgress.tsx#L612) | [app/pages/employee/attendance/personal/views/my-leaves/LeaveBalanceItem.tsx](../src/app/pages/employee/attendance/personal/views/my-leaves/LeaveBalanceItem.tsx) | Progress bar | None (CSS) | Page-local | API, computed | Low | No | Active, Duplicated (5) |
| Leave split bar (inline) | `/employee/attendance-and-leaves`, `/employees/attendance-and-leaves`, `/my-team/overview`, `/employees/:employeeId`, `/employees/calendar`, `/my-team/approvals` | [ApplyLeave.tsx:717](../src/app/pages/employee/attendance/personal/views/my-leaves/ApplyLeave.tsx#L717) | [app/pages/employee/attendance/personal/views/my-leaves/ApplyLeave.tsx](../src/app/pages/employee/attendance/personal/views/my-leaves/ApplyLeave.tsx) | Stacked segment bar | None (CSS) | Inline | Computed | Low | No | Active, Duplicated (4) |
| StatTile (MUI) | `/employees/attendance-and-leaves` (settings dialogs; the FAQ dialog also opens on /finance/loans and the organization profile) | [FaqSectionManagerDialog.tsx:182](../src/app/modules/faqs/FaqSectionManagerDialog.tsx#L182), [:185](../src/app/modules/faqs/FaqSectionManagerDialog.tsx#L185), [:188](../src/app/modules/faqs/FaqSectionManagerDialog.tsx#L188)<br>[DeductionRules.tsx:287](../src/app/pages/company/settings/DeductionRules.tsx#L287), [:290](../src/app/pages/company/settings/DeductionRules.tsx#L290), [:293](../src/app/pages/company/settings/DeductionRules.tsx#L293)<br>[SandwhichLeave.tsx:786](../src/app/pages/company/settings/SandwhichLeave.tsx#L786), [:787](../src/app/pages/company/settings/SandwhichLeave.tsx#L787), [:788](../src/app/pages/company/settings/SandwhichLeave.tsx#L788), [:789](../src/app/pages/company/settings/SandwhichLeave.tsx#L789)<br>[AddonLeavesModal.tsx:166](../src/app/pages/employee/attendance/AttendanceConfig/component/AddonLeavesModal.tsx#L166), [:169](../src/app/pages/employee/attendance/AttendanceConfig/component/AddonLeavesModal.tsx#L169), [:172](../src/app/pages/employee/attendance/AttendanceConfig/component/AddonLeavesModal.tsx#L172)<br>[LeavePolicyModal.tsx:309](../src/app/pages/employee/attendance/AttendanceConfig/component/LeavePolicyModal.tsx#L309), [:312](../src/app/pages/employee/attendance/AttendanceConfig/component/LeavePolicyModal.tsx#L312), [:315](../src/app/pages/employee/attendance/AttendanceConfig/component/LeavePolicyModal.tsx#L315), [:318](../src/app/pages/employee/attendance/AttendanceConfig/component/LeavePolicyModal.tsx#L318), [:321](../src/app/pages/employee/attendance/AttendanceConfig/component/LeavePolicyModal.tsx#L321)<br>[LeaveTypesBalanceModal.tsx:199](../src/app/pages/employee/attendance/AttendanceConfig/component/LeaveTypesBalanceModal.tsx#L199), [:202](../src/app/pages/employee/attendance/AttendanceConfig/component/LeaveTypesBalanceModal.tsx#L202), [:205](../src/app/pages/employee/attendance/AttendanceConfig/component/LeaveTypesBalanceModal.tsx#L205) | [app/modules/common/components/ui/patterns.tsx](../src/app/modules/common/components/ui/patterns.tsx) | Stat tile | MUI | Shared | Page data | High | No | Active, Duplicated (3) |

#### Leads

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| CustomPieCharts (LeadsCustomGraph) | `/leads/<tab>` | [Custom.tsx:691](../src/app/pages/employee/leads/overview/components/Custom.tsx#L691), [:714](../src/app/pages/employee/leads/overview/components/Custom.tsx#L714), [:754](../src/app/pages/employee/leads/overview/components/Custom.tsx#L754), [:779](../src/app/pages/employee/leads/overview/components/Custom.tsx#L779), [:802](../src/app/pages/employee/leads/overview/components/Custom.tsx#L802), [:829](../src/app/pages/employee/leads/overview/components/Custom.tsx#L829) | [app/pages/employee/leads/overview/commonComponents/LeadsCustomGraph.tsx](../src/app/pages/employee/leads/overview/commonComponents/LeadsCustomGraph.tsx) | Pie ×2, donut ×4 | ApexCharts | Shared wrapper | API getLeadsBy…Analytics | Medium | No | Active, Legacy, Duplicated (1) |
| CustomBarChart | `/leads/<tab>` | [Custom.tsx:858](../src/app/pages/employee/leads/overview/components/Custom.tsx#L858) | [app/pages/employee/projects/commonComponents/BarChart.tsx](../src/app/pages/employee/projects/commonComponents/BarChart.tsx) | Column | ApexCharts | Shared wrapper | API getLeadsBy…Analytics | Medium | No | Active, Legacy |
| YearlyStatusCountChart | `/leads/<tab>` | [Custom.tsx:738](../src/app/pages/employee/leads/overview/components/Custom.tsx#L738), [:890](../src/app/pages/employee/leads/overview/components/Custom.tsx#L890), [:901](../src/app/pages/employee/leads/overview/components/Custom.tsx#L901)<br>[MonthlyLeadsTrend.tsx:69](../src/app/pages/employee/leads/overview/components/MonthlyLeadsTrend.tsx#L69) | [app/pages/employee/projects/commonComponents/YearlyStatusCountChart.tsx](../src/app/pages/employee/projects/commonComponents/YearlyStatusCountChart.tsx) | Area | ApexCharts | Shared wrapper | API getMonthlyLeadAnalytics, getMonthlyLeadsByReferralSources, getMonthlyLeadsByDirectSources | High | No | Active, Legacy |
| MonthlyLeadsChart | `/leads/<tab>` | [Monthly.tsx:672](../src/app/pages/employee/leads/overview/components/Monthly.tsx#L672) | [app/pages/employee/leads/overview/components/charts/MonthlyLeadsChart.tsx](../src/app/pages/employee/leads/overview/components/charts/MonthlyLeadsChart.tsx) | Line vs target | Recharts | Direct | API getDailyMonthlyRunRate | Low | No | Active, Duplicated (2) |
| MonthlyBarWithTarget | `/leads/<tab>` | [Yearly.tsx:607](../src/app/pages/employee/leads/overview/components/Yearly.tsx#L607) | [app/pages/employee/leads/overview/components/charts/MonthlyBarWithTarget.tsx](../src/app/pages/employee/leads/overview/components/charts/MonthlyBarWithTarget.tsx) | Bar + line (target) | Recharts | Direct | API getMonthlyLeadAnalytics | Low | No | Active, Duplicated (2) |
| YearlyPerformanceAnalytics | `/leads/<tab>` | [Yearly.tsx:604](../src/app/pages/employee/leads/overview/components/Yearly.tsx#L604) | [app/pages/employee/leads/overview/components/charts/YearlyPerformanceAnalytics.tsx](../src/app/pages/employee/leads/overview/components/charts/YearlyPerformanceAnalytics.tsx) | Cumulative line vs target | Recharts | Direct | API getMonthlyLeadAnalytics, getMonthlyTargets | Low | No | Active, Duplicated (2) |
| RankedBarChart | `/leads/<tab>` | [ClientAnalysisSection.tsx:231](../src/app/pages/dashboard/leadAnalytics/ClientAnalysisSection.tsx#L231)<br>[LeadOverviewDashboard.tsx:262](../src/app/pages/dashboard/leadAnalytics/LeadOverviewDashboard.tsx#L262) | [app/pages/dashboard/leadAnalytics/RankedBarChart.tsx](../src/app/pages/dashboard/leadAnalytics/RankedBarChart.tsx) | Ranked horizontal bar | ECharts | Shared wrapper | API getLeadsByExternalReferralAnalytics, getLeadsByCancellationReasonAnalytics | High | No | Active, Legacy, Duplicated (7) |
| AcquisitionGauge | `/leads/<tab>` | [LeadOverviewDashboard.tsx:288](../src/app/pages/dashboard/leadAnalytics/LeadOverviewDashboard.tsx#L288), [:301](../src/app/pages/dashboard/leadAnalytics/LeadOverviewDashboard.tsx#L301), [:314](../src/app/pages/dashboard/leadAnalytics/LeadOverviewDashboard.tsx#L314) | [app/pages/dashboard/leadAnalytics/AcquisitionGauge.tsx](../src/app/pages/dashboard/leadAnalytics/AcquisitionGauge.tsx) | Half donut | ECharts | Direct | API getLeadsBySourceAnalytics and source breakdowns | Medium | No | Active, Legacy |
| KpiStatCard | `/leads/<tab>` | [LeadOverviewDashboard.tsx:178](../src/app/pages/dashboard/leadAnalytics/LeadOverviewDashboard.tsx#L178) | [app/pages/dashboard/leadAnalytics/KpiStatCard.tsx](../src/app/pages/dashboard/leadAnalytics/KpiStatCard.tsx) | KPI card + sparkline | None (SVG) | Shared (leads only) | API → computed | Medium | No | Active, Duplicated (3) |
| CompositionBar | Lead import dialog (/leads, `/projects`, `/dashboard)` | [AnalysisSummary.tsx:176](../src/app/pages/employee/leads/lead/legacy-migration/AnalysisSummary.tsx#L176) | [app/pages/employee/leads/lead/legacy-migration/AnalysisSummary.tsx](../src/app/pages/employee/leads/lead/legacy-migration/AnalysisSummary.tsx) | Stacked segment bar | None (CSS) | Page-local | API import analysis | Low | No | Active, Duplicated (4) |
| FieldList | Lead import dialog (/leads, `/projects`, `/dashboard)` | [AnalysisSummary.tsx:196](../src/app/pages/employee/leads/lead/legacy-migration/AnalysisSummary.tsx#L196)<br>[MigrationSummary.tsx:90](../src/app/pages/employee/leads/lead/legacy-migration/MigrationSummary.tsx#L90) | [app/pages/employee/leads/lead/legacy-migration/summaryChrome.tsx](../src/app/pages/employee/leads/lead/legacy-migration/summaryChrome.tsx) | Ranked CSS bars | None (CSS) | Page-local | API import analysis | Low | No | Active, Duplicated (7) |
| LinearProgress | Lead import dialog (/leads, `/projects`, `/dashboard)` | [MigrationResult.tsx:85](../src/app/pages/employee/leads/lead/legacy-migration/MigrationResult.tsx#L85) | MUI package | Progress bar | MUI | Direct | API import progress | – | No | Active, Duplicated (5) |

#### Leads + Projects (shared analytics)

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| RankedBarChart (ServiceCategoryTabs) | `/leads/<tab>`, `/projects/<tab>` | [ServiceCategoryTabs.tsx:97](../src/app/pages/dashboard/leadAnalytics/ServiceCategoryTabs.tsx#L97) | [app/pages/dashboard/leadAnalytics/RankedBarChart.tsx](../src/app/pages/dashboard/leadAnalytics/RankedBarChart.tsx) | Ranked horizontal bar | ECharts | Shared wrapper | API service / category analytics | High | No | Active, Legacy, Duplicated (7) |
| RankedBarChart (LeadByLocationChart) | `/leads/<tab>`, `/projects/<tab>` | [LeadByLocationChart.tsx:347](../src/app/pages/employee/leads/overview/commonComponents/LeadByLocationChart.tsx#L347), [:368](../src/app/pages/employee/leads/overview/commonComponents/LeadByLocationChart.tsx#L368), [:389](../src/app/pages/employee/leads/overview/commonComponents/LeadByLocationChart.tsx#L389), [:410](../src/app/pages/employee/leads/overview/commonComponents/LeadByLocationChart.tsx#L410) | [app/pages/dashboard/leadAnalytics/RankedBarChart.tsx](../src/app/pages/dashboard/leadAnalytics/RankedBarChart.tsx) | Ranked horizontal bar ×4 (country, state, city, locality) | ECharts | Shared wrapper | API getLeadsByLocationAnalytics | High | No | Active, Legacy, Duplicated (7) |
| PipelineHealthRing | `/leads/<tab>`, `/projects/<tab>` | [PipelinePerformance.tsx:434](../src/app/pages/dashboard/leadAnalytics/PipelinePerformance.tsx#L434) | [app/pages/dashboard/leadAnalytics/PipelineHealthRing.tsx](../src/app/pages/dashboard/leadAnalytics/PipelineHealthRing.tsx) | Arc gauge | None (SVG) | Shared (pipeline) | API → computed score | Medium | No | Active, Duplicated (6) |
| PipelineDistribution | `/leads/<tab>`, `/projects/<tab>` | [PipelinePerformance.tsx:462](../src/app/pages/dashboard/leadAnalytics/PipelinePerformance.tsx#L462) | [app/pages/dashboard/leadAnalytics/PipelineDistribution.tsx](../src/app/pages/dashboard/leadAnalytics/PipelineDistribution.tsx) | Progress rows by status | None (CSS) | Shared (pipeline) | API → computed | Medium | No | Active, Duplicated (7) |

#### Projects

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| YearlyStatusCountChart | `/projects/<tab>` | [ProjectOverview.tsx:540](../src/app/pages/employee/projects/overview/ProjectOverview.tsx#L540) | [app/pages/employee/projects/commonComponents/YearlyStatusCountChart.tsx](../src/app/pages/employee/projects/commonComponents/YearlyStatusCountChart.tsx) | Area | ApexCharts | Shared wrapper | API getProjectStatusCountYearly | High | No | Active, Legacy |
| RankedBarChart | `/projects/<tab>` | [ProjectTeamsSection.tsx:173](../src/app/pages/employee/projects/overview/ProjectTeamsSection.tsx#L173), [:194](../src/app/pages/employee/projects/overview/ProjectTeamsSection.tsx#L194) | [app/pages/dashboard/leadAnalytics/RankedBarChart.tsx](../src/app/pages/dashboard/leadAnalytics/RankedBarChart.tsx) | Ranked horizontal bar | ECharts | Shared wrapper | API getProjectTeamCount, getProjectExternalTeamCount | High | No | Active, Legacy, Duplicated (7) |
| StatCard | `/projects/<tab>` | [ProjectTablePage.tsx:692](../src/app/pages/employee/projects/table/ProjectTablePage.tsx#L692), [:694](../src/app/pages/employee/projects/table/ProjectTablePage.tsx#L694) | [ds/patterns/stat-card.tsx](../src/ds/patterns/stat-card.tsx) | KPI card | Kit | Kit | Redux / API | High | Yes | Active |
| Maps (Map.tsx) | `/projects/<tab>` | [ProjectsMain.tsx:71](../src/app/pages/employee/projects/ProjectsMain.tsx#L71) | [app/pages/employee/companies/companyOverview/components/Map.tsx](../src/app/pages/employee/companies/companyOverview/components/Map.tsx) | Geographic map (markers) | Leaflet | Direct | Page data (props) | High | No | Active |

#### Lead / Project detail

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| VolumeChart | `/leads/:id/*`, `/project/:id/*` | [AuditInsights.tsx:412](../src/modules/audit/AuditInsights.tsx#L412) | [modules/audit/AuditInsights.tsx](../src/modules/audit/AuditInsights.tsx) | Activity bars (SVG) | None (SVG) | Page-local | API useAuditInsights | Low | No | Active |
| Donut (audit) | `/leads/:id/*`, `/project/:id/*` | [AuditInsights.tsx:424](../src/modules/audit/AuditInsights.tsx#L424) | [modules/audit/AuditInsights.tsx](../src/modules/audit/AuditInsights.tsx) | Donut (SVG) | None (SVG) | Page-local | API useAuditInsights | Low | No | Active, Duplicated (1) |
| ImpactBar | `/leads/:id/*`, `/project/:id/*` | [AuditInsights.tsx:427](../src/modules/audit/AuditInsights.tsx#L427) | [modules/audit/AuditInsights.tsx](../src/modules/audit/AuditInsights.tsx) | Stacked segment bar | None (CSS) | Page-local | API useAuditInsights | Low | No | Active, Duplicated (4) |
| Bar (audit) | `/leads/:id/*`, `/project/:id/*` | [AuditInsights.tsx:437](../src/modules/audit/AuditInsights.tsx#L437), [:446](../src/modules/audit/AuditInsights.tsx#L446), [:512](../src/modules/audit/AuditInsights.tsx#L512) | [modules/audit/AuditInsights.tsx](../src/modules/audit/AuditInsights.tsx) | Ranked CSS bars | None (CSS) | Page-local | API useAuditInsights | Low | No | Active, Duplicated (7) |
| Kpi (audit) | `/leads/:id/*`, `/project/:id/*` | [AuditInsights.tsx:371](../src/modules/audit/AuditInsights.tsx#L371), [:378](../src/modules/audit/AuditInsights.tsx#L378), [:385](../src/modules/audit/AuditInsights.tsx#L385), [:392](../src/modules/audit/AuditInsights.tsx#L392) | [modules/audit/AuditInsights.tsx](../src/modules/audit/AuditInsights.tsx) | KPI tile | None (CSS) | Page-local | API useAuditInsights | Low | No | Active, Duplicated (3) |
| AuditTimeline | `/leads/:id/*`, `/project/:id/*` | [AuditSection.tsx:149](../src/app/pages/employee/entity/detail/sections/AuditSection.tsx#L149) | [modules/audit/AuditTimeline.tsx](../src/modules/audit/AuditTimeline.tsx) | Timeline | None (CSS) | Page-local | API audit log | Low | No | Active, Duplicated (8) |
| RevisionTimeline | `/leads/:id/*`, `/project/:id/*` | [DocumentManagementCenter.tsx:141](../src/app/pages/employee/leads/lead/components/dms/components/DocumentManagementCenter.tsx#L141) | [app/pages/employee/leads/lead/components/dms/components/RevisionTimeline.tsx](../src/app/pages/employee/leads/lead/components/dms/components/RevisionTimeline.tsx) | Timeline | None (CSS) | Page-local | Page data (props) | Low | No | Active, Duplicated (8) |
| ProgressBar (deliverables) | `/leads/:id/*`, `/project/:id/*` | [DeliverablesSection.tsx:146](../src/app/pages/employee/entity/detail/sections/DeliverablesSection.tsx#L146), [:212](../src/app/pages/employee/entity/detail/sections/DeliverablesSection.tsx#L212) | [app/pages/employee/entity/detail/sections/DeliverablesSection.tsx](../src/app/pages/employee/entity/detail/sections/DeliverablesSection.tsx) | Progress bar | MUI | Page-local | Computed | Low | No | Active, Duplicated (5) |
| DetailSummaryBar | `/leads/:id/*`, `/project/:id/*` | [CommercialsSection.tsx:144](../src/app/pages/employee/entity/detail/sections/CommercialsSection.tsx#L144)<br>[DeliverablesSection.tsx:395](../src/app/pages/employee/entity/detail/sections/DeliverablesSection.tsx#L395)<br>[DocumentsTab.tsx:20](../src/app/pages/employee/entity/detail/sections/DocumentsTab.tsx#L20)<br>[ProjectModuleTabs.tsx:20](../src/app/pages/employee/entity/detail/sections/ProjectModuleTabs.tsx#L20)<br>[ProjectTimesheetSection.tsx:243](../src/app/pages/employee/entity/detail/sections/ProjectTimesheetSection.tsx#L243) | [app/modules/detail-page/DetailPageComponents.tsx](../src/app/modules/detail-page/DetailPageComponents.tsx) | KPI strip | None (CSS) | Shared (detail page) | Page data | High | No | Active, Duplicated (3) |
| StatGrid | `/leads/:id/*`, `/project/:id/*`, `/employees/:employeeId/*` | [SummarySection.tsx:186](../src/app/pages/employee/entity/detail/sections/SummarySection.tsx#L186), [:268](../src/app/pages/employee/entity/detail/sections/SummarySection.tsx#L268)<br>[ShowEmployeeDetailsById.tsx:143](../src/app/pages/employee/ShowEmployeeDetailsById.tsx#L143) | [app/pages/employee/entity/detail/sections/SummarySection.tsx](../src/app/pages/employee/entity/detail/sections/SummarySection.tsx) | KPI strip | None (CSS) | Shared (detail page) | Page data | Medium | No | Active, Duplicated (3) |
| StatChip | `/leads/:id/*`, `/project/:id/*` | [DiffViewer.tsx:275](../src/modules/audit/DiffViewer.tsx#L275), [:276](../src/modules/audit/DiffViewer.tsx#L276), [:277](../src/modules/audit/DiffViewer.tsx#L277) | [modules/audit/DiffViewer.tsx](../src/modules/audit/DiffViewer.tsx) | Change counts | None (CSS) | Page-local | Computed | Low | No | Active |
| StatCard | `/leads/:id/*`, `/project/:id/*` | [MediaGalleryScreen.tsx:363](../src/app/modules/project-gallery/MediaGalleryScreen.tsx#L363), [:370](../src/app/modules/project-gallery/MediaGalleryScreen.tsx#L370), [:726](../src/app/modules/project-gallery/MediaGalleryScreen.tsx#L726) | [ds/patterns/stat-card.tsx](../src/ds/patterns/stat-card.tsx) | KPI card | Kit | Kit | Page data | High | Yes | Active |

#### Companies

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| CompaniesByTypeChart | `/companies/<tab>` | [Yearly.tsx:272](../src/app/pages/employee/companies/companyOverview/components/Yearly.tsx#L272) | [app/pages/employee/companies/companyOverview/components/CompaniesByTypeChart.tsx](../src/app/pages/employee/companies/companyOverview/components/CompaniesByTypeChart.tsx) | Tree bar chart | None (CSS) | Page-local | API getCompanyCountByType | Low | No | Active, Duplicated (7) |
| CustomPieChart (CustomChart) | `/companies/<tab>` | [Yearly.tsx:291](../src/app/pages/employee/companies/companyOverview/components/Yearly.tsx#L291) | [app/pages/employee/projects/commonComponents/CustomChart.tsx](../src/app/pages/employee/projects/commonComponents/CustomChart.tsx) | Donut | ApexCharts | Shared wrapper | API getCompanyCountByStatus | Medium | No | Active, Legacy, Duplicated (1) |
| CompaniesByLocationAndSatatus | `/companies/<tab>` | [Yearly.tsx:304](../src/app/pages/employee/companies/companyOverview/components/Yearly.tsx#L304) | [app/pages/employee/companies/companyOverview/components/CompaniesByLocationAndSatatus.tsx](../src/app/pages/employee/companies/companyOverview/components/CompaniesByLocationAndSatatus.tsx) | Bar by status | ApexCharts | Direct | API getCompaniesByLocationAndStatus | Low | No | Active, Legacy |
| Maps (Map.tsx) | `/companies/<tab>` | [CompaniesMain.tsx:135](../src/app/pages/employee/companies/CompaniesMain.tsx#L135) | [app/pages/employee/companies/companyOverview/components/Map.tsx](../src/app/pages/employee/companies/companyOverview/components/Map.tsx) | Geographic map (markers) | Leaflet | Direct | Page data (props) | High | No | Active |
| ScoreRing | `/companies/:companyId/*` | [CompaniesRating.tsx:203](../src/app/pages/employee/companies/companies/components/CompaniesRating.tsx#L203) | [app/pages/employee/companies/companies/components/CompaniesRating.tsx](../src/app/pages/employee/companies/companies/components/CompaniesRating.tsx) | Progress ring | None (SVG) | Page-local | API getRatingByCompanyId | Low | No | Active, Duplicated (6) |
| FactorMeter | `/companies/:companyId/*` | [CompaniesRating.tsx:210](../src/app/pages/employee/companies/companies/components/CompaniesRating.tsx#L210) | [app/pages/employee/companies/companies/components/CompaniesRating.tsx](../src/app/pages/employee/companies/companies/components/CompaniesRating.tsx) | Segment meter | None (CSS) | Page-local | API getRatingByCompanyId | Low | No | Active |
| LeadReferralAnalytics | `/companies/:companyId/*`, `/contacts/:contactId/*` | [AnalyticsTab.tsx:139](../src/app/modules/common/components/AnalyticsTab.tsx#L139) | [app/pages/employee/companies/companies/components/LeadReferralAnalytics.tsx](../src/app/pages/employee/companies/companies/components/LeadReferralAnalytics.tsx) | Stacked bar | ApexCharts | Shared wrapper | Page data (props) | Medium | No | Active, Legacy |

#### Contacts

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| CustomBarChart | `/contacts/<tab>` | [ContactsOverview.tsx:119](../src/app/pages/employee/companies/contacts/components/ContactsOverview.tsx#L119) | [app/pages/employee/projects/commonComponents/BarChart.tsx](../src/app/pages/employee/projects/commonComponents/BarChart.tsx) | Column | ApexCharts | Shared wrapper | API getContactCountByRoles | Medium | No | Active, Legacy |
| StatTile (MUI) | `/contacts/<tab>` | [ContactsOverview.tsx:96](../src/app/pages/employee/companies/contacts/components/ContactsOverview.tsx#L96), [:106](../src/app/pages/employee/companies/contacts/components/ContactsOverview.tsx#L106) | [app/modules/common/components/ui/patterns.tsx](../src/app/modules/common/components/ui/patterns.tsx) | Stat tile | MUI | Shared | API getContactCountByRoles | High | No | Active, Duplicated (3) |
| Maps (Map.tsx) | `/contacts/<tab>` | [contactsNavbar.tsx:96](../src/app/pages/employee/companies/contacts/contactsNavbar.tsx#L96) | [app/pages/employee/companies/companyOverview/components/Map.tsx](../src/app/pages/employee/companies/companyOverview/components/Map.tsx) | Geographic map (markers) | Leaflet | Direct | Page data (props) | High | No | Active |

#### Tasks

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| Tasks By Status | `/tasks` | [TaskOverview.tsx](../src/app/pages/employee/tasks/taskOverView/TaskOverview.tsx) | [ds/patterns/donut-chart.tsx](../src/ds/patterns/donut-chart.tsx) | Pie | TanStack Charts | Shared (design system) | API getAllTaskStatusByStartDateEndDate | High | Yes | Active |
| TaskProgress | `/tasks`, `/tasks/:taskId`, `/employees/notifications` | [AssignedTasksInbox.tsx:207](../src/app/pages/employee/notifications/AssignedTasksInbox.tsx#L207)<br>[TaskCard.tsx:418](../src/app/pages/employee/tasks/components/TaskCard.tsx#L418)<br>[TaskSubtasksPanel.tsx:128](../src/app/pages/employee/tasks/components/TaskSubtasksPanel.tsx#L128)<br>[TaskTable.tsx:200](../src/app/pages/employee/tasks/components/TaskTable.tsx#L200)<br>[TaskDetailPage.tsx:566](../src/app/pages/employee/tasks/TaskDetailPage.tsx#L566), [:595](../src/app/pages/employee/tasks/TaskDetailPage.tsx#L595) | [app/pages/employee/tasks/components/primitives.tsx](../src/app/pages/employee/tasks/components/primitives.tsx) | Progress bar (also in the task table) | MUI | Shared (tasks) | Redux | High | No | Active, Duplicated (5) |
| LinearProgress | `/tasks/:taskId` | [TaskSubtasksPanel.tsx:55](../src/app/pages/employee/tasks/components/TaskSubtasksPanel.tsx#L55) | MUI package | Progress bar | MUI | Direct | Computed | – | No | Active, Duplicated (5) |
| Time share bars (inline) | `/tasks/:taskId` | [TaskTimePanel.tsx:474](../src/app/pages/employee/tasks/components/TaskTimePanel.tsx#L474) | [app/pages/employee/tasks/components/TaskTimePanel.tsx](../src/app/pages/employee/tasks/components/TaskTimePanel.tsx) | Ranked CSS bars | None (CSS) | Inline | Computed | Low | No | Active, Duplicated (7) |
| Metric | `/tasks/:taskId` | [TaskTimePanel.tsx:420](../src/app/pages/employee/tasks/components/TaskTimePanel.tsx#L420), [:421](../src/app/pages/employee/tasks/components/TaskTimePanel.tsx#L421), [:426](../src/app/pages/employee/tasks/components/TaskTimePanel.tsx#L426) | [app/pages/employee/tasks/components/TaskTimePanel.tsx](../src/app/pages/employee/tasks/components/TaskTimePanel.tsx) | Stat tile | None (CSS) | Page-local | Computed | Low | No | Active, Duplicated (3) |
| StatusGlyph | `/tasks/:taskId`, `/leads/:id`, `/project/:id` | [DeliverablesSection.tsx:63](../src/app/pages/employee/entity/detail/sections/DeliverablesSection.tsx#L63)<br>[TaskConfigForm.tsx:517](../src/app/pages/employee/tasks/configure/components/TaskConfigForm.tsx#L517)<br>[TaskDetailPage.tsx:335](../src/app/pages/employee/tasks/TaskDetailPage.tsx#L335), [:396](../src/app/pages/employee/tasks/TaskDetailPage.tsx#L396), [:433](../src/app/pages/employee/tasks/TaskDetailPage.tsx#L433) | [app/pages/employee/tasks/components/StatusGlyph.tsx](../src/app/pages/employee/tasks/components/StatusGlyph.tsx) | Status progress glyph | None (SVG) | Shared (tasks) | Computed | High | No | Active |

#### KPI

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| PerformanceBadge (ScoreBar) | `/employee/report/kpis/*`, `/employees/:employeeId/*`, `/dashboard` | [AllTime.tsx:130](../src/app/pages/employee/kpis/personal/views/my-kpi/AllTime.tsx#L130)<br>[Custom.tsx:159](../src/app/pages/employee/kpis/personal/views/my-kpi/Custom.tsx#L159)<br>[Monthly.tsx:154](../src/app/pages/employee/kpis/personal/views/my-kpi/Monthly.tsx#L154)<br>[Weekly.tsx:154](../src/app/pages/employee/kpis/personal/views/my-kpi/Weekly.tsx#L154)<br>[Yearly.tsx:150](../src/app/pages/employee/kpis/personal/views/my-kpi/Yearly.tsx#L150) | [app/pages/employee/kpis/personal/components/PerformanceBadge.tsx](../src/app/pages/employee/kpis/personal/components/PerformanceBadge.tsx) | Score + segment bar | None (CSS) | Shared (KPI) | Redux KPI statistics | Medium | No | Active, Duplicated (5) |
| ScoreOverview | `/employee/report/kpis/*`, `/employees/:employeeId/*`, `/dashboard` | [AllTime.tsx:140](../src/app/pages/employee/kpis/personal/views/my-kpi/AllTime.tsx#L140)<br>[Custom.tsx:169](../src/app/pages/employee/kpis/personal/views/my-kpi/Custom.tsx#L169)<br>[Monthly.tsx:164](../src/app/pages/employee/kpis/personal/views/my-kpi/Monthly.tsx#L164)<br>[Weekly.tsx:165](../src/app/pages/employee/kpis/personal/views/my-kpi/Weekly.tsx#L165)<br>[Yearly.tsx:160](../src/app/pages/employee/kpis/personal/views/my-kpi/Yearly.tsx#L160) | [app/pages/employee/kpis/personal/components/ScoreOverview.tsx](../src/app/pages/employee/kpis/personal/components/ScoreOverview.tsx) | KPI summary | None (CSS) | Shared (KPI) | Redux KPI statistics | Medium | No | Active, Duplicated (3) |
| KpiStatisticsTable | `/employee/report/kpis/*`, `/employees/:employeeId/*`, `/dashboard` | [AllTime.tsx:143](../src/app/pages/employee/kpis/personal/views/my-kpi/AllTime.tsx#L143)<br>[Custom.tsx:172](../src/app/pages/employee/kpis/personal/views/my-kpi/Custom.tsx#L172)<br>[Monthly.tsx:168](../src/app/pages/employee/kpis/personal/views/my-kpi/Monthly.tsx#L168)<br>[Weekly.tsx:170](../src/app/pages/employee/kpis/personal/views/my-kpi/Weekly.tsx#L170)<br>[Yearly.tsx:164](../src/app/pages/employee/kpis/personal/views/my-kpi/Yearly.tsx#L164) | [app/pages/employee/kpis/personal/components/KpiStatisticsTable.tsx](../src/app/pages/employee/kpis/personal/components/KpiStatisticsTable.tsx) | Table with scores | Table only | Shared (KPI) | Redux KPI statistics | Medium | No | Active |
| LeaderBoardCore | `/employee/report/kpis/*`, `/dashboard` | [Custom.tsx:128](../src/app/pages/employee/kpis/common/Custom.tsx#L128)<br>[Monthly.tsx:129](../src/app/pages/employee/kpis/common/Monthly.tsx#L129)<br>[Weekly.tsx:133](../src/app/pages/employee/kpis/common/Weekly.tsx#L133)<br>[Yearly.tsx:134](../src/app/pages/employee/kpis/common/Yearly.tsx#L134) | [app/pages/employee/kpis/common/LeaderBoardCore.tsx](../src/app/pages/employee/kpis/common/LeaderBoardCore.tsx) | Leaderboard | None (CSS) | Shared (KPI) | API fetchLeaderboard, getAllKpiFactors | Medium | No | Active |

#### Salary & Payroll

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| MonthlySalaryComparison | `/finance/salary/*`, `/employees/:employeeId/*` | [Yearly.tsx:646](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/Yearly.tsx#L646) | [app/pages/employee/salary/personal/views/my-salary/Toggle/MonthlySalaryComparison.tsx](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/MonthlySalaryComparison.tsx) | Grouped/stacked column + line | ApexCharts | Direct | Redux / API (Yearly.tsx) | Low | No | Active, Legacy |
| MonthlySalaryPieChart | `/finance/salary/*`, `/employees/:employeeId/*` | [SalaryReport.tsx:167](../src/modules/payroll/pages/SalaryReport.tsx#L167) | [modules/payroll/components/charts/MonthlySalaryPieChart.tsx](../src/modules/payroll/components/charts/MonthlySalaryPieChart.tsx) | Donut | Recharts | Direct | Redux / API (Monthly.tsx) | Low | No | Active, Duplicated (1) |
| LinearProgress | `/finance/salary/*`, `/employees/:employeeId/*` | [MonthlySalaryPieChart.tsx:301](../src/modules/payroll/components/charts/MonthlySalaryPieChart.tsx#L301) | MUI package | Progress bar | MUI | Direct | Computed | – | No | Active, Duplicated (5) |
| KpiCompactList | `/finance/salary/*`, `/employees/:employeeId/*` | [Yearly.tsx:586](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/Yearly.tsx#L586)<br>[PayrollStatsCards.tsx:168](../src/modules/payroll/components/cards/PayrollStatsCards.tsx#L168) | [app/pages/employee/salary/personal/views/my-salary/Toggle/components/salary/KpiCompactList.tsx](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/components/salary/KpiCompactList.tsx) | KPI list with bars | None (CSS) | Shared (salary) | Page data (props) | Medium | No | Active, Duplicated (3) |
| YearlyKpiCard | `/finance/salary/*`, `/employees/:employeeId/*` | [Yearly.tsx:614](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/Yearly.tsx#L614)<br>[PayrollStatsCards.tsx:188](../src/modules/payroll/components/cards/PayrollStatsCards.tsx#L188) | [app/pages/employee/salary/personal/views/my-salary/Toggle/components/salary/YearlyKpiCard.tsx](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/components/salary/YearlyKpiCard.tsx) | KPI card | None (CSS) | Shared (salary) | Page data (props) | Medium | No | Active, Duplicated (3) |
| MonthlyOverviewCard | `/finance/salary/*`, `/employees/:employeeId/*` | [SalaryReport.tsx:158](../src/modules/payroll/pages/SalaryReport.tsx#L158) | [app/pages/employee/salary/personal/views/my-salary/Toggle/MonthlyOverviewCard.tsx](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/MonthlyOverviewCard.tsx) | KPI card | MUI | Page-local | Page data (props) | Low | No | Active, Duplicated (3) |
| YearlyOverViewCard | `/finance/salary/*`, `/employees/:employeeId/*` | [Yearly.tsx:636](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/Yearly.tsx#L636) | [app/pages/employee/salary/personal/views/my-salary/Toggle/YearlyOverViewCard.tsx](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/YearlyOverViewCard.tsx) | KPI card | MUI | Page-local | Page data (props) | Low | No | Active, Duplicated (3) |
| SalarySummaryCard | `/finance/salary/*` | [MonthlySalary.tsx:418](../src/app/pages/employee/salary/admin/MonthlySalary.tsx#L418)<br>[YearlySalary.tsx:182](../src/app/pages/employee/salary/admin/YearlySalary.tsx#L182) | [app/pages/employee/salary/admin/SalarySummaryCard.tsx](../src/app/pages/employee/salary/admin/SalarySummaryCard.tsx) | KPI row | MUI | Shared (salary) | Page data (props) | Medium | No | Active, Duplicated (3) |
| EmployeeMetricCard | `/finance/salary/*`, `/finance/increment/*`, `/employees/:employeeId/*` | [EmployeeDetailsCard.tsx:648](../src/app/pages/employee/salary/personal/views/my-salary/EmployeeDetailsCard.tsx#L648) | [app/pages/employee/salary/personal/views/my-salary/EmployeeDetailsCard.tsx](../src/app/pages/employee/salary/personal/views/my-salary/EmployeeDetailsCard.tsx) | KPI card | MUI | Page-local | Page data (props) | Low | No | Active, Duplicated (3) |

#### Increment

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| IncrementGrowthChart | `/finance/increment/*`, `/employees/:employeeId/*` | [IncrementDashboard.tsx:256](../src/app/pages/employee/increment/components/IncrementDashboard.tsx#L256) | [app/pages/employee/increment/components/IncrementGrowthChart.tsx](../src/app/pages/employee/increment/components/IncrementGrowthChart.tsx) | Area | Recharts | Direct | API useIncrementData | Medium | No | Active |
| GrowthPerYearBreakdown | `/finance/increment/*`, `/employees/:employeeId/*` | [IncrementDashboard.tsx:275](../src/app/pages/employee/increment/components/IncrementDashboard.tsx#L275) | [app/pages/employee/increment/components/GrowthPerYearBreakdown.tsx](../src/app/pages/employee/increment/components/GrowthPerYearBreakdown.tsx) | Ranked CSS bars | None (CSS) | Page-local | API useIncrementData | Low | No | Active, Duplicated (7) |
| YearSummaryPanel | `/finance/increment/*`, `/employees/:employeeId/*` | [IncrementDashboard.tsx:267](../src/app/pages/employee/increment/components/IncrementDashboard.tsx#L267) | [app/pages/employee/increment/components/YearSummaryPanel.tsx](../src/app/pages/employee/increment/components/YearSummaryPanel.tsx) | Stacked segment bar | None (CSS) | Page-local | API useIncrementData | Low | No | Active, Duplicated (4) |
| IncrementKPISection | `/finance/increment/*`, `/employees/:employeeId/*` | [IncrementDashboard.tsx:239](../src/app/pages/employee/increment/components/IncrementDashboard.tsx#L239) | [app/pages/employee/increment/components/IncrementKPISection.tsx](../src/app/pages/employee/increment/components/IncrementKPISection.tsx) | KPI row | MUI | Page-local | API useIncrementData | Low | No | Active, Duplicated (3) |
| FooterStat | `/finance/increment/*`, `/employees/:employeeId/*` | [GrowthPerYearBreakdown.tsx:88](../src/app/pages/employee/increment/components/GrowthPerYearBreakdown.tsx#L88)<br>[YearSummaryPanel.tsx:72](../src/app/pages/employee/increment/components/YearSummaryPanel.tsx#L72) | [app/pages/employee/increment/components/widgets.tsx](../src/app/pages/employee/increment/components/widgets.tsx) | Stat tile | MUI | Page-local | API useIncrementData | Low | No | Active, Duplicated (3) |
| IncrementTimeline | `/finance/increment/*`, `/employees/:employeeId/*` | [IncrementDashboard.tsx:338](../src/app/pages/employee/increment/components/IncrementDashboard.tsx#L338) | [app/pages/employee/increment/components/IncrementTimeline.tsx](../src/app/pages/employee/increment/components/IncrementTimeline.tsx) | Timeline | MUI | Page-local | API useIncrementData | Low | No | Active, Duplicated (8) |

#### Loans

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| Donut | `/finance/loans/:loanId` | [LoanDetails.tsx:437](../src/app/pages/employee/loans/personal/views/LoanDetails.tsx#L437) | [app/modules/common/components/Graphs.tsx](../src/app/modules/common/components/Graphs.tsx) | Donut (instalments) | ApexCharts | Shared (attendance) | API fetchLoanById | Low | No | Active, Legacy, Duplicated (1) |

#### Reimbursements

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| ReimbursementCharts (trend) | `/finance/reimbursements/*`, `/employees/:employeeId/*` | [ReimbursementWorkspace.tsx:261](../src/app/pages/employee/reimbursement/views/ReimbursementWorkspace.tsx#L261)<br>[AllEmployee.tsx:459](../src/app/pages/employee/reimbursement/views/admin/AllEmployee.tsx#L459) | [app/pages/employee/reimbursement/components/ReimbursementCharts.tsx](../src/app/pages/employee/reimbursement/components/ReimbursementCharts.tsx) | Stacked bar + line | Recharts via kit Chart | Kit wrapper | Page data (same rows as the KPI cards) | High | Base only | Active |
| ReimbursementCharts (status) | `/finance/reimbursements/*`, `/employees/:employeeId/*` | [ReimbursementWorkspace.tsx:261](../src/app/pages/employee/reimbursement/views/ReimbursementWorkspace.tsx#L261)<br>[AllEmployee.tsx:459](../src/app/pages/employee/reimbursement/views/admin/AllEmployee.tsx#L459) | [app/pages/employee/reimbursement/components/ReimbursementCharts.tsx](../src/app/pages/employee/reimbursement/components/ReimbursementCharts.tsx) | Donut | Recharts via kit Chart | Kit wrapper | Page data (same rows as the KPI cards) | High | Base only | Active |
| ReimbursementCharts (categories) | `/finance/reimbursements/*`, `/employees/:employeeId/*` | [ReimbursementWorkspace.tsx:261](../src/app/pages/employee/reimbursement/views/ReimbursementWorkspace.tsx#L261)<br>[AllEmployee.tsx:459](../src/app/pages/employee/reimbursement/views/admin/AllEmployee.tsx#L459) | [app/pages/employee/reimbursement/components/ReimbursementCharts.tsx](../src/app/pages/employee/reimbursement/components/ReimbursementCharts.tsx) | Ranked CSS bars | None (CSS) | Page-local | Page data (same rows as the KPI cards) | Medium | No | Active, Duplicated (7) |
| StatCard | `/finance/reimbursements/*` | [ReimbursementKpiRow.tsx:66](../src/app/pages/employee/reimbursement/components/ReimbursementKpiRow.tsx#L66), [:74](../src/app/pages/employee/reimbursement/components/ReimbursementKpiRow.tsx#L74), [:83](../src/app/pages/employee/reimbursement/components/ReimbursementKpiRow.tsx#L83), [:94](../src/app/pages/employee/reimbursement/components/ReimbursementKpiRow.tsx#L94)<br>[PaymentSummary.tsx:28](../src/app/pages/employee/reimbursement/components/payment/PaymentSummary.tsx#L28), [:37](../src/app/pages/employee/reimbursement/components/payment/PaymentSummary.tsx#L37), [:44](../src/app/pages/employee/reimbursement/components/payment/PaymentSummary.tsx#L44), [:52](../src/app/pages/employee/reimbursement/components/payment/PaymentSummary.tsx#L52)<br>[ReimbursementSummaryCard.tsx:55](../src/app/pages/employee/reimbursement/views/admin/ReimbursementSummaryCard.tsx#L55), [:56](../src/app/pages/employee/reimbursement/views/admin/ReimbursementSummaryCard.tsx#L56), [:57](../src/app/pages/employee/reimbursement/views/admin/ReimbursementSummaryCard.tsx#L57), [:58](../src/app/pages/employee/reimbursement/views/admin/ReimbursementSummaryCard.tsx#L58), [:59](../src/app/pages/employee/reimbursement/views/admin/ReimbursementSummaryCard.tsx#L59), [:60](../src/app/pages/employee/reimbursement/views/admin/ReimbursementSummaryCard.tsx#L60) | [ds/patterns/stat-card.tsx](../src/ds/patterns/stat-card.tsx) | KPI card | Kit | Kit | API → computed | High | Yes | Active |
| PaymentStatusRail | `/finance/reimbursements/*` | [PaymentTab.tsx:225](../src/app/pages/employee/reimbursement/views/admin/PaymentTab.tsx#L225) | [app/pages/employee/reimbursement/components/payment/PaymentSummary.tsx](../src/app/pages/employee/reimbursement/components/payment/PaymentSummary.tsx) | Status counts | None (CSS) | Page-local | API fetchReimbursementBatches | Low | No | Active |
| StatusSummaryBar | `/finance/reimbursements/*`, `/my-team/approvals`, `/dashboard` | [ReimbursementBatchShared.tsx:710](../src/app/pages/employee/reimbursement/shared/ReimbursementBatchShared.tsx#L710) | [app/pages/employee/reimbursement/shared/ReimbursementBatchShared.tsx](../src/app/pages/employee/reimbursement/shared/ReimbursementBatchShared.tsx) | Status counts | None (CSS) | Shared (reimbursement) | Page data (props) | Medium | No | Active |

#### Billing

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| Billed vs received (inline) | `/billing/*` | [BillingDashboard.tsx:297](../src/app/pages/billing/dashboard/BillingDashboard.tsx#L297) | [app/pages/billing/dashboard/BillingDashboard.tsx](../src/app/pages/billing/dashboard/BillingDashboard.tsx) | Grouped bar | Recharts via kit Chart | Kit wrapper | API getBillingDashboard | Low | Base only | Active |
| BillingStatsCard (StatCard) | `/billing/*` | [BillingDashboard.tsx:203](../src/app/pages/billing/dashboard/BillingDashboard.tsx#L203), [:209](../src/app/pages/billing/dashboard/BillingDashboard.tsx#L209), [:215](../src/app/pages/billing/dashboard/BillingDashboard.tsx#L215), [:221](../src/app/pages/billing/dashboard/BillingDashboard.tsx#L221), [:227](../src/app/pages/billing/dashboard/BillingDashboard.tsx#L227), [:233](../src/app/pages/billing/dashboard/BillingDashboard.tsx#L233) | [app/pages/billing/components/BillingStates.tsx](../src/app/pages/billing/components/BillingStates.tsx) | KPI card | Kit | Kit wrapper | API getBillingDashboard | High | Yes | Active |
| Progress | `/billing/*` | [BillingDashboard.tsx:394](../src/app/pages/billing/dashboard/BillingDashboard.tsx#L394)<br>[BillingTrackerPage.tsx:352](../src/app/pages/billing/billing-tracker/BillingTrackerPage.tsx#L352)<br>[InvoiceTrackerPage.tsx:192](../src/app/pages/billing/invoice-tracker/InvoiceTrackerPage.tsx#L192)<br>[ProformaTrackerPage.tsx:169](../src/app/pages/billing/proforma-tracker/ProformaTrackerPage.tsx#L169)<br>[DocumentDetailPage.tsx:174](../src/app/pages/billing/documents/DocumentDetailPage.tsx#L174) | [ds/ui/progress.tsx](../src/ds/ui/progress.tsx) | Progress bar (3 sites in tables) | Kit | Kit | API | High | No | Active |
| BillingTimeline (Timeline) | `/billing/*` | [DocumentDetailPage.tsx:629](../src/app/pages/billing/documents/DocumentDetailPage.tsx#L629) | [app/pages/billing/components/BillingTimeline.tsx](../src/app/pages/billing/components/BillingTimeline.tsx) | Timeline | Kit | Kit wrapper | API | High | Yes | Active |
| SummaryTile | `/project/:id/*` (billing tab) | [ProjectBillingWorkspace.tsx:341](../src/app/pages/billing/project/ProjectBillingWorkspace.tsx#L341), [:346](../src/app/pages/billing/project/ProjectBillingWorkspace.tsx#L346), [:352](../src/app/pages/billing/project/ProjectBillingWorkspace.tsx#L352), [:358](../src/app/pages/billing/project/ProjectBillingWorkspace.tsx#L358), [:364](../src/app/pages/billing/project/ProjectBillingWorkspace.tsx#L364), [:365](../src/app/pages/billing/project/ProjectBillingWorkspace.tsx#L365) | [app/pages/billing/project/ProjectBillingWorkspace.tsx](../src/app/pages/billing/project/ProjectBillingWorkspace.tsx) | Stat tile | None (CSS) | Page-local | API getProjectBilling | Low | No | Active, Duplicated (3) |
| WorkBar (Progress) | `/project/:id/*` (billing tab) | [StageCards.tsx:41](../src/app/pages/billing/project/StageCards.tsx#L41), [:58](../src/app/pages/billing/project/StageCards.tsx#L58)<br>[StageTable.tsx:83](../src/app/pages/billing/project/StageTable.tsx#L83), [:135](../src/app/pages/billing/project/StageTable.tsx#L135) | [app/pages/billing/project/parts.tsx](../src/app/pages/billing/project/parts.tsx) | Progress bar (2 sites in a table) | Kit | Kit wrapper | API getProjectBilling | High | No | Active |
| AllocationMeter (Progress) | `/project/:id/*` (billing tab) | [BillDialogs.tsx:990](../src/app/pages/billing/project/BillDialogs.tsx#L990) | [app/pages/billing/project/BillDialogs.tsx](../src/app/pages/billing/project/BillDialogs.tsx) | Allocation meter | Kit | Kit wrapper | Computed | Medium | No | Active |
| Progress | `/project/:id/*` (billing tab) | [BillDialogs.tsx:102](../src/app/pages/billing/project/BillDialogs.tsx#L102)<br>[ProjectBillingWorkspace.tsx:50](../src/app/pages/billing/project/ProjectBillingWorkspace.tsx#L50) | [ds/ui/progress.tsx](../src/ds/ui/progress.tsx) | Progress bar | Kit | Kit | API getProjectBilling | High | No | Active |

#### Recruitment

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| BarRow | `/recruitment/*` | [RecruitmentOverview.tsx:491](../src/app/pages/employee/recruitment/RecruitmentOverview.tsx#L491), [:559](../src/app/pages/employee/recruitment/RecruitmentOverview.tsx#L559), [:602](../src/app/pages/employee/recruitment/RecruitmentOverview.tsx#L602) | [app/pages/employee/recruitment/RecruitmentOverview.tsx](../src/app/pages/employee/recruitment/RecruitmentOverview.tsx) | Ranked CSS bars | None (CSS) | Page-local | API getRecruitmentOverview | Low | No | Active, Duplicated (7) |
| StatTile (MUI) | `/recruitment/*` | [RecruitmentOverview.tsx:469](../src/app/pages/employee/recruitment/RecruitmentOverview.tsx#L469) | [app/modules/common/components/ui/patterns.tsx](../src/app/modules/common/components/ui/patterns.tsx) | Stat tile | MUI | Shared | API getRecruitmentOverview | High | No | Active, Duplicated (3) |
| LinearProgress | `/recruitment/*` | [CandidateDrawer.tsx:351](../src/app/pages/employee/recruitment/CandidateDrawer.tsx#L351) | MUI package | Score bar | MUI | Direct | Page data | – | No | Active, Duplicated (5) |
| ScoreChip | `/recruitment/*` | [applicationColumns.tsx:139](../src/app/pages/employee/recruitment/applicationColumns.tsx#L139)<br>[CandidateDrawer.tsx:206](../src/app/pages/employee/recruitment/CandidateDrawer.tsx#L206)<br>[PipelineView.tsx:387](../src/app/pages/employee/recruitment/PipelineView.tsx#L387) | [app/pages/employee/recruitment/applicationColumns.tsx](../src/app/pages/employee/recruitment/applicationColumns.tsx) | Score chip (also in a table) | None (CSS) | Shared (recruitment) | Page data | Medium | No | Active |

#### Gift management

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| SegmentBar | `/gift-management/*` | [Overview.tsx:297](../src/app/pages/employee/courtesy-desk/components/Overview.tsx#L297), [:334](../src/app/pages/employee/courtesy-desk/components/Overview.tsx#L334) | [app/pages/employee/courtesy-desk/components/Overview.tsx](../src/app/pages/employee/courtesy-desk/components/Overview.tsx) | Stacked segment bar | None (CSS) | Page-local | API getOverviewStatsFromApi | Low | No | Active, Duplicated (4) |
| LinearProgress | `/gift-management/*` | [Overview.tsx:307](../src/app/pages/employee/courtesy-desk/components/Overview.tsx#L307), [:420](../src/app/pages/employee/courtesy-desk/components/Overview.tsx#L420) | MUI package | Progress bar | MUI | Direct | API getOverviewStatsFromApi | – | No | Active, Duplicated (5) |
| StatTile (MUI) | `/gift-management/*` | [Overview.tsx:243](../src/app/pages/employee/courtesy-desk/components/Overview.tsx#L243), [:249](../src/app/pages/employee/courtesy-desk/components/Overview.tsx#L249), [:255](../src/app/pages/employee/courtesy-desk/components/Overview.tsx#L255), [:261](../src/app/pages/employee/courtesy-desk/components/Overview.tsx#L261), [:267](../src/app/pages/employee/courtesy-desk/components/Overview.tsx#L267), [:273](../src/app/pages/employee/courtesy-desk/components/Overview.tsx#L273)<br>[DriveDetail.tsx:1498](../src/app/pages/employee/courtesy-desk/components/DriveDetail.tsx#L1498), [:1504](../src/app/pages/employee/courtesy-desk/components/DriveDetail.tsx#L1504), [:1510](../src/app/pages/employee/courtesy-desk/components/DriveDetail.tsx#L1510), [:1516](../src/app/pages/employee/courtesy-desk/components/DriveDetail.tsx#L1516), [:1522](../src/app/pages/employee/courtesy-desk/components/DriveDetail.tsx#L1522) | [app/modules/common/components/ui/patterns.tsx](../src/app/modules/common/components/ui/patterns.tsx) | Stat tile | MUI | Shared | API getOverviewStatsFromApi, getDrive | High | No | Active, Duplicated (3) |
| HistoryTimeline | `/gift-management/*` | [GroupActivityLog.tsx:177](../src/app/pages/employee/courtesy-desk/components/GroupActivityLog.tsx#L177) | [app/pages/employee/courtesy-desk/components/GroupActivityLog.tsx](../src/app/pages/employee/courtesy-desk/components/GroupActivityLog.tsx) | Timeline | None (CSS) | Page-local | API | Low | No | Active, Duplicated (8) |

#### Meetings & Calendar

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| StatCard | `/employees/meetings` | [MeetingsOverviewTab.tsx:544](../src/app/pages/employee/meetings/tabs/MeetingsOverviewTab.tsx#L544) | [ds/patterns/stat-card.tsx](../src/ds/patterns/stat-card.tsx) | KPI card | Kit | Kit | API getMeetingsWorkspaceSummary | High | Yes | Active |
| StatCard (local) | `/employees/meetings`, `/employees/calendar/*` | [MeetingsList.tsx:1456](../src/app/modules/common/components/MeetingsList.tsx#L1456) | [app/modules/common/components/MeetingsList.tsx](../src/app/modules/common/components/MeetingsList.tsx) | KPI card | None (CSS) | Page-local | API getProjectMeetingAnalytics | Low | No | Active, Duplicated (3) |
| CostSummary, CostBreakdown | `/employees/meetings`, `/employees/calendar/*` | [MeetingsList.tsx:2669](../src/app/modules/common/components/MeetingsList.tsx#L2669), [:2670](../src/app/modules/common/components/MeetingsList.tsx#L2670) | [app/modules/common/components/MeetingsList.tsx](../src/app/modules/common/components/MeetingsList.tsx) | Cost KPI + breakdown | None (CSS) | Page-local | API getProjectMeetingAnalytics | Low | No | Active |
| WorkspaceSummaryCards | `/employees/calendar/*` | [CustomCalendar.tsx:784](../src/app/pages/employee/CustomCalendar.tsx#L784) | [app/pages/employee/calendar/workspace/WorkspaceSummaryCards.tsx](../src/app/pages/employee/calendar/workspace/WorkspaceSummaryCards.tsx) | KPI row | None (CSS) | Page-local | Page data (props) | Low | No | Active, Duplicated (3) |

#### Documents

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| StatTile (local) | `/employee/documents` | [DocumentsDirectory.tsx:296](../src/app/pages/employee/documents/DocumentsDirectory.tsx#L296), [:297](../src/app/pages/employee/documents/DocumentsDirectory.tsx#L297), [:298](../src/app/pages/employee/documents/DocumentsDirectory.tsx#L298) | [app/pages/employee/documents/DocumentsDirectory.tsx](../src/app/pages/employee/documents/DocumentsDirectory.tsx) | Stat tile | None (CSS) | Page-local | API fetchDocumentsDirectory | Low | No | Active, Duplicated (3) |
| CountPill | `/employee/documents` | [DocumentVaultView.tsx:278](../src/app/pages/employee/documents/DocumentVaultView.tsx#L278), [:279](../src/app/pages/employee/documents/DocumentVaultView.tsx#L279), [:280](../src/app/pages/employee/documents/DocumentVaultView.tsx#L280) | [app/pages/employee/documents/DocumentVaultView.tsx](../src/app/pages/employee/documents/DocumentVaultView.tsx) | Stat tile | None (CSS) | Page-local | Computed | Low | No | Active, Duplicated (3) |

#### Organization & Settings

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| StatCard | `/company/organization-profile`, `/admin/app-settings`, `/company/branches` | [OrganizationsPage.tsx:133](../src/app/pages/company/organization/OrganizationsPage.tsx#L133)<br>[index.tsx:605](../src/app/modules/common/components/BiometricDevicesModal/index.tsx#L605), [:606](../src/app/modules/common/components/BiometricDevicesModal/index.tsx#L606), [:607](../src/app/modules/common/components/BiometricDevicesModal/index.tsx#L607), [:608](../src/app/modules/common/components/BiometricDevicesModal/index.tsx#L608)<br>[DeveloperMfaPanel.tsx:358](../src/app/pages/admin/settings/DeveloperMfaPanel.tsx#L358), [:359](../src/app/pages/admin/settings/DeveloperMfaPanel.tsx#L359), [:360](../src/app/pages/admin/settings/DeveloperMfaPanel.tsx#L360), [:364](../src/app/pages/admin/settings/DeveloperMfaPanel.tsx#L364), [:365](../src/app/pages/admin/settings/DeveloperMfaPanel.tsx#L365), [:366](../src/app/pages/admin/settings/DeveloperMfaPanel.tsx#L366) | [ds/patterns/stat-card.tsx](../src/ds/patterns/stat-card.tsx) | KPI card | Kit | Kit | API | High | Yes | Active |
| SettingsNowTile | `/admin/app-settings` | [AppearancePanel.tsx:94](../src/app/pages/admin/settings/AppearancePanel.tsx#L94), [:101](../src/app/pages/admin/settings/AppearancePanel.tsx#L101), [:108](../src/app/pages/admin/settings/AppearancePanel.tsx#L108)<br>[DateTimePanel.tsx:167](../src/app/pages/admin/settings/DateTimePanel.tsx#L167), [:175](../src/app/pages/admin/settings/DateTimePanel.tsx#L175) | [app/pages/admin/settings/SettingsNowTile.tsx](../src/app/pages/admin/settings/SettingsNowTile.tsx) | Stat tile | None (CSS) | Shared (settings) | Computed | Medium | No | Active, Duplicated (3) |
| Profile completion (inline) | `/employee/profile/*` | [AccountHeader.tsx:182](../src/app/modules/accounts/AccountHeader.tsx#L182) | [app/modules/accounts/AccountHeader.tsx](../src/app/modules/accounts/AccountHeader.tsx) | Progress bar | None (CSS) | Inline | Computed | Low | No | Active, Duplicated (5) |

#### Company profile

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| DotMap | `/company-profile` | [slides.tsx:1125](../src/app/modules/company-profile/slides.tsx#L1125) | [app/modules/company-profile/slides.tsx](../src/app/modules/company-profile/slides.tsx) | Geographic dot map (SVG) | None (SVG) | Page-local | Page data (props) | Low | No | Active |
| WindingRoadJourney | `/company-profile` | [CompanyProfilePage.tsx:67](../src/app/pages/employee/company-profile/CompanyProfilePage.tsx#L67) | [app/pages/employee/company-profile/WindingRoadJourney.tsx](../src/app/pages/employee/company-profile/WindingRoadJourney.tsx) | Journey timeline (SVG) | None (SVG) | Page-local | Page data (props) | Low | No | Active |

#### Shared forms & wizards

| Component | Page (route) | Used at | Defined in | Type | Library | Implementation | Data source | Reusability | Storybook | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| Progress | Every route that opens the form or wizard | [AssignToProjectsDialog.tsx:299](../src/app/modules/common/components/AssignToProjectsDialog.tsx#L299)<br>[UploadPanel.tsx:158](../src/app/modules/project-gallery/UploadPanel.tsx#L158)<br>[stepper.tsx:50](../src/ds/patterns/stepper.tsx#L50)<br>[video-field.tsx:116](../src/ds/patterns/video-field.tsx#L116)<br>[WizardSidebar.tsx:86](../src/shared/form-engine/components/WizardSidebar/WizardSidebar.tsx#L86) | [ds/ui/progress.tsx](../src/ds/ui/progress.tsx) | Progress bar (upload, wizard) | Kit | Kit | Computed | High | No | Active |
| LinearProgress | Every route that opens the form or wizard | [stepper.tsx:94](../src/app/modules/common/components/ui/stepper.tsx#L94)<br>[GroupedWizard.tsx:537](../src/shared/form-engine/components/EnterpriseWizard/GroupedWizard.tsx#L537) | MUI package | Progress bar (wizard) | MUI | Direct | Computed | – | No | Active, Duplicated (5) |
| Upload / handover progress (inline) | Every route that opens the form or wizard | [index.tsx:193](../src/app/modules/common/components/DragDropFileField/index.tsx#L193)<br>[ManagerHandoverDialog.tsx:288](../src/app/modules/common/components/ManagerHandoverDialog.tsx#L288) | [app/modules/common/components/DragDropFileField/index.tsx](../src/app/modules/common/components/DragDropFileField/index.tsx) | Progress bar | None (CSS) | Inline | Computed | Low | No | Active, Duplicated (5) |

### 3.4 Other reachable visuals

| Item | Where | Note |
|---|---|---|
| Metronic demo charts | 18 widgets in `src/_metronic/partials/widgets/` (`ChartsWidget1` to `8`, `MixedWidget2`, `3`, `6` to `11`, `StatisticsWidget3`, `4`) | ApexCharts. Shown only on the template demo route [PrivateRoutes.tsx:263](../src/app/routing/PrivateRoutes.tsx#L263) |
| Address picker map | [SmartLocationPicker.tsx](../src/app/modules/common/components/SmartLocationPicker.tsx), used at [ContactAddressSection.tsx:202](../src/app/pages/employee/companies/forms/ContactAddressSection.tsx#L202), [LeadSections.tsx:922](../src/app/pages/employee/forms/lead/LeadSections.tsx#L922), [AddressInfo.tsx:363](../src/app/pages/employee/wizard/forms/AddressInfo.tsx#L363) and [AddressInfo.tsx:509](../src/app/pages/employee/wizard/forms/AddressInfo.tsx#L509) | Leaflet. A form input, not a visualization |
| Loading bars without a value | [GoogleContactsImportDialog.tsx:710](../src/app/pages/employee/companies/contacts/components/GoogleContactsImportDialog.tsx#L710), [SavedRunsPanel.tsx:90](../src/app/pages/employee/leads/lead/legacy-migration/SavedRunsPanel.tsx#L90), [CandidatesView.tsx:423](../src/app/pages/employee/recruitment/CandidatesView.tsx#L423), [RecruitmentOverview.tsx:453](../src/app/pages/employee/recruitment/RecruitmentOverview.tsx#L453) | MUI `LinearProgress` as a spinner. Not counted |

### 3.5 Mapping to ProjectInventory

[PROJECT-INVENTORY.md](PROJECT-INVENTORY.md) covers charts in one row, "Charts / Graphs / Bars" (line 10, audited 19 Nov). KPI cards, timelines and maps have no row of their own. Differences found (corrected in the inventory on 2026-12-23):

| ProjectInventory says | The code shows |
|---|---|
| Recharts is used in `pages/billing/reports/shared/ReportChart.tsx` | That file does not exist |
| The kit Chart is used by `ReimbursementCharts.tsx` | [BillingDashboard.tsx:297](../src/app/pages/billing/dashboard/BillingDashboard.tsx#L297) uses it too |
| The kit Progress is used by `UploadPanel.tsx` | 13 live files use it |
| `Bar`, `Dumbell` and `HeatMap` are custom SVG charts | All three render nothing today |

[CALENDAR_ARCHITECTURE_AUDIT.md](CALENDAR_ARCHITECTURE_AUDIT.md) (line 195, item D7) also lists `HeatMap` as a working heat map.

---

## 4. Design System & Storybook Findings

### 4.1 What the design system already has

| Component | Live use | Stories | In COMPONENT_USAGE.md | Finding |
|---|---|---|---|---|
| [Chart](../src/ds/ui/chart.tsx) | 2 files | No (page removed) | No | shadcn Chart on Recharts with container, tooltip and legend. Supports light and dark colours |
| [StatCard](../src/ds/patterns/stat-card.tsx) | 14 files, 42 sites | `Components/Cards/Stat Card` | Yes | The standard KPI card. Has trend, sparkline, tones and link, and respects reduced motion |
| [Progress](../src/ds/ui/progress.tsx) | 13 files, 14 sites | **None** | No | Widely used, undocumented |
| [BreakdownBar](../src/ds/patterns/breakdown-bar.tsx) | **0** | `Patterns/Breakdown Bar` | No | Built, never adopted. Five hand-made copies exist instead |
| [Timeline](../src/ds/patterns/timeline.tsx) | 1 file | `Patterns/Timeline` | No | Four other timelines exist |
| [CountUp](../src/ds/effects/count-up.tsx) | 4 files | `Effects/Count Up` | No | Animated number |

**The kit fits Base Maia.** The Chart is shadcn's own component, so it already follows the theme, and nothing needs a second UI library.

### 4.2 Gaps in the kit

- **No chart card.** Title, subtitle, legend, loading, empty and error are rebuilt around every chart. The cleanest version is local to one file: `ChartCard` at [ReimbursementCharts.tsx:159](../src/app/pages/employee/reimbursement/components/ReimbursementCharts.tsx#L159) and `EmptyBody` at [ReimbursementCharts.tsx:78](../src/app/pages/employee/reimbursement/components/ReimbursementCharts.tsx#L78).
- **No donut or ranked-bar component**, the two most repeated chart shapes in the app.
- **Chart colours are light-theme only.** [tokens.css:115](../src/ds/styles/tokens.css#L115) defines five, and the dark theme at [tokens.css:198](../src/ds/styles/tokens.css#L198) changes only the first.
- **Stories miss shapes the app uses:** ranked horizontal bars, a line against a target, and loading, empty and error states.

### 4.3 Components outside the design system

**The two kit Chart screens are the model to copy.** `ReimbursementCharts` has tokens, loading, empty states and keyboard-friendly legend rows. Its weak points are 38 arbitrary Tailwind values, 6 uses of `any` and a hard-coded purple at [ReimbursementCharts.tsx:409](../src/app/pages/employee/reimbursement/components/ReimbursementCharts.tsx#L409).

| Area | What differs today |
|---|---|
| Styling | Cards are built with MUI, Bootstrap, Tailwind, kit Card or inline styles, depending on the file |
| Typography | Inter and Barlow are set inline in the lead analytics files, e.g. [PipelineHealthRing.tsx](../src/app/pages/dashboard/leadAnalytics/PipelineHealthRing.tsx). Other charts inherit the app font |
| Colours | Hard-coded hex in nearly every chart outside the kit (section 5.1) |
| Tooltips | Four styles: kit tooltip, Bootstrap-classed Recharts tooltips, HTML strings (ECharts, salary chart) and ApexCharts defaults |
| Legends | Three hand-built pie legends, library legends, kit legend rows |
| Axes and numbers | Eight private short-number formatters beside the shared one (section 6.3) |
| Fullscreen | Built separately in `RankedBarChart` and in each of the three lead target charts |

---

## 5. Technical Quality Assessment

### 5.1 By criterion

| Criterion | Rating | Evidence |
|---|---|---|
| Maintainability | Poor | `Graphs.tsx` is 2,483 lines and holds ten charts plus tables. Five live chart files exceed the 600-line limit |
| Reusability | Mixed | `RankedBarChart` (9 sites) and `StatCard` (42) are reused well. Most others have one caller |
| Readability | Mixed | Large commented-out blocks in `Graphs.tsx` and `BarChart.tsx`. The kit-based charts are clear |
| Scalability | Poor | A new chart today means picking an engine, a tooltip, a legend and a colour scheme again |
| TypeScript | Poor | 71 `any` in `Graphs.tsx`, 15 in `YearlyPerformanceAnalytics`. One of them hid a real fault (5.2, item 1) |
| Responsiveness | Mixed | The ApexCharts wrappers set fixed breakpoints in JavaScript. `Graphs.tsx` has no responsive rules, and its donut is fixed at 160 px |
| Accessibility | Poor | None of the 10 ApexCharts components and only 1 of the 4 ECharts components has any ARIA attributes. Recharts 3 turns on its keyboard layer by default |
| Performance | Poor | Section 2.5. The disabled attendance charts still have their data calculated |
| Theming | Poor | No colour tokens and no dark-mode handling outside the two kit screens. *Not verified in a browser* |
| Data handling | Good | The traced charts read live services. Some calculations have unit tests ([metricWiring.test.ts](../src/app/pages/dashboard/leadAnalytics/metricWiring.test.ts), [calendarChartStats.test.ts](../src/app/pages/employee/attendance/personal/views/my-attendance/calendarChartStats.test.ts)) |
| Loading and empty states | Mixed | Present on most pages, each built differently |
| Error handling | Poor | 11 files show a failed request as "no data" (5.2, item 6) |
| Customization | Mixed | Admin-set colours work, but `LeadsCustomGraph` decides its buttons from words in the title |

**Measured on the live chart files**

| File | Lines | Hard-coded hex | `any` | Colour tokens | ARIA / roles |
|---|---|---|---|---|---|
| [Graphs.tsx](../src/app/modules/common/components/Graphs.tsx) | 2,483 | 316 | 71 | No | 11 |
| [LeadReferralAnalytics.tsx](../src/app/pages/employee/companies/companies/components/LeadReferralAnalytics.tsx) | 733 | 15 | 4 | No | 0 |
| [BarChart.tsx](../src/app/pages/employee/projects/commonComponents/BarChart.tsx) | 719 | 27 | 8 | No | 0 |
| [LeadsCustomGraph.tsx](../src/app/pages/employee/leads/overview/commonComponents/LeadsCustomGraph.tsx) | 698 | 13 | 1 | No | 0 |
| [YearlyPerformanceAnalytics.tsx](../src/app/pages/employee/leads/overview/components/charts/YearlyPerformanceAnalytics.tsx) | 666 | 21 | 15 | No | 2 |
| [CompaniesByTypeChart.tsx](../src/app/pages/employee/companies/companyOverview/components/CompaniesByTypeChart.tsx) | 592 | 50 | 1 | No | 5 |
| [CustomChart.tsx](../src/app/pages/employee/projects/commonComponents/CustomChart.tsx) | 586 | 14 | 1 | No | 0 |
| [MonthlyLeadsChart.tsx](../src/app/pages/employee/leads/overview/components/charts/MonthlyLeadsChart.tsx) | 574 | 20 | 9 | No | 2 |
| [MonthlyBarWithTarget.tsx](../src/app/pages/employee/leads/overview/components/charts/MonthlyBarWithTarget.tsx) | 555 | 20 | 6 | No | 2 |
| [AuditInsights.tsx](../src/modules/audit/AuditInsights.tsx) | 536 | 2 | 0 | No | 16 |
| [MonthlySalaryComparison.tsx](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/MonthlySalaryComparison.tsx) | 439 | 34 | 9 | No | 0 |
| [YearlyStatusCountChart.tsx](../src/app/pages/employee/projects/commonComponents/YearlyStatusCountChart.tsx) | 435 | 11 | 8 | No | 0 |
| [CompaniesByLocationAndSatatus.tsx](../src/app/pages/employee/companies/companyOverview/components/CompaniesByLocationAndSatatus.tsx) | 376 | 11 | 7 | No | 0 |
| [RankedBarChart.tsx](../src/app/pages/dashboard/leadAnalytics/RankedBarChart.tsx) | 351 | 16 | 4 | No | 5 |
| [MonthlySalaryPieChart.tsx](../src/modules/payroll/components/charts/MonthlySalaryPieChart.tsx) | 325 | 45 | 3 | No | 0 |
| `TaskCustomChart.tsx` (removed) | 290 | 12 | 1 | No | 0 |
| [AcquisitionGauge.tsx](../src/app/pages/dashboard/leadAnalytics/AcquisitionGauge.tsx) | 175 | 7 | 3 | No | 0 |
| [IncrementGrowthChart.tsx](../src/app/pages/employee/increment/components/IncrementGrowthChart.tsx) | 114 | 0 (legacy theme values) | 2 | No | 0 |
| [ReimbursementCharts.tsx](../src/app/pages/employee/reimbursement/components/ReimbursementCharts.tsx) | 427 | 0 | 6 | **Yes** | 8 |
| [BillingDashboard.tsx](../src/app/pages/billing/dashboard/BillingDashboard.tsx) | 408 | 0 | 0 | **Yes** | 4 |

### 5.2 Confirmed faults

Found by reading the code. None were fixed.

1. **Clicking a month in the reimbursement chart does nothing.** [ReimbursementCharts.tsx:276](../src/app/pages/employee/reimbursement/components/ReimbursementCharts.tsx#L276) reads `activePayload`, which Recharts 3 no longer sends. The page expects the click at [ReimbursementWorkspace.tsx:268](../src/app/pages/employee/reimbursement/views/ReimbursementWorkspace.tsx#L268).
2. **The loan page shows attendance wording.** [LoanDetails.tsx:437](../src/app/pages/employee/loans/personal/views/LoanDetails.tsx#L437) reuses the attendance `Donut`, which always prints "Present" ([Graphs.tsx:227](../src/app/modules/common/components/Graphs.tsx#L227)), "Attendance Rate" ([Graphs.tsx:267](../src/app/modules/common/components/Graphs.tsx#L267)) and "days". The number beside "Present" is the count of pending instalments.
3. **"New Status" on the dashboard's project chart opens the lead status form.** The button appears because the title contains "status" ([LeadsCustomGraph.tsx:410](../src/app/pages/employee/leads/overview/commonComponents/LeadsCustomGraph.tsx#L410)) and always opens the form at [LeadsCustomGraph.tsx:629](../src/app/pages/employee/leads/overview/commonComponents/LeadsCustomGraph.tsx#L629). The chart is at [DashboardGraph.tsx:338](../src/app/pages/dashboard/DashboardGraph.tsx#L338). Project statuses have their own form.
4. **Hovering a legend row in the salary donut does not enlarge its slice.** [MonthlySalaryPieChart.tsx:213](../src/modules/payroll/components/charts/MonthlySalaryPieChart.tsx#L213) passes `activeIndex`, which Recharts 3 ignores. The centre label still updates.
5. **Two lead charts are always layered above the page.** [MonthlyBarWithTarget.tsx:249](../src/app/pages/employee/leads/overview/components/charts/MonthlyBarWithTarget.tsx#L249) and [YearlyPerformanceAnalytics.tsx:366](../src/app/pages/employee/leads/overview/components/charts/YearlyPerformanceAnalytics.tsx#L366) always set `zIndex: 1070`. The same problem was fixed only in [MonthlyLeadsChart.tsx:331](../src/app/pages/employee/leads/overview/components/charts/MonthlyLeadsChart.tsx#L331), where a comment explains that the card otherwise covers the sticky header.
6. **Failed requests look like empty data** in 11 files, with no message to the user:
   - [MonthlyBarWithTarget.tsx:207](../src/app/pages/employee/leads/overview/components/charts/MonthlyBarWithTarget.tsx#L207)
   - [YearlyPerformanceAnalytics.tsx:135](../src/app/pages/employee/leads/overview/components/charts/YearlyPerformanceAnalytics.tsx#L135)
   - [MonthlyLeadsTrend.tsx:60](../src/app/pages/employee/leads/overview/components/MonthlyLeadsTrend.tsx#L60)
   - [ClientAnalysisSection.tsx:64](../src/app/pages/dashboard/leadAnalytics/ClientAnalysisSection.tsx#L64)
   - [ProjectTeamsSection.tsx:59](../src/app/pages/employee/projects/overview/ProjectTeamsSection.tsx#L59)
   - [ContactsOverview.tsx:45](../src/app/pages/employee/companies/contacts/components/ContactsOverview.tsx#L45)
   - The four task views: fixed, merged into [TaskOverview.tsx](../src/app/pages/employee/tasks/taskOverView/TaskOverview.tsx)
   - [BillingDashboard.tsx:148](../src/app/pages/billing/dashboard/BillingDashboard.tsx#L148) (reads only `data` and `isLoading`)
7. **The yearly salary chart always runs April to March.** The months are fixed at [MonthlySalaryComparison.tsx:48](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/MonthlySalaryComparison.tsx#L48), so a company with another fiscal year sees the wrong order.

### 5.3 Risks that need a check

- **HTML in ECharts tooltips.** Labels go into an HTML string unescaped at [RankedBarChart.tsx:123](../src/app/pages/dashboard/leadAnalytics/RankedBarChart.tsx#L123), [AcquisitionGauge.tsx:69](../src/app/pages/dashboard/leadAnalytics/AcquisitionGauge.tsx#L69), [LeadServiceTreemap.tsx:43](../src/app/pages/dashboard/leadAnalytics/LeadServiceTreemap.tsx#L43) and [LeadStatusFunnel.tsx:48](../src/app/pages/dashboard/leadAnalytics/LeadStatusFunnel.tsx#L48). These labels are names that users type. If the backend does not clean them, a crafted name could run a script in another user's browser. The backend was not checked.
- **Legend rows could disappear.** [LeadsCustomGraph.tsx:246](../src/app/pages/employee/leads/overview/commonComponents/LeadsCustomGraph.tsx#L246) treats items with the same id and value as duplicates. The lead data paths that were traced always supply ids, so no live failure was found.

### 5.4 Over-engineering

- `LeadsCustomGraph` accepts 16 chart types, but its callers use two. It also contains six configuration dialogs.
- Each lead target chart carries its own fetch, tooltip, formatter, fullscreen mode, period buttons and target button.
- `CompaniesByTypeChart` is a 592-line hand-built tree chart with its own layout measuring and saved preferences, used once.

---

## 6. Duplication & Technical Debt

### 6.1 Duplicate groups

68 live implementations do 8 jobs. **43 of them (groups 3, 4, 5 and 8) repeat something the design system already has.**

| # | Job | Versions | Occurrences | Implementations | Kit component |
|---|---|---|---|---|---|
| 1 | Pie and donut cards | 7 | 27 | [CustomPieCharts](../src/app/pages/employee/leads/overview/commonComponents/LeadsCustomGraph.tsx), [Donut](../src/app/modules/common/components/Graphs.tsx), [Polar](../src/app/modules/common/components/Graphs.tsx), [Donut (audit)](../src/modules/audit/AuditInsights.tsx), [CustomPieChart](../src/app/pages/employee/projects/commonComponents/CustomChart.tsx), `TaskCustomChart` (removed), [MonthlySalaryPieChart](../src/modules/payroll/components/charts/MonthlySalaryPieChart.tsx) | None yet. Build `DonutChart` |
| 2 | Lead target charts | 3 | 3 | [MonthlyLeadsChart](../src/app/pages/employee/leads/overview/components/charts/MonthlyLeadsChart.tsx), [MonthlyBarWithTarget](../src/app/pages/employee/leads/overview/components/charts/MonthlyBarWithTarget.tsx), [YearlyPerformanceAnalytics](../src/app/pages/employee/leads/overview/components/charts/YearlyPerformanceAnalytics.tsx) | None yet. Merge into one card |
| 3 | KPI and stat tiles | 24 | 94 | [KpiStatCard](../src/app/pages/dashboard/leadAnalytics/KpiStatCard.tsx), [EmployeeStatGrid](../src/app/modules/common/components/EmployeeStatGrid.tsx), [StatTile (Tailwind)](../src/app/modules/common/components/ui/tw/Patterns.tsx), [TimeStat](../src/app/pages/employee/attendance/AttendanceConfig/component/DailyShiftTime.tsx), [StatTile (MUI)](../src/app/modules/common/components/ui/patterns.tsx), [Kpi (audit)](../src/modules/audit/AuditInsights.tsx), [DetailSummaryBar](../src/app/modules/detail-page/DetailPageComponents.tsx), [StatGrid](../src/app/pages/employee/entity/detail/sections/SummarySection.tsx), [Metric](../src/app/pages/employee/tasks/components/TaskTimePanel.tsx), [ScoreOverview](../src/app/pages/employee/kpis/personal/components/ScoreOverview.tsx), [KpiCompactList](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/components/salary/KpiCompactList.tsx), [YearlyKpiCard](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/components/salary/YearlyKpiCard.tsx), [MonthlyOverviewCard](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/MonthlyOverviewCard.tsx), [YearlyOverViewCard](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/YearlyOverViewCard.tsx), [SalarySummaryCard](../src/app/pages/employee/salary/admin/SalarySummaryCard.tsx), [EmployeeMetricCard](../src/app/pages/employee/salary/personal/views/my-salary/EmployeeDetailsCard.tsx), [IncrementKPISection](../src/app/pages/employee/increment/components/IncrementKPISection.tsx), [FooterStat](../src/app/pages/employee/increment/components/widgets.tsx), [SummaryTile](../src/app/pages/billing/project/ProjectBillingWorkspace.tsx), [StatCard (local)](../src/app/modules/common/components/MeetingsList.tsx), [WorkspaceSummaryCards](../src/app/pages/employee/calendar/workspace/WorkspaceSummaryCards.tsx), [StatTile (local)](../src/app/pages/employee/documents/DocumentsDirectory.tsx), [CountPill](../src/app/pages/employee/documents/DocumentVaultView.tsx), [SettingsNowTile](../src/app/pages/admin/settings/SettingsNowTile.tsx) | `StatCard` |
| 4 | Stacked segment bars | 5 | 6 | [Leave split bar (inline)](../src/app/pages/employee/attendance/personal/views/my-leaves/ApplyLeave.tsx), [CompositionBar](../src/app/pages/employee/leads/lead/legacy-migration/AnalysisSummary.tsx), [ImpactBar](../src/modules/audit/AuditInsights.tsx), [YearSummaryPanel](../src/app/pages/employee/increment/components/YearSummaryPanel.tsx), [SegmentBar](../src/app/pages/employee/courtesy-desk/components/Overview.tsx) | `BreakdownBar` (0 app users) |
| 5 | Progress bars | 10 | 37 | [PerformanceBadge](../src/app/pages/employee/kpis/personal/components/PerformanceBadge.tsx), [StreakIndicator](../src/app/modules/common/components/Graphs.tsx), [TotalWorkingTime](../src/app/modules/common/components/Graphs.tsx), [OverviewAttendance](../src/app/pages/employee/attendance/personal/views/overview/StatisticsOverview.tsx), [LeaveBalanceItem](../src/app/pages/employee/attendance/personal/views/my-leaves/LeaveBalanceItem.tsx), MUI LinearProgress, [ProgressBar](../src/app/pages/employee/entity/detail/sections/DeliverablesSection.tsx), [TaskProgress](../src/app/pages/employee/tasks/components/primitives.tsx), [Profile completion (inline)](../src/app/modules/accounts/AccountHeader.tsx), [Upload / handover progress (inline)](../src/app/modules/common/components/DragDropFileField/index.tsx) | `Progress` |
| 6 | Rings and gauges | 5 | 7 | [ProgessBar](../src/app/modules/common/components/Graphs.tsx), [StokedCircle](../src/app/modules/common/components/Graphs.tsx), [OverviewProgessBar](../src/app/pages/employee/attendance/personal/views/overview/StatisticsOverview.tsx), [PipelineHealthRing](../src/app/pages/dashboard/leadAnalytics/PipelineHealthRing.tsx), [ScoreRing](../src/app/pages/employee/companies/companies/components/CompaniesRating.tsx) | None yet. `ProgressRing` in phase 3 |
| 7 | Ranked bars | 10 | 27 | [MultipleRadialBar](../src/app/modules/common/components/Graphs.tsx), [RankedBarChart](../src/app/pages/dashboard/leadAnalytics/RankedBarChart.tsx), [FieldList](../src/app/pages/employee/leads/lead/legacy-migration/summaryChrome.tsx), [PipelineDistribution](../src/app/pages/dashboard/leadAnalytics/PipelineDistribution.tsx), [Bar (audit)](../src/modules/audit/AuditInsights.tsx), [CompaniesByTypeChart](../src/app/pages/employee/companies/companyOverview/components/CompaniesByTypeChart.tsx), [Time share bars (inline)](../src/app/pages/employee/tasks/components/TaskTimePanel.tsx), [GrowthPerYearBreakdown](../src/app/pages/employee/increment/components/GrowthPerYearBreakdown.tsx), [ReimbursementCharts](../src/app/pages/employee/reimbursement/components/ReimbursementCharts.tsx), [BarRow](../src/app/pages/employee/recruitment/RecruitmentOverview.tsx) | None yet. Build `RankedBarList` |
| 8 | Timelines | 4 | 4 | [AuditTimeline](../src/modules/audit/AuditTimeline.tsx), [RevisionTimeline](../src/app/pages/employee/leads/lead/components/dms/components/RevisionTimeline.tsx), [IncrementTimeline](../src/app/pages/employee/increment/components/IncrementTimeline.tsx), [HistoryTimeline](../src/app/pages/employee/courtesy-desk/components/GroupActivityLog.tsx) | `Timeline` |

Some group 3 tiles suit their screen well, such as the `DetailSummaryBar` strip. Belonging to a group means the job overlaps, not that each one must be replaced.

### 6.2 Unused code

**27 files, about 4,750 lines, are not reachable from the app.** Some are still imported or re-exported without being rendered, so those lines go too: [index.ts](../src/app/pages/dashboard/leadAnalytics/index.ts), [index.ts](../src/app/modules/configuration/index.ts), [Custom.tsx:41](../src/app/pages/employee/leads/overview/components/Custom.tsx#L41), [DocumentManagementCenter.tsx:12](../src/app/pages/employee/leads/lead/components/dms/components/DocumentManagementCenter.tsx#L12), [MaterialToggleLeaderboard.tsx:5](../src/app/pages/employee/kpis/MaterialToggleLeaderboard.tsx#L5) and [KpiGraphicalToggle.tsx:5](../src/app/pages/employee/kpis/personal/views/my-kpi/KpiGraphicalToggle.tsx#L5).

The three KPI views are unused because their calls are commented out ([MaterialToggleLeaderboard.tsx:313](../src/app/pages/employee/kpis/MaterialToggleLeaderboard.tsx#L313), [MaterialToggleLeaderboard.tsx:364](../src/app/pages/employee/kpis/MaterialToggleLeaderboard.tsx#L364), [KpiGraphicalToggle.tsx:351](../src/app/pages/employee/kpis/personal/views/my-kpi/KpiGraphicalToggle.tsx#L351)). Confirm they are not coming back before deleting them.

| Area | Files |
|---|---|
| Dashboard | [CategorySunburst.tsx](../src/app/pages/dashboard/leadAnalytics/CategorySunburst.tsx), [LocationBubbleChart.tsx](../src/app/pages/dashboard/leadAnalytics/LocationBubbleChart.tsx), [YearlyGrowthChart.tsx](../src/app/pages/dashboard/leadAnalytics/YearlyGrowthChart.tsx), [YearlyInsightsPanel.tsx](../src/app/pages/dashboard/leadAnalytics/YearlyInsightsPanel.tsx), [ProjectCommandCenter.tsx](../src/app/pages/dashboard/projectAnalytics/ProjectCommandCenter.tsx), [ProjectCommandCenterKpi.tsx](../src/app/pages/dashboard/projectAnalytics/ProjectCommandCenterKpi.tsx), [ProjectHealthMatrix.tsx](../src/app/pages/dashboard/projectAnalytics/ProjectHealthMatrix.tsx), [ProjectPipelineBoard.tsx](../src/app/pages/dashboard/projectAnalytics/ProjectPipelineBoard.tsx), [projectAnalyticsUtils.ts](../src/app/pages/dashboard/projectAnalytics/projectAnalyticsUtils.ts), [index.ts](../src/app/pages/dashboard/projectAnalytics/index.ts) |
| Leads | [ChartCard.tsx](../src/app/pages/employee/leads/overview/commonComponents/ChartCard.tsx), [FullScreenChartModal.tsx](../src/app/pages/employee/leads/overview/commonComponents/FullScreenChartModal.tsx), [YearlyCumulativePerformance.tsx](../src/app/pages/employee/leads/overview/components/charts/YearlyCumulativePerformance.tsx), [dummyDashboardData.ts](../src/app/pages/employee/leads/overview/components/dummyDashboardData.ts) (mock data), [StorageUsageWidget.tsx](../src/app/pages/employee/leads/lead/components/dms/components/StorageUsageWidget.tsx) |
| Projects | [ProjectByLocationChart.tsx](../src/app/pages/employee/projects/commonComponents/ProjectByLocationChart.tsx), [ProjectAnalyticsDashboard.tsx](../src/app/pages/employee/projects/overview/ProjectAnalyticsDashboard.tsx) |
| Companies | [Monthly.tsx](../src/app/pages/employee/companies/companyOverview/components/Monthly.tsx), [Custom.tsx](../src/app/pages/employee/companies/companyOverview/components/Custom.tsx) |
| Attendance | [LeaveUsageGraph.tsx](../src/app/pages/employee/attendance/personal/views/my-leaves/LeaveUsageGraph.tsx), [BalanceGauge.tsx](../src/app/pages/employee/attendance/personal/views/my-leaves/BalanceGauge.tsx), [RangeStatBar.tsx](../src/app/pages/employee/attendance/personal/views/my-leaves/RangeStatBar.tsx) |
| KPI | [AllTime.tsx](../src/app/pages/employee/kpis/common/AllTime.tsx), [Daily.tsx](../src/app/pages/employee/kpis/common/Daily.tsx), [Daily.tsx](../src/app/pages/employee/kpis/personal/views/my-kpi/Daily.tsx) |
| Others | [ConfigStatsCards.tsx](../src/app/modules/configuration/ConfigStatsCards.tsx), [PaymentProgressCard.tsx](../src/app/pages/employee/salary/personal/views/my-salary/Toggle/components/salary/PaymentProgressCard.tsx) |

**Unused parts inside live files:** `KpiPill`, `GroupSummaryBar` and `AnalyticStat` in [PipelinePerformance.tsx](../src/app/pages/dashboard/leadAnalytics/PipelinePerformance.tsx), `HealthGauge` at [widgets.tsx:7](../src/app/pages/employee/entity/detail/widgets.tsx#L7), and the tracker tiles at [trackerKit.tsx:146](../src/app/pages/billing/components/trackerKit.tsx#L146).

**Charts switched off on purpose.** `Dumbell`, `Bar` and `HeatMap` in [Graphs.tsx](../src/app/modules/common/components/Graphs.tsx) return nothing (from lines 771, 928 and 1091). They are still called in 11 places, and their data is still prepared.

### 6.3 Other debt

- **Short-number formatters.** `formatCurrencyCompact` at [currency.ts:136](../src/utils/currency.ts#L136) handles currencies and lakh/crore. Eight private versions exist:
  - `formatShort` at [MonthlyLeadsChart.tsx:67](../src/app/pages/employee/leads/overview/components/charts/MonthlyLeadsChart.tsx#L67), [MonthlyBarWithTarget.tsx:34](../src/app/pages/employee/leads/overview/components/charts/MonthlyBarWithTarget.tsx#L34) and [YearlyPerformanceAnalytics.tsx:28](../src/app/pages/employee/leads/overview/components/charts/YearlyPerformanceAnalytics.tsx#L28)
  - `formatLeadCount` at [MonthlyBarWithTarget.tsx:48](../src/app/pages/employee/leads/overview/components/charts/MonthlyBarWithTarget.tsx#L48) and [YearlyPerformanceAnalytics.tsx:42](../src/app/pages/employee/leads/overview/components/charts/YearlyPerformanceAnalytics.tsx#L42), and `formatIndianNumber` at [MonthlyLeadsChart.tsx:48](../src/app/pages/employee/leads/overview/components/charts/MonthlyLeadsChart.tsx#L48)
  - `shortInr` at [BillingDashboard.tsx:42](../src/app/pages/billing/dashboard/BillingDashboard.tsx#L42)
  - `money` at [ReimbursementCharts.tsx:66](../src/app/pages/employee/reimbursement/components/ReimbursementCharts.tsx#L66)
- **Debug logging left in:** [MonthlyLeadsChart.tsx:107](../src/app/pages/employee/leads/overview/components/charts/MonthlyLeadsChart.tsx#L107) and [BarChart.tsx:275](../src/app/pages/employee/projects/commonComponents/BarChart.tsx#L275).

---

## 7. Recommended Target Architecture

*Recommendations start here.*

> **Superseded on 2026-12-22.** The engine is TanStack Charts, not Recharts, and the component list changed (for example, one `CartesianChart` replaces "write Recharts in place" in 7.5). This section is kept as the original recommendation. The current plan is in [Decision and plan](#decision-and-plan-tanstack-charts).

### 7.1 Is Recharts with shadcn conventions the right base?

**Yes.** The evidence supports the decision already recorded in [FUTURE_ENHANCEMENTS.md](FUTURE_ENHANCEMENTS.md) (line 472):

- It covers every chart type in live use: column, bar, line, area, combined, donut, funnel and treemap.
- The kit already contains it, themed for Base Maia, and two screens prove it works.
- It draws React elements, so tooltips are normal components and the HTML risk in 5.3 goes away.
- Seven of the 21 live library-drawn components already use it.

The comparison with other chart libraries is at the [top of this document](#chart-library-comparison).

### 7.2 Structure

| Layer | Contents | Location |
|---|---|---|
| Engine | Recharts | dependency |
| Base | `ChartContainer`, `ChartTooltip`, `ChartLegend` (exist, keep unchanged) | `src/ds/ui/chart.tsx` |
| Shared patterns | `ChartCard`, `DonutChart`, `RankedBarList` (new), `StatCard`, `BreakdownBar`, `Timeline` (exist) | `src/ds/patterns/` |
| Screens | Column, line and area charts written with Recharts inside `ChartContainer` | next to the screen |

### 7.3 New components, with the usage that justifies each

| Component | Justified by | Scope |
|---|---|---|
| `ChartCard` | Every library chart rebuilds this frame | Title, subtitle, action, footer, and `loading`, `empty` and `error` with retry. Lift it from `ReimbursementCharts` |
| `DonutChart` | Group 1: 7 versions, 27 sites | Slices with label, value and colour, a centre label, a legend and an optional click |
| `RankedBarList` | Group 7: 10 versions, 27 sites | Label, value, bar and an optional click. Plain CSS, no chart engine needed |
| `ProgressRing` | Group 6: 5 versions, 7 sites | Build only when the attendance screens migrate (phase 3) |

### 7.4 Colours

- Use `--chart-1` to `--chart-5` for fixed series, and set dark values for 2 to 5.
- Keep admin-set colours. Pass them through `toneStyle()` in [tone.ts](../src/ds/lib/tone.ts), the existing helper.
- With more than five categories and no admin colours, group the smallest into "Other".

### 7.5 What not to build

- **No `BarChart`, `LineChart` or `AreaChart` wrappers.** shadcn's convention is to write Recharts directly inside `ChartContainer`. A wrapper would repeat the `LeadsCustomGraph` problem.
- **No separate loading or empty components.** They are states of `ChartCard`.
- **No separate chart theme file.** The CSS tokens already do this.
- **No funnel or treemap component.** Each has one use, so write it in place.

---

## 8. Migration Impact Assessment

### 8.1 Files that may change

| Work | Existing files |
|---|---|
| Moving all charts to the kit Chart | 46 |
| Optional tile, bar and timeline clean-up (groups 3 to 8) | 105, of which some overlap |
| **Both together** | **137** |
| Unused files to delete | 27 |
| Metronic demo widgets to delete (needed to drop ApexCharts) | 18, plus the demo page |
| Project setup | 5: [package.json](../package.json), `pnpm-lock.yaml`, [vite.config.ts](../vite.config.ts), [main.tsx](../src/main.tsx), [PrivateRoutes.tsx](../src/app/routing/PrivateRoutes.tsx) |

That is **up to 187 existing files**. Only the chart migration, setup and demo removal (69 files) are needed to reach one engine.

### 8.2 Components to replace

| Current | Replacement |
|---|---|
| `LeadsCustomGraph`, `CustomChart`, `TaskCustomChart`, `Graphs` `Donut` and `Polar`, `MonthlySalaryPieChart`, `AcquisitionGauge` | `DonutChart` in `ChartCard` |
| `RankedBarChart` (ECharts) | `RankedBarList` in `ChartCard` |
| `MonthlyLeadsChart`, `MonthlyBarWithTarget`, `YearlyPerformanceAnalytics` | One lead target card with three chart bodies, on the kit Chart |
| `YearlyStatusCountChart`, `CustomBarChart`, `CompaniesByLocationAndSatatus`, `LeadReferralAnalytics`, `MonthlySalaryComparison`, `IncrementGrowthChart` | Same component, redrawn on the kit Chart |
| `LeadStatusFunnel`, `LeadServiceTreemap` | Recharts funnel and treemap, in place |
| `ProgessBar`, `StokedCircle`, `OverviewProgessBar` | `ProgressRing` |
| `StreakIndicator`, `TotalWorkingTime`, MUI `LinearProgress` with a value | Kit `Progress` |
| The five segment bars in group 4 | Kit `BreakdownBar` |
| The hand-made CSS bars in group 7 | `RankedBarList` |
| The four timelines in group 8 | Kit `Timeline` |

### 8.3 Components that stay unchanged

- Kit: `Chart`, `StatCard`, `Progress`, `BreakdownBar`, `Timeline`, `CountUp`.
- Screens already on the kit: `ReimbursementCharts` and `BillingDashboard`, apart from the fixes in 5.2.
- All Leaflet maps, the calendars and the company profile slides.
- `CompaniesByTypeChart`: unusual shape, one use. Revisit only if that screen is rebuilt.
- KPI leaderboard, score table, and the audit screen's small SVG charts, which already have ARIA labels.

### 8.4 Dependencies

| When | Remove |
|---|---|
| Now | `chart.js` (its types and the five map packages were removed on 2026-12-24) |
| After phase 2 | `echarts`, `echarts-for-react` |
| After phase 3 | `apexcharts`, `react-apexcharts` |

Nothing needs to be added.

### 8.5 New components and modules affected

- **New:** `ChartCard`, `DonutChart`, `RankedBarList`, and later `ProgressRing`.
- **Modules in the chart migration (11):** Dashboard, Attendance & Leave, Leads, Projects, Companies, Contacts, Tasks, Salary & Payroll, Increment, Loans and, for one fix, Reimbursements. Billing needs only an error state.

---

## 9. Prioritized Implementation Roadmap

> **Superseded on 2026-12-22 for phases 1 to 5.** They are replaced by the chunks in [Decision and plan](#decision-and-plan-tanstack-charts). Phase 0 (fixes and removals) does not depend on the engine and is still open.

Each phase can ship alone and needs its own approval.

### Phase 0: Fixes and removals

| | |
|---|---|
| **Objective** | Fix the faults and stop unneeded downloads, with no visual redesign |
| **Scope** | The seven faults in 5.2. Escape ECharts tooltip labels. Load the dashboard with `lazy()`. Remove chart.js and the five unused map packages. Delete the 27 unused files. Remove or restore the three disabled attendance charts |
| **Modules** | Reimbursements, Loans, Dashboard, Salary, Leads, Projects, Contacts, Tasks, Billing, Attendance |
| **Expected files** | About 35 edited, 27 deleted |
| **Dependencies** | A decision on the disabled charts (section 10.6) |
| **Risks** | Low. The first dashboard visit shows a short loading state. Another static import could still pull a library in, so re-measure the build |
| **Outcome** | Sign-in no longer downloads up to 758 kB of chart and map code. Seven packages removed |

### Phase 1: Design-system foundation

| | |
|---|---|
| **Objective** | Make the kit ready for every chart in the app |
| **Scope** | Build `ChartCard`, `DonutChart` and `RankedBarList`. Set dark values for chart colours 2 to 5. Add the missing Chart stories and a Progress story. Document Chart, Progress, BreakdownBar and Timeline in COMPONENT_USAGE.md |
| **Modules** | None. Storybook only |
| **Expected files** | About 10 in `src/ds`, plus one document |
| **Dependencies** | None |
| **Risks** | Over-building. Include only props that a current screen needs |
| **Outcome** | Approved components in Storybook before any screen changes |

### Phase 2: Retire ECharts

| | |
|---|---|
| **Objective** | Remove the largest library with the smallest change |
| **Scope** | `RankedBarChart`, `AcquisitionGauge`, `LeadStatusFunnel`, `LeadServiceTreemap` |
| **Modules** | Dashboard, Leads, Projects |
| **Expected files** | 10 |
| **Dependencies** | Phase 1 |
| **Risks** | Half donuts become full donuts, a visible change to approve. Click-through and the amount/count switch must keep working |
| **Outcome** | 373 kB compressed removed. The tooltip HTML risk is gone |

### Phase 3: Retire ApexCharts

| | |
|---|---|
| **Objective** | Reach one chart engine |
| **Scope** | **3a:** Leads, Projects, Companies, Contacts, Tasks and the dashboard pies. **3b:** Attendance, Loans and Salary, including splitting `Graphs.tsx` and adding `ProgressRing`. Remove the Metronic demo route |
| **Modules** | Dashboard, Leads, Projects, Companies, Contacts, Tasks, Attendance & Leave, Loans, Salary |
| **Expected files** | 27, plus 18 demo widgets |
| **Dependencies** | Phase 1. Phase 2 is not required |
| **Risks** | The largest phase. Attendance charts use admin-set colours and appear on four routes. Moving the configuration buttons out of `LeadsCustomGraph` touches lead settings |
| **Outcome** | ApexCharts removed. Leads look the same in every period. `Graphs.tsx` falls under the 600-line limit |

### Phase 4: Move direct Recharts charts to the kit

| | |
|---|---|
| **Objective** | Same look, tooltip and colours everywhere |
| **Scope** | Merge the three lead target charts into one card. Move `IncrementGrowthChart` and `MonthlySalaryPieChart` to the kit |
| **Modules** | Leads, Increment, Salary |
| **Expected files** | 9 |
| **Dependencies** | Phase 1 |
| **Risks** | Target editing and fullscreen are used daily, so test both |
| **Outcome** | Every chart follows the theme, including dark mode |

### Phase 5: Tiles, bars and timelines

| | |
|---|---|
| **Objective** | Reduce what is left of groups 3 to 8 |
| **Scope** | Replace each one only when its screen is being rebuilt anyway |
| **Modules** | 19, gradually |
| **Expected files** | Up to 105 over time |
| **Dependencies** | Phase 1 documentation |
| **Risks** | Row density: the kit StatCard is larger than the MUI `StatTile` (already noted in FUTURE_ENHANCEMENTS.md) |
| **Outcome** | Fewer one-off components, with no separate project for it |

---

## 10. Final Recommendation

> **Superseded on 2026-12-22** where it says to retain or standardize on Recharts. In 10.6, question 4 is answered: full donuts, no half donut. The other questions are still open. See [Decision and plan](#decision-and-plan-tanstack-charts).

### 10.1 Retain

Recharts, the kit Chart, StatCard, Progress, BreakdownBar, Timeline and CountUp. Leaflet for maps. `ReimbursementCharts` as the reference for how a chart should look and behave.

### 10.2 Standardize

One chart card, one donut, one ranked bar list, one tooltip, the chart colour tokens, and `formatCurrencyCompact` for short amounts.

### 10.3 Replace

ECharts first, then ApexCharts, then the five charts that use Recharts directly. chart.js can go immediately.

### 10.4 Avoid

- A general chart wrapper with a "type" option.
- A second UI or chart library.
- Replacing all 68 duplicates in one project.
- Changing maps, calendars or screens that already use the kit.

### 10.5 Long-term architecture

Recharts → kit Chart → three or four shared patterns → screens. A new chart should need only its data, a colour and a title.

### 10.6 Decisions needed

| # | Question | Recommendation |
|---|---|---|
| 1 | Delete or restore the three disabled attendance charts and the three commented-out KPI views? | Delete. The code stays in git history |
| 2 | Migrate by library, or as each screen is rebuilt (the current plan in FUTURE_ENHANCEMENTS.md)? | By library, because each phase then removes a whole package |
| 3 | Remove the Metronic demo page? | Yes. ApexCharts cannot be removed while it exists |
| 4 | Accept full donuts in place of half donuts on the Leads overview? | Yes. Review it in Storybook first |

**Recommended next step:** approve phase 0, which fixes real faults and does not depend on the design decisions apart from question 1.

### 10.7 Not verified

- Nothing was checked in a running app, so the look of each chart, dark mode and screen-reader output are assessed from code only.
- Backend cleaning of names shown in tooltips was not checked.
- Download sizes come from the 2026-12-11 build. Newer commits may differ slightly.
- Not every parent page's data calls were traced. Those rows say "Page data" or "Computed".
