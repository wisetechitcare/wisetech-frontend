# How to Use Common Components

Use these components. Do not build your own.

More examples: Storybook → **Components / Buttons**, **Components / Toggle Group**, **Navigation / Tabs**, **Components / Cards**, **Components / Charts**, **Components / Progress**, **Patterns / Breakdown Bar**, **Components / Accordion**, **Components / Badge**, **Components / Item**, **Components / Calendar**, **Feedback & Overlays / Popover**, **Feedback & Overlays / Modal**, **Patterns / Brand Header**, **Forms / Select / Icon Picker**, **Forms / Pickers / Color Picker** and **Forms / Date & Time**.

---

## Button

### Button and IconButton — every action

Files: `src/components/common/button/Button.tsx`, `src/components/common/button/IconButton.tsx`

```tsx
import { Download, Pencil } from "lucide-react"

import Button from "@/components/common/button/Button"
import IconButton from "@/components/common/button/IconButton"

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants"

<Button onClick={save} loading={isSaving}>Save</Button>
<Button variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} startIcon={<Download />}>Export</Button>

// Icon only: `label` is its accessible name, `tooltip` also shows it on hover
<IconButton icon={<Pencil />} label="Edit" tooltip />
```

- Never write a native `<button>` for an action, and do not import the old `src/ds/ui/button.tsx`.
- A day in a month calendar is `CalendarDayButton`: see **Month Calendar** below.
- All variants, sizes and the allowed exceptions: `docs/BUTTONS.md`.

---

## Toggle Group

### ToggleGroup — pick one view or period from a short set

File: `src/ds/ui/toggle-group.tsx`

It is shadcn's Base UI Toggle Group in the Maia style. `value` is always an array, also when only one can be picked.

```tsx
import { LayoutGrid, List } from "lucide-react"

import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group"
import { Tooltip } from "@/ds/ui/tooltip"

enum View {
  CARDS = "cards",
  LIST = "list",
}

const [view, setView] = useState<View>(View.CARDS)

// One always chosen: pressing the chosen item again gives [], so ignore an empty value
<ToggleGroup
  aria-label="View"
  variant="outline"
  spacing={0}
  value={[view]}
  onValueChange={([next]) => next && setView(next as View)}
>
  <ToggleGroupItem value={View.CARDS}><LayoutGrid aria-hidden /> Cards</ToggleGroupItem>
  <ToggleGroupItem value={View.LIST}><List aria-hidden /> List</ToggleGroupItem>
</ToggleGroup>

// Icon only: every item needs an aria-label, and a Tooltip to show it
<Tooltip content="Cards">
  <ToggleGroupItem value={View.CARDS} aria-label="Cards"><LayoutGrid aria-hidden /></ToggleGroupItem>
</Tooltip>

// Several can be on
<ToggleGroup aria-label="Show" multiple spacing={1} value={shown} onValueChange={setShown}>…</ToggleGroup>
```

- `variant="outline"` with `spacing={0}` joins the items into one control. Without `spacing` they are separate pills.
- `size`: `sm` (32px) in cards and settings, the default (36px) elsewhere, `lg` (40px) beside a search field or a Select.
- Always give the group an `aria-label`.
- A status filter with counts is `SegmentedFilter` (`src/ds/patterns/segmented-filter.tsx`). Switching page content is Tabs.
- Only for a genuine segmented control. Tab bars (also `PeriodTabs`), filter chips and separate buttons keep their own component, even when they sit in a row.

---

## Tabs

### Tabs — switch between related views

File: `src/ds/ui/tabs.tsx` · Storybook: **Navigation / Tabs**

It is shadcn's Base UI Tabs in the Maia style, with two variants: `blue` (white tabs for a module's bar) and `pill` (a compact switch and the tabs of a detail page, the default).

```tsx
import { CalendarCheck, LayoutGrid } from "lucide-react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ds/ui/tabs"

// Pass the tabs as a list. `icon`, `count` (hidden at 0) and `disabled` are optional
<Tabs
  variant="pill"
  aria-label="Attendance"
  tabs={[
    { id: "overview", label: "Overview", icon: LayoutGrid },
    { id: "mine", label: "My Attendance", icon: CalendarCheck, count: 2 },
    { id: "rules", label: "Rules", disabled: true },
  ]}
  activeTabId={activeTab}
  onTabChange={setActiveTab}
>
  <TabsContent value="overview">…</TabsContent>
  <TabsContent value="mine">…</TabsContent>
</Tabs>

// Icon only, or other content in a tab: compose the parts
<Tabs value={view} onValueChange={(next) => setView(next as View)}>
  <TabsList variant="pill" aria-label="View">
    <TabsTrigger value="grid" aria-label="Grid"><LayoutGrid aria-hidden /></TabsTrigger>
  </TabsList>
</Tabs>
```

- `variant` and `aria-label` go on `Tabs` when you pass `tabs`, and on `TabsList` when you compose the parts.
- Always give the tabs an `aria-label`. The arrow keys move between tabs; Enter or Space selects.
- Both scroll sideways when the tabs do not fit.
- A period switch (Daily, Weekly, Monthly, Yearly, Custom) is `PeriodTabs` (`src/app/modules/common/components/PeriodTabs.tsx`), which draws the `pill` variant. Do not write the period tabs by hand. It shows Daily to Yearly by default, `showCustom` adds Custom, and `options` takes `PeriodMode` members for a shorter list, or `{ label, value }` for a choice that is not a period (Number, Amount). Do not add an "All Time" tab: `<PeriodTabs value={period} onChange={setPeriod} showCustom ariaLabel="Attendance period" />`.
- The tab bar of a detail page (lead, project, company, contact, employee) is `UnderlineTabs` (from `@app/modules/common/components/ui`), not `pill` by hand. It draws the `pill` tabs, stays at the top while you scroll, fades at the ends when the tabs do not fit, and has room for a button on the right.
- A module's page bar (sticky, a button on the right) is `ModuleTabBar` (`src/app/modules/common/components/ModuleTabBar.tsx`), not `blue` by hand. `blue` has no background: `ModuleTabBar` paints the gradient.
- Never put a `title` on a tab: it opens the browser's own tooltip. A tab that shows only an icon gets an `aria-label` and the shared `Tooltip`.
- `ToggleList` and `line` stay only for the screens that already use them.

---

## Tabs

### Tabs — switch between related views

File: `src/ds/ui/tabs.tsx` · Storybook: **Navigation / Tabs**

It is shadcn's Base UI Tabs in the Maia style, with two variants: `blue` (white tabs for a module's bar) and `pill` (a compact switch and the tabs of a detail page, the default).

```tsx
import { CalendarCheck, LayoutGrid } from "lucide-react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ds/ui/tabs"

// Pass the tabs as a list. `icon`, `count` (hidden at 0) and `disabled` are optional
<Tabs
  variant="pill"
  aria-label="Attendance"
  tabs={[
    { id: "overview", label: "Overview", icon: LayoutGrid },
    { id: "mine", label: "My Attendance", icon: CalendarCheck, count: 2 },
    { id: "rules", label: "Rules", disabled: true },
  ]}
  activeTabId={activeTab}
  onTabChange={setActiveTab}
>
  <TabsContent value="overview">…</TabsContent>
  <TabsContent value="mine">…</TabsContent>
</Tabs>

// Icon only, or other content in a tab: compose the parts
<Tabs value={view} onValueChange={(next) => setView(next as View)}>
  <TabsList variant="pill" aria-label="View">
    <TabsTrigger value="grid" aria-label="Grid"><LayoutGrid aria-hidden /></TabsTrigger>
  </TabsList>
</Tabs>
```

- `variant` and `aria-label` go on `Tabs` when you pass `tabs`, and on `TabsList` when you compose the parts.
- Always give the tabs an `aria-label`. The arrow keys move between tabs; Enter or Space selects.
- Both scroll sideways when the tabs do not fit.
- A period switch (Daily, Weekly, Monthly, Yearly, Custom) is `PeriodTabs` (`src/app/modules/common/components/PeriodTabs.tsx`), which draws the `pill` variant. Do not write the period tabs by hand. It shows Daily to Yearly by default, `showCustom` adds Custom, and `options` takes `PeriodMode` members for a shorter list, or `{ label, value }` for a choice that is not a period (Number, Amount). Do not add an "All Time" tab: `<PeriodTabs value={period} onChange={setPeriod} showCustom ariaLabel="Attendance period" />`.
- The tab bar of a detail page (lead, project, company, contact, employee) is `UnderlineTabs` (from `@app/modules/common/components/ui`), not `pill` by hand. It draws the `pill` tabs, stays at the top while you scroll, fades at the ends when the tabs do not fit, and has room for a button on the right.
- A module's page bar (sticky, a button on the right) is `ModuleTabBar` (`src/app/modules/common/components/ModuleTabBar.tsx`), not `blue` by hand. `blue` has no background: `ModuleTabBar` paints the gradient.
- Never put a `title` on a tab: it opens the browser's own tooltip. A tab that shows only an icon gets an `aria-label` and the shared `Tooltip`.
- `ToggleList` and `line` stay only for the screens that already use them.

---

## Cards

`Card`, `StatCard`, `EntityCard`, `ItemCard` and `SettingsSection` take `hoverable` to switch the hover effect on or off as the screen needs it. `false` keeps the card's look and only drops the hover reaction.

A card's `href` renders a plain `<a>`, so the browser loads that page in full. Use it for files and external pages. For a route inside the app, open it with `navigate` from React Router (`onClick` on `ItemCard`, `onOpen` on `EntityCard`).

### EntityCard — show a record or info

File: `src/ds/patterns/entity-card.tsx`

```tsx
import { EntityCard } from "@/ds/patterns/entity-card"

// Static — nothing clickable
<EntityCard
  title="Pune office"
  subtitle="FC Road, Pune"
  icon={<Building2 />}
  status={<Badge variant="success" dot>Active</Badge>}
  description="Main branch office"
/>

// With buttons — only the buttons click
<EntityCard
  title="Leave balance"
  footer="Updated 2 days ago"
  actions={<Button size="sm" onClick={applyLeave}>Apply leave</Button>}
/>

// Whole card opens a route in the app
<EntityCard title="Leave policy" onOpen={() => navigate("/settings/leave")} />

// Whole card opens something (like a dialog)
<EntityCard title="Pune office" onOpen={openDialog} />

// Disabled — can see it, cannot click it
<EntityCard title="Approvals" onOpen={() => navigate("/approvals")} disabled />

// Hover — on for a clickable card, off for a static one. Override either way
<EntityCard title="Pune office" subtitle="FC Road, Pune" hoverable />
<EntityCard title="Leave policy" onOpen={() => navigate("/settings/leave")} hoverable={false} />
```

### StatCard — show a number / KPI

File: `src/ds/patterns/stat-card.tsx`

```tsx
import { StatCard } from "@/ds/patterns/stat-card"

<StatCard label="Employees" value="248" icon={<Users />} />

<StatCard
  label="Present today"
  value="212"
  icon={<Clock />}
  trend={{ direction: "up", value: "4%", good: true }}
  hint="vs yesterday"
/>

// Big card with a small chart
<StatCard size="comfortable" label="Paid" value="3.2L" sparkline={[42, 38, 45, 36, 33]} />

// No hover — a number to read, not to click (hover is on by default)
<StatCard label="Employees" value="248" icon={<Users />} hoverable={false} />
```

### SettingsSection — group of settings

File: `src/ds/patterns/settings-section.tsx`

```tsx
import { SettingsRow, SettingsSection } from "@/ds/patterns/settings-section";

<SettingsSection
  title="Attendance"
  description="Check-in rules"
  icon={<Clock />}
  status="active"
>
  <SettingsRow
    label="Allow remote check-in"
    htmlFor="remote"
    control={
      <Switch id="remote" checked={remote} onCheckedChange={setRemote} />
    }
  />
</SettingsSection>;

// No hover — a form to fill, not a tile to hover (hover is on by default)
<SettingsSection title="Payroll" icon={<Wallet />} hoverable={false}>
  …
</SettingsSection>;
```

---

## Charts

Storybook: **Components / Charts**. A chart is a `ChartCard` with one of the components below in it. Never import `@tanstack/charts`, Recharts, ECharts or ApexCharts in a feature, and never hand-draw bars or rings. Live screens keep their old charts until each one moves: see `docs/DATA_VISUALIZATION_AUDIT.md`.

The screen fetches, filters, sorts and totals the data. The chart only draws it, with the tooltip, legend, colours, keyboard and dark mode. The hover bubble of `DonutChart` and `CartesianChart` is the shared `Tooltip` in the popover's white.

### ChartCard — the frame, and the loading, empty and error states

File: `src/ds/patterns/chart-card.tsx`

```tsx
import { ChartCard, ChartCardStatus } from "@/ds/patterns/chart-card"

<ChartCard title="Leads by Status" description="This financial year" action={periodFilter} footer="12% more than last year">
  <DonutChart aria-label="Leads by status" items={items} />
</ChartCard>

<ChartCard title="Leads by Status" status={ChartCardStatus.LOADING} />
<ChartCard title="Leads by Status" status={ChartCardStatus.EMPTY} message="Create a lead to see the breakdown." />
<ChartCard title="Leads by Status" status={ChartCardStatus.ERROR} message="The server didn't respond." onRetry={refetch} />
```

### DonutChart — parts of a whole

File: `src/ds/patterns/donut-chart.tsx`

```tsx
import { DonutChart, DonutChartVariant } from "@/ds/patterns/donut-chart"

import { formatCurrencyCompact } from "@/utils/currency"

<DonutChart
  aria-label="Tasks by status" // the card's title
  items={[
    { label: "Done", value: 18, tone: "success" }, // a status, a hue or an admin's hex
    { label: "Pending", value: 9 }, // no tone: the next chart colour
  ]}
  centerValue="27"
  centerLabel="Tasks"
  onSelect={(item) => openTasks(item.label)}
/>

<DonutChart aria-label="Salary breakdown" variant={DonutChartVariant.PIE} items={components} formatValue={formatCurrencyCompact} />
```

- `items` are the same as `BreakdownBar`'s. A part of 0 is left out. An item's `display` replaces its formatted value.
- The legend names every part with its value and share, beside the chart when there is room.
- There are five chart colours. With more than five parts and no tones, colours repeat: give the parts tones, or group the smallest into "Other" in the screen.

### CartesianChart — columns, lines and areas

File: `src/ds/patterns/cartesian-chart.tsx`

```tsx
import { CartesianChart, SeriesCurve, SeriesMark } from "@/ds/patterns/cartesian-chart"

// One row per month: { month: "Apr", inquiries: 64, received: 41, target: 45 }
<CartesianChart
  aria-label="Inquiries and received leads"
  data={months}
  x="month"
  series={[
    { field: "inquiries", label: "Inquiries", mark: SeriesMark.BAR },
    { field: "received", label: "Received", mark: SeriesMark.BAR }, // bar series stand side by side
    { field: "target", label: "Target", mark: SeriesMark.LINE, dashed: true },
  ]}
  onSelect={(row) => openMonth(row.month)}
/>

// A smooth or stepped area
series={[{ field: "cumulative", label: "Total Received", mark: SeriesMark.AREA, curve: SeriesCurve.STEP }]}

// Stacked: series with the same `stack` name pile up, the first at the bottom. `tone` is the admin's status colour.
// Statuses come from the server, so give their fields a prefix: TypeScript can then tell them from `month`
interface StatusMonth {
  month: string
  [status: `status:${string}`]: number
}

<CartesianChart<StatusMonth>
  aria-label="Monthly leads trend"
  data={months} // { month: "Apr", "status:12": 8, "status:15": 5 }
  x="month"
  series={statuses.map((status) => ({ field: `status:${status.id}`, label: status.name, tone: status.color, mark: SeriesMark.AREA, stack: "status" }))}
  onSelect={(row, selection) => openLeads(row.month, selection?.series.field)}
/>
```

- A `field` holds numbers. `null` leaves a gap: for a forecast, end the actual series at the current month and start the forecast there.
- The value axis starts at zero. `formatValue` formats the axis and the tooltip.
- `stack` works on bars and areas. Bars with another `stack` name, or none, stand beside the stack. Lines never stack, so a target or an average keeps its own value.
- `tone` takes a status, a hue or an admin's hex, like `DonutChart`'s. It colours the mark, the legend and the tooltip. Without it: the next chart colour.
- `onSelect(row, selection)`: a click gives `selection.series` and `selection.value`. A click that misses gives the nearest series, lines included, so for a target or an average open the whole month. The arrow keys move by category, so Enter leaves `selection` out when there are several series: open the whole month then.
- Not supported: a second value axis, zoom, amounts written on the marks.

### RankedBarList — amounts side by side

File: `src/ds/patterns/ranked-bar-list.tsx`

```tsx
import { RankedBarList } from "@/ds/patterns/ranked-bar-list"

// Largest first (the screen sorts). `total` adds each row's share; `onSelect` makes each row a button
<RankedBarList items={referrals} total={totalLeads} onSelect={(item) => openLeads(item.label)} />

// Against a fixed whole, in the admin's colours: "4 of 22 days"
<RankedBarList items={[{ label: "Late Check-In", value: 4, tone: colors.lateCheckin }]} max={workingDays} />

// An amount in your own words
<RankedBarList items={[{ label: "Ananya Rao", value: 200, display: "3h 20m" }]} total={totalMinutes} />
```

- `items` are the same as `DonutChart`'s and `BreakdownBar`'s. No tone: the brand colour.
- A full bar is the largest value, or `max`. A row of 0 cannot be clicked: there is nothing behind it.

### ProgressRing — one value out of a whole

File: `src/ds/patterns/progress-ring.tsx`

```tsx
import { ProgressRing, ProgressRingArc } from "@/ds/patterns/progress-ring"

<ProgressRing aria-label="Working time" value={62} label="of workday" /> // "62%" in the middle
<ProgressRing aria-label="Company rating" value={7.4} max={10} tone="amber" formatValue={(value) => value.toFixed(1)} label="out of 10" />
<ProgressRing aria-label="Pipeline health" value={72} arc={ProgressRingArc.THREE_QUARTER} tone={band.tone} formatValue={String} label={band.label} />
<ProgressRing aria-label="Attendance" value={85} arc={ProgressRingArc.HALF} tone="success" label="Present" />
```

- `aria-label` names it; screen readers hear the value, then `label`.
- The screen picks the tone and the caption, e.g. from a score band. Width through `className` (default `w-36`); the height follows the arc.

### BreakdownBar — parts of a whole in one bar

File: `src/ds/patterns/breakdown-bar.tsx` · Storybook: **Patterns / Breakdown Bar**

```tsx
import { BreakdownBar } from "@/ds/patterns/breakdown-bar"

<BreakdownBar segments={statuses} legend="inline" /> // gift handover
<BreakdownBar segments={[{ label: "Critical", value: 3, tone: "danger", display: "3 · 10%" }]} /> // a share goes in `display`
<BreakdownBar total={12} segments={salaryRuns} /> // months still to come stay empty
```

### Progress — how far one thing has got

File: `src/ds/ui/progress.tsx` · Storybook: **Components / Progress**

```tsx
import { Progress, ProgressLabel, ProgressValue } from "@/ds/ui/progress"

import { toneStyle } from "@/ds/lib/tone"

<Progress value={68}>
  <ProgressLabel>Overall Completion</ProgressLabel>
  <ProgressValue /> {/* counts up to 68% */}
</Progress>

// Your own words, for the eye and for screen readers
<Progress value={72} getAriaValueText={() => "6h 30m of 9h"}>
  <ProgressLabel>Total Working Time</ProgressLabel>
  <ProgressValue>{() => "6h 30m of 9h"}</ProgressValue>
</Progress>

// An admin's colour
<Progress value={33} style={toneStyle(leaveType.color)} indicatorClassName="bg-tone-strong">…</Progress>
```

Without a `ProgressLabel`, give it an `aria-label`.

---

## Accordion

### Accordion — sections that open in place (FAQs, policies)

File: `src/ds/ui/accordion.tsx`

```tsx
import { Accordion, AccordionContent, AccordionHeader, AccordionItem, AccordionTrigger } from "@/ds/ui/accordion"

// One open at a time
<Accordion>
  <AccordionItem value="carry">
    <AccordionTrigger>How much leave carries forward?</AccordionTrigger>
    <AccordionContent>Up to the carry-forward limit.</AccordionContent>
  </AccordionItem>
</Accordion>

// Several open together, one open on load
<Accordion multiple defaultValue={["carry"]}>…</Accordion>

// A section that cannot open
<AccordionItem value="half" disabled>…</AccordionItem>
```

### With buttons — next to the trigger, never inside it

```tsx
import IconButton from "@/components/common/button/IconButton";
import {
  ButtonSize,
  ButtonVariant,
} from "@/components/common/button/button-variants";

<AccordionItem value="carry">
  <AccordionHeader>
    <AccordionTrigger>How much leave carries forward?</AccordionTrigger>
    <IconButton
      variant={ButtonVariant.TINTED}
      size={ButtonSize.SM}
      icon={<Pencil />}
      label="Edit question"
    />
  </AccordionHeader>
  <AccordionContent>Up to the carry-forward limit.</AccordionContent>
</AccordionItem>;
```

Only one block to show or hide (like "Advanced options")? Use `Collapsible` from `src/ds/ui/collapsible.tsx` (Storybook → **Components / Collapsible**).

---

## Badge

### Badge — status, category or count label

File: `src/ds/ui/badge.tsx`

Status, category and custom variants are a solid fill in the variant's colour with white text, in light and dark mode. Only `tinted` is light. Always put a word in it: never colour alone.

```tsx
import type { CSSProperties } from "react"
import { TriangleAlert } from "lucide-react"

import { Badge } from "@/ds/ui/badge"
import { Tooltip } from "@/ds/ui/tooltip"

// Status: one meaning per colour — success, warning, danger, info, brand, neutral (dot is optional)
<Badge variant="success" dot>Present</Badge>
<Badge variant="warning" dot>Pending</Badge>
<Badge variant="danger" dot>Rejected</Badge>
<Badge variant="neutral">Draft</Badge>

// Category: identity, never a status — blue, green, amber, rose, purple, indigo, cyan, slate
<Badge variant="blue">Annual leave</Badge>

// A colour an admin picked (e.g. a leave type's hex)
<Badge variant="custom" style={{ "--tone": leaveType.color } as CSSProperties}>{leaveType.name}</Badge>

// The look of a picked date range: use it for that range's legend entry
<Badge variant="tinted" dot>Charged</Badge>

// With an icon
<Badge variant="danger"><TriangleAlert aria-hidden /> Over limit</Badge>

// With hover text: the Badge becomes the tooltip trigger, so it must be focusable
<Tooltip content="Over the monthly limit">
  <Badge variant="warning" tabIndex={0}>Over limit</Badge>
</Tooltip>
```

Pick a variant for the colour. Do not change the Badge's background or text colour with `className`: white text on your own background can become unreadable.

---

## Item

### ItemCard — the common rows, ready-made

File: `src/ds/patterns/item-card.tsx`

```tsx
import { CalendarDays, ChevronRight } from "lucide-react"

import Button from "@/components/common/button/Button"
import { ItemCard } from "@/ds/patterns/item-card"
import { Avatar, AvatarFallback } from "@/ds/ui/avatar"
import { ItemGroup } from "@/ds/ui/item"

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants"

// Avatar + actions
<ItemCard
  avatar={<Avatar aria-hidden><AvatarFallback name="Tara Menon" /></Avatar>}
  title="Tara Menon · Annual leave"
  description="3–5 November · 3 days"
  actions={
    <>
      <Button size={ButtonSize.SM} variant={ButtonVariant.OUTLINE} onClick={decline}>Decline</Button>
      <Button size={ButtonSize.SM} onClick={approve}>Approve</Button>
    </>
  }
/>

// Icon + date on the right
<ItemCard icon={<CalendarDays />} title="Diwali — office closed" description="Company holiday" trailing={<time dateTime="2026-11-01">1 Nov</time>} />

// Whole row opens something (onClick), or links to a file or external page (href) — actions, if any, stay separate buttons
<ItemCard title="Leave policy" description="Types and accrual" onClick={() => navigate("/settings/leave")} trailing={<ChevronRight className="size-4" />} />
<ItemCard title="Offer letter" description="PDF · signed 12 Oct" href={offerLetterUrl} />

// Hover tint — on for a clickable row, off for a static one. Override either way
<ItemCard title="Diwali — office closed" description="Company holiday" hoverable />
<ItemCard title="Leave policy" onClick={() => navigate("/settings/leave")} hoverable={false} />

// In a list, wrap each card
<ItemGroup>
  <div role="listitem"><ItemCard title="Leave policy" onClick={() => navigate("/settings/leave")} /></div>
</ItemGroup>
```

Need a layout ItemCard does not cover? Build it from the `Item` parts below.

### Item — one row in a short list (approvals, people, documents, settings links)

File: `src/ds/ui/item.tsx`

Data with columns, sorting or paging goes in a table, not `Item`.

```tsx
import { CalendarDays, ChevronRight, FileText } from "lucide-react"
import { Link } from "react-router-dom"

import Button from "@/components/common/button/Button"
import { Avatar, AvatarFallback } from "@/ds/ui/avatar"
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/ds/ui/item"

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants"

// A list of rows — ItemGroup is the list, each static row is a listitem
<ItemGroup>
  <Item role="listitem" variant="outline">
    <ItemMedia>
      <Avatar aria-hidden>
        <AvatarFallback name="Tara Menon" />
      </Avatar>
    </ItemMedia>
    <ItemContent>
      <ItemTitle>Tara Menon · Annual leave</ItemTitle>
      <ItemDescription>3–5 November · 3 days</ItemDescription>
    </ItemContent>
    <ItemActions>
      <Button size={ButtonSize.SM} variant={ButtonVariant.OUTLINE} onClick={decline}>Decline</Button>
      <Button size={ButtonSize.SM} onClick={approve}>Approve</Button>
    </ItemActions>
  </Item>
</ItemGroup>

// A date or count on the right — a second ItemContent, not ItemActions
<Item role="listitem" size="sm">
  <ItemMedia variant="icon"><CalendarDays /></ItemMedia>
  <ItemContent>
    <ItemTitle>Diwali — office closed</ItemTitle>
  </ItemContent>
  <ItemContent>
    <time dateTime="2026-11-01" className="text-xs text-muted-foreground">1 Nov</time>
  </ItemContent>
</Item>
```

### Whole row clicks — a button or a link

```tsx
// Opens something in place (a preview, a sheet). In a list, the wrapper is the listitem, so the row stays a button
<ItemGroup>
  <div role="listitem">
    <Item
      variant="outline"
      render={<button type="button" />}
      onClick={() => openDocument(doc)}
      className="text-left hover:bg-muted"
    >
      <ItemMedia variant="icon"><FileText /></ItemMedia>
      <ItemContent>
        <ItemTitle>Offer letter</ItemTitle>
        <ItemDescription>PDF · signed 12 Oct</ItemDescription>
      </ItemContent>
      <ItemActions><ChevronRight className="size-4" /></ItemActions>
    </Item>
  </div>
</ItemGroup>

// Goes to a page — render a router Link (inside an ItemGroup, wrap it in <div role="listitem"> the same way)
<Item variant="muted" render={<Link to="/settings/leave" />}>
  <ItemContent>
    <ItemTitle>Leave policy</ItemTitle>
    <ItemDescription>Types, accrual, carry-forward</ItemDescription>
  </ItemContent>
  <ItemActions><ChevronRight className="size-4" /></ItemActions>
</Item>
```

- Long title on one line: `<ItemTitle className="truncate">`. Do not add `min-w-0` to `ItemContent`: it stops the actions wrapping under the text on phones.
- No buttons inside a row that is itself a button or a link — use a static row with `ItemActions` instead.
- Card, tile, drop zone or expand / collapse header? Not `Item`: see `docs/BUTTONS.md` ("Not a button?") and **Accordion** above.

---

## Popover

### Popover — a small panel that opens from a control

File: `src/ds/ui/popover.tsx` · Storybook: **Feedback & Overlays / Popover**

Use it for a quick edit, a filter, a picker or a short list. **Always use this Popover.** It is shadcn's Base UI Popover in the Maia style. Do not import `@base-ui/react`, `@animate-ui/react`, `radix-ui` or MUI's `Popover` in a feature.

```tsx
import {
  Popover,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
} from "@/ds/ui/popover";

<Popover
  content={
    <PopoverHeader>
      <PopoverTitle>Reminder</PopoverTitle>
      <PopoverDescription>We'll nudge the approver.</PopoverDescription>
    </PopoverHeader>
  }
>
  <Button variant={ButtonVariant.OUTLINE}>Set reminder</Button>
</Popover>;
```

| Prop                                      | Type                                     | Default    | What it does                                                |
| ----------------------------------------- | ---------------------------------------- | ---------- | ----------------------------------------------------------- |
| `children`                                | `ReactElement`                           | –          | The trigger: one element that takes a ref and button props  |
| `content`                                 | `ReactNode`                              | required   | Anything to show inside                                     |
| `open`                                    | `boolean`                                | –          | Open or closed, when you control it                         |
| `defaultOpen`                             | `boolean`                                | `false`    | Starts open, when you don't control it                      |
| `onOpenChange`                            | `(open: boolean) => void`                | –          | Runs when it opens or closes                                |
| `side`                                    | `"top" \| "right" \| "bottom" \| "left"` | `"bottom"` | Side of the trigger                                         |
| `align`                                   | `"start" \| "center" \| "end"`           | `"center"` | Lines up with the trigger                                   |
| `sideOffset` / `alignOffset`              | `number`                                 | `4` / `0`  | Gap and shift in px                                         |
| `collisionAvoidance` / `collisionPadding` | Base UI types                            | flip / `5` | How it stays on screen                                      |
| `className`                               | `string`                                 | –          | Width, padding or height of the panel                       |
| `anchor`                                  | `HTMLElement \| null`                    | –          | Use in place of `children` when a library draws the trigger |

Other Base UI `Popover.Popup` props (`aria-label`, `initialFocus`…) go on the panel too.

**Custom trigger:** any button, not only text.

```tsx
<Popover aria-label="Notifications" content={<NotificationList />}>
  <IconButton icon={<Bell />} label="Notifications" />
</Popover>
```

**Custom content:** any JSX. Give long content a height limit.

```tsx
<Popover
  align="start"
  className="max-h-(--available-height) w-80 overflow-y-auto"
  content={
    <>
      <PopoverTitle>Tasks</PopoverTitle>
      <TaskList />
    </>
  }
>
  <Button>View tasks</Button>
</Popover>
```

**Uncontrolled:** pass nothing, as in the first example; the Popover keeps its own state. **Controlled:** keep `open` yourself when something inside must close it.

```tsx
const [open, setOpen] = useState<boolean>(false)

<Popover
  open={open}
  onOpenChange={setOpen}
  aria-label="Filters"
  content={<FilterForm onApply={() => setOpen(false)} />}
>
  <Button>Filters</Button>
</Popover>
```

**Trigger drawn by a library** (a calendar's "+3 more" link): pass that element as `anchor` and control `open`.

**Theme:** the colours come from the tokens in `src/ds/styles/tokens.css` (`--popover`, `--popover-foreground`), so Light and Dark work by themselves. Use `className` for size and padding only.

**Do**

- Give it a name: a `PopoverTitle` inside, or `aria-label` on `Popover`.
- Keep feature content in the feature, and pass it through `content`.

**Don't**

- Don't set colours, shadow, radius or z-index on it.
- Don't put a long form in it: use `FormDialog`.
- Don't use it for a hint on hover (use `Tooltip`), a preview on hover (use `HoverCard`) or a list of actions (use `DropdownMenu`).

---

## Modal

### Modal — any content in a dialog

File: `src/ds/patterns/modal.tsx` · Storybook: **Feedback & Overlays / Modal / Modal**

```tsx
import { Laptop } from "lucide-react";

import Button from "@/components/common/button/Button";
import { Modal, ModalSize } from "@/ds/patterns/modal";

<Modal
  open={open}
  onClose={() => setOpen(false)}
  title="Assets to return"
  description="Everything this employee has to hand back."
  icon={<Laptop />}
  size={ModalSize.LG}
  footer={<Button onClick={markReturned}>Mark returned</Button>}
>
  <AssetsTable />
</Modal>;
```

- `description`, `icon`, `size` and `footer` are optional. The content scrolls; the header and footer stay in view.
- Pass the footer buttons side by side, the main one last. In `SM` and `MD`, and on a phone, they share the width equally; from `LG` up they sit on the right.
- `size` goes from `SM` to `XXL`. `subheader` stays in view under the header: for example a search bar.
- `closeDisabled` blocks every way of closing, for example while saving. `modal={false}` keeps it open on a click outside.
- For a create or edit form use `FormDialog`: it asks before unsaved changes are lost. For a yes / no question use the app `ConfirmDialog`.

### FormDialog — create or edit a record

File: `src/ds/patterns/form-dialog.tsx` · Storybook: **Feedback & Overlays / Modal / Form Dialog**

```tsx
import { Building2 } from "lucide-react";

import { FormDialog } from "@/ds/patterns/form-dialog";

<FormDialog
  open={open}
  onOpenChange={setOpen}
  title="Add branch"
  description="Holidays and the check-in radius are set per branch."
  icon={<Building2 />}
  formId="branch-form"
  submitLabel="Add branch"
  submitting={isSubmitting}
  hasUnsavedChanges={isDirty}
>
  <form id="branch-form" onSubmit={handleSubmit(save)}>
    …
  </form>
</FormDialog>;
```

- It is the shared `Modal` with Cancel and Save, so the header, sizes and button layout are the same.
- Always pass `hasUnsavedChanges`: Cancel, ✕, Escape and a click outside then ask "Discard unsaved changes?" first.
- `submitting` shows the spinner on Save and blocks every way of closing.
- `size` is `sm`, `default`, `lg`, `xl` or `2xl`: the same widths as `ModalSize` `SM` to `XXL`.
- Without `formId` it is read-only: no footer, and the ✕ closes it.
- A form with steps or many parts belongs in a wizard: `FullscreenWizard` (`@/ds/patterns/fullscreen-wizard`).
- `footer` replaces Cancel and Save. It gets `requestClose`, which also asks before unsaved changes are lost.

### BrandHeader — the header of modals, dialogs and wizards

File: `src/ds/patterns/brand-header.tsx` · Storybook: **Patterns / Brand Header**

`Modal` and `FormDialog` already draw it. Use it yourself only in a layout that has no header yet:

```tsx
<BrandHeader
  title="New employee"
  titleAs={DialogTitle}
  subtitle="Step 2 of 6"
  subtitleAs={DialogDescription}
  icon={<UserRound />}
  size="workspace"
  rule="divider"
  onClose={close}
/>
```

- Don't build a navy header or its close button by hand.
- Outside a dialog leave out `titleAs` and `subtitleAs`.

---

## Tooltip

### Tooltip — a short hint on hover or keyboard focus

File: `src/ds/ui/tooltip.tsx` · Storybook: **Components / Tooltip**

It is shadcn's Base UI Tooltip in the Maia style. Do not import `@base-ui/react`, `@animate-ui/react`, `radix-ui` or MUI's `Tooltip` in a feature.

```tsx
import { InfoTooltip, Tooltip } from "@/ds/ui/tooltip"

<Tooltip content="Sends the request to your approver">
  <Button>Submit</Button>
</Tooltip>

// Icon button: `tooltip` already shows its label
<IconButton icon={<Settings />} label="Settings" tooltip />

// An info icon next to a label
<InfoTooltip label="Net pay" content="Salary after tax and deductions." />
```

| Prop                                    | Type                                     | Default    | What it does                                                                |
| --------------------------------------- | ---------------------------------------- | ---------- | --------------------------------------------------------------------------- |
| `children`                              | `ReactElement`                           | required   | The trigger: one element that takes a ref and button props (`Tooltip` only) |
| `content`                               | `ReactNode`                              | required   | The hint. Nothing shows when it is empty                                    |
| `label`                                 | `string`                                 | –          | What the icon explains, for screen readers (`InfoTooltip` only)             |
| `open` / `defaultOpen` / `onOpenChange` | –                                        | –          | Same as `Popover`                                                           |
| `side`                                  | `"top" \| "right" \| "bottom" \| "left"` | `"top"`    | Side of the trigger                                                         |
| `align`                                 | `"start" \| "center" \| "end"`           | `"center"` | Lines up with the trigger                                                   |
| `sideOffset` / `alignOffset`            | `number`                                 | `4` / `0`  | Gap and shift in px                                                         |
| `className`                             | `string`                                 | –          | Width of the bubble                                                         |

Existing screens compose `TooltipTrigger` and `TooltipContent` inside `Tooltip`. That still works and looks the same; use `content` in new code.

**Do**

- Give an icon-only trigger its own `aria-label`: screen readers do not read the tooltip.
- Wrap a disabled button in `<span tabIndex={0}>`, because a disabled button gets no hover or focus.

**Don't**

- Don't put links, buttons or anything the user must read in it: use `Popover`. A tooltip does not open on a touch screen.

**Exceptions**

These keep their own component:

- The day preview in the Attendance calendar (`AttendanceDayCell.tsx`) is a `HoverCard`.
- Maps, and charts not yet moved to the shared charts, draw their own hover bubble. `DonutChart` and `CartesianChart` use this Tooltip (in the popover's white).
- Menus, selects, autocompletes and date pickers open their own panel.

---

## Icons

### Fixed icon — import it from Lucide

```tsx
import { Wallet } from "lucide-react";

<Wallet className="size-4" aria-hidden />;
```

### DynamicIcon — an icon chosen by a user and saved as text

File: `src/ds/ui/dynamic-icon.tsx` · Storybook: **Foundations / Dynamic Icon**

```tsx
import { DynamicIcon } from "@/ds/ui/dynamic-icon";

<DynamicIcon name={savedIcon} className="size-5" fallback={<Circle />} />;
```

| Saved value             | Draws                                            |
| ----------------------- | ------------------------------------------------ |
| `kt:wallet` or `wallet` | A registry icon (`src/ds/lib/icons/registry.ts`) |
| `lucide:piggy-bank`     | Any Lucide icon, loaded the first time it shows  |
| `https://…`             | The picture (Iconify, uploads)                   |

- `fallback` shows for an unknown name or a picture that fails to load. Without it nothing shows.
- Never read a saved icon yourself (`startsWith("kt:")`, `<img src>`): `DynamicIcon` handles every format.

### IconPickerModal — let the user search and pick an icon

File: `src/components/common/icon-picker/IconPickerModal.tsx` · Storybook: **Forms / Select / Icon Picker**

```tsx
import IconPickerModal from "@/components/common/icon-picker/IconPickerModal"

import { savedIconCaption } from "@/lib/utils/common/saved-icon"

<IconPickerModal show={open} onHide={close} value={icon} onSelect={setIcon} />
<span>{savedIconCaption(icon)}</span> {/* "Lucide · Piggy Bank" */}
```

- `value` and `onSelect` use the saved string: store it as it comes.
- The shared picker is Lucide-only for new selections: browse popular icons or search Lucide names locally.
- When an icon is selected, the picker keeps a live preview at the top and offers the shared design-system palette plus custom HEX.
- Existing `kt:` and picture URL values remain compatible in `DynamicIcon`; this modal does not migrate or expose those sources for new picks.
- A short fixed list (FAQ sections) keeps the MUI `IconPicker` in `ui/SwatchPicker.tsx`.

---

## Color Picker

### ColorPicker — let an admin pick a colour

File: `src/ds/patterns/pickers.tsx` · Storybook: **Forms / Pickers / Color Picker**

```tsx
import { ColorPicker, HEX_SWATCHES } from "@/ds/patterns/pickers"

// Saved as hex and painted as it is: a calendar badge, an icon
<ColorPicker label="Colour" palette={HEX_SWATCHES} value={color} onChange={setColor} />

// A kit hue name ("blue"), which follows the theme and dark mode
<ColorPicker label="Status colour" value={tone} onChange={setTone} />
```

- One full-width field (dot, "Choose Color", the hex) opens the palette, a colour square with a hue slider, and a hex field, all in the app's theme.
- `value` is a palette value or an upper-case hex. Empty shows "Choose colour".
- `allowCustom={false}` keeps the pick to the palette. `disabled` while the form saves.
- `WtColorPicker` (MUI) is legacy: do not use it, or `<input type="color">`, in new code.

---

## Event Calendar

### EventCalendar — events on a Day, Week, Month or Year calendar

File: `src/ds/patterns/event-calendar.tsx`

Use it for any calendar that shows events: meetings, holidays, birthdays, deadlines. It brings the view tabs, the period navigator and the "+more" day dialog, so pass only your page's buttons as `actions`. Never render `FullCalendar` yourself. Any FullCalendar option passes through and wins over the defaults.

```tsx
import { Plus, TentTree } from "lucide-react";

import Button from "@/components/common/button/Button";
import { EventCalendar } from "@/ds/patterns/event-calendar";
import { SmartAvatar } from "@/ds/ui/smart-avatar";

import { EventCalendarView } from "@/ds/lib/event-calendar-view";

<EventCalendar
  events={events} // FullCalendar event objects; `color` is the event's Badge colour
  initialView={EventCalendarView.MONTH}
  eventClick={({ event }) => openEvent(event.id)}
  eventIcon={(event, size) => (
    <SmartAvatar name={event.extendedProps.person} size={size} decorative />
  )}
  dayIcons={(date) =>
    isWeeklyOff(date) ? [<TentTree key="weekly-off" />] : []
  }
  actions={<Button startIcon={<Plus aria-hidden />}>New</Button>}
/>;
```

- `eventIcon` is an event's leading visual. An event it returns nothing for, a holiday say, starts its Badge with a dot.
- `dayIcons` are decorative icons, not text: never put a button or link in a day cell. Use `dateClick`, `navLinkDayClick` or `select` for day actions.
- `legend` shows what your colours and icons mean, between the toolbar and the days. For a key that also filters, pass `LegendFilter` (`src/components/common/calendar/LegendFilter.tsx`, Storybook _Components / Calendar / Legend Filter_): several entries can be picked, with Clear filter. The Attendance, Meetings and workspace calendars all use it.
- `onMoreDay` opens your own view of a full day. Without it "+more" opens the built-in day dialog.
- `displayEventTime` puts each event's start time before its title in Month. Week and Day always show times.
- Week and Day show all 24 hours. Give them a fixed `height` and a `scrollTime` to scroll inside it; keep Month on the default `"auto"`.
- To pick a date in a form, use the Date Pickers below. For days that have a state instead of events (attendance, leave), use the Month Calendar below.

### MeetingsCalendar — meetings on that calendar, with the picked day's details

File: `src/components/meetings/MeetingsCalendar.tsx`. Story: _Components / Calendar / Meetings Calendar_.

`MeetingsList` renders it on the employee, project and contact screens. The page fetches the meetings and passes them in.

```tsx
import { lazy } from "react"

const MeetingsCalendar = lazy(() => import("@/components/meetings/MeetingsCalendar"))

<MeetingsCalendar
  meetings={meetings}
  viewerEmployeeId={employeeId}
  ownerId={employeeId} // one employee's meetings: adds Organized and Invited to the filter
  onCreate={canWrite ? openMeetingForm : undefined} // gets the start time when a half day or a slot was picked
  onReschedule={canWrite ? moveMeeting : undefined} // dragging, in Month
  onEdit={canWrite ? editMeeting : undefined}
  focusDate={date} // "YYYY-MM-DD"; add focusMeetingId to open one of that day's meetings at once
  headerActions={ // beside Filters: the Calendar / Table switch and Schedule Meeting
    <MeetingsHeaderActions layout={layout} onLayoutChange={setLayout} onCreate={canWrite ? openMeetingForm : undefined} />
  }
  appearance={useMeetingAppearance()} // Meetings → Configure; leave it out for the defaults
/>
```

- A picked meeting opens alone in a dialog, with the Join link and the details. A picked day with several meetings, or its "+N more", lists them first, and Back to List returns to it. New Meeting is on that list and on an empty day, not on a meeting's details.
- Under 992px there is no dialog: the whole day is below the calendar.
- **Filters** opens the kit's `FilterSheet`.
- A handler you leave out hides or blocks its action. No handlers at all is the read-only calendar.
- Import it with `lazy`: it brings FullCalendar with it.
- `appearance` colours and labels the halves, the timesheet marks and each type of meeting, and the legend with them. Its defaults are in `APPEARANCE_DEFAULTS` (`lib/constants/calendar/appearance-defaults.ts`), which Calendar → Configure and Meetings → Configure read too.
- A day without meetings shows the `EmptyState`. It never says the day is free: a list of meetings can't know that.

---

## Month Calendar

### CalendarMonthGrid — a month where each day has a state

Files: `src/components/common/calendar/CalendarMonthGrid.tsx`, `src/components/common/calendar/CalendarDayButton.tsx`

The base of the Attendance and Apply Leave calendars. It brings the six weeks (Monday first), the weekday names, the arrow / Home / End / Page Up / Page Down keys and the screen reader roles. You draw the day. Do not build another month grid.

```tsx
import { CalendarDayButton } from "@/components/common/calendar/CalendarDayButton";
import { CalendarMonthGrid } from "@/components/common/calendar/CalendarMonthGrid";

import { cn } from "@/lib/utils";
import { formatDateLong } from "@/utils/dateFormats";

<CalendarMonthGrid
  month="2026-11"
  today="2026-11-04"
  selectedDate={selectedDate}
  label="Shifts for November 2026"
  onMonthChange={setMonth}
  renderDay={({ date, isInMonth }, buttonProps) => (
    <CalendarDayButton {...buttonProps} onClick={() => setSelectedDate(date)}>
      <span className="sr-only">{formatDateLong(date)}</span>
      <span aria-hidden className={cn(!isInMonth && "text-muted-foreground")}>
        {Number(date.slice(-2))}
      </span>
    </CalendarDayButton>
  )}
/>;
```

- Always spread `buttonProps` on the day's `CalendarDayButton`: the keyboard needs it.
- `CalendarDayButton` is the common `Button` as wide as its column. With a tooltip or a preview, render it through the trigger: `<TooltipTrigger render={<CalendarDayButton {...buttonProps} />}>`.
- A day off looks the same in every calendar: put `dayOffStyle(color)`, `DAY_OFF_TEXT` and `DAY_OFF_CIRCLE` from `src/components/common/calendar/day-off-style.ts` on its circle.
- The grid has no title and no arrows: put a `PeriodNavigator` (`src/ds/patterns/period-navigator.tsx`) above it.

### EmployeeAttendanceCalendar — one employee's month of attendance

File: `src/app/pages/employee/attendance/personal/views/overview/employee-attendance-calendar/EmployeeAttendanceCalendar.tsx`. Story: _Components / Calendar / Employee Attendance Calendar_.

The Attendance page (`OverviewView`) renders it. The page fetches the month and passes it in.

```tsx
import EmployeeAttendanceCalendar from "@/app/pages/employee/attendance/personal/views/overview/employee-attendance-calendar/EmployeeAttendanceCalendar";

import { resolveCalendarAppearance } from "@/app/pages/employee/attendance/personal/views/overview/calendar/appearance";

<EmployeeAttendanceCalendar
  month={month} // "YYYY-MM"
  onMonthChange={setMonth}
  data={data} // from GET /attendance/calendar
  isLoading={isLoading}
  isError={isError}
  onRetry={refetch}
  appearance={resolveCalendarAppearance(customColors)}
  onRaiseRequest={openRequestForm}
/>;
```

- Keep the previous month in `data` while the next one loads.
- Pass `onRaiseForEmployee` only to viewers who may raise a request for someone else.

### ApplyLeaveCalendar — pick the days of a leave request

File: `src/app/pages/employee/attendance/personal/views/my-leaves/apply-leave-calendar/ApplyLeaveCalendar.tsx`. Story: _Components / Calendar / Apply Leave Calendar_.

The Apply Leave dialog renders it. The user picks Today, Tomorrow or a range.

```tsx
import ApplyLeaveCalendar from "@/app/pages/employee/attendance/personal/views/my-leaves/apply-leave-calendar/ApplyLeaveCalendar";

import { resolveCalendarAppearance } from "@/app/pages/employee/attendance/personal/views/overview/calendar/appearance";

<ApplyLeaveCalendar
  month={month} // "YYYY-MM"
  onMonthChange={setMonth}
  today="2026-11-04"
  fiscalYearStart="2026-04-01" // no backdating past it
  selection={selection} // { from, to }; both null when nothing is picked
  onSelectionChange={setSelection}
  holidays={holidays} // Map of "YYYY-MM-DD" to the holiday's name
  blockedDates={blockedDates} // days of the employee's other requests
  leaveByDate={leaveByDate} // Map of "YYYY-MM-DD" to { leaveType, isPaid }; each day takes its leave type's colour
  sandwichDates={sandwichDates}
  leaveTypeColors={customColors.leaveTypes} // the Leave Types colours of Appearance Settings
  appearance={resolveCalendarAppearance(customColors)}
/>;
```

- Leave out `onSelectionChange` to show a saved request. Add `onEditRequest` only when the viewer may edit it.
- It calculates no leave: the leave types and the sandwich days come from the page.
- The range is one band, like the Date Picker's: the start and the end are filled, a free day off carries on the leave around it, and each sandwich day is a solid circle.

---

## Date Pickers

Dates are `"YYYY-MM-DD"` strings.

### DatePickerField — one date

File: `src/ds/ui/date-picker-field.tsx`

```tsx
import { DatePickerField } from "@/ds/ui/date-picker-field"
import type { IsoDate } from "@/ds/lib/iso-date"

const [date, setDate] = useState<IsoDate>("")

<DatePickerField label="Effective from" value={date} onChange={setDate} />

// With min / max date
<DatePickerField label="Join date" value={date} onChange={setDate} minValue="2026-01-01" maxValue="2027-12-31" />
```

### PartialDateField — a date whose year is optional

File: `src/ds/patterns/partial-date-field.tsx` (pure logic: `src/ds/lib/partial-date.ts`). Story: _Forms / Date & Time / Partial Date Field_.

For birthdays and anniversaries. Day + Month + Year selects under one caption; day and month are required for a value, the year is not. For a date that is always complete, use `DatePickerField`.

```tsx
import { PartialDateField } from "@/ds/patterns/partial-date-field";

// Controlled, ISO in / out. `unknownYear` is saved when no year is picked: choose a LEAP year so 29 February fits.
<PartialDateField
  id="dob"
  label="Date of Birth"
  value={dob}
  onValueChange={setDob}
  unknownYear={1904}
/>;
```

In Formik forms use the contacts adapter `BirthdayField` (`name`, optional `label`), which supplies `unknownYear` from `@utils/birthday`.

### DateRangePickerField — from / to dates

File: `src/ds/ui/date-picker-field.tsx`

```tsx
import { DateRangePickerField } from "@/ds/ui/date-picker-field"
import type { IsoDateRange } from "@/ds/lib/iso-date"

const [range, setRange] = useState<IsoDateRange | null>(null)

<DateRangePickerField label="Period" value={range} onChange={setRange} />
```

### FiscalYearRangeField — fiscal year

File: `src/app/modules/common/components/ui/FiscalYearRangeField.tsx`

```tsx
import { FiscalYearRangeField } from "@app/modules/common/components/ui"
import type { FiscalYearRangeValue } from "@utils/fiscalYearRange"

const [fiscalYear, setFiscalYear] = useState<FiscalYearRangeValue>("")

<FiscalYearRangeField value={fiscalYear} onChange={setFiscalYear} clearable />
```

---

## Time Picker

Times are `"HH:mm"` strings, 24-hour, whatever the user sees. The field shows 12-hour (with AM/PM) or 24-hour from the user's setting. Old `"HH:mm:ss"` values are read; the field always writes `"HH:mm"`.

Type into the field, or open the clock button: a dial you drag or tap (hours, then minutes), AM / PM, a keyboard mode, and Cancel / OK. The dialog edits a draft — only OK changes the value.

### TimePickerField — one time

File: `src/ds/ui/time-picker-field.tsx`

```tsx
import { TimePickerField } from "@/ds/ui/time-picker-field"
import type { IsoTime } from "@/ds/lib/iso-time"

const [time, setTime] = useState<IsoTime>("")

<TimePickerField label="Check-in" value={time} onChange={setTime} />

// The dial stops on :00 :15 :30 :45 only (typing still takes any minute)
<TimePickerField label="Send at" value={time} onChange={setTime} minuteStep={15} />

// Error, disabled, read-only, helper text
<TimePickerField label="Check-out" value={time} onChange={setTime} isInvalid={endsBeforeStart} errorMessage="Check-out must be after check-in." />
<TimePickerField label="Check-in" value={time} onChange={setTime} isDisabled />
<TimePickerField label="Check-in" value={time} onChange={setTime} isReadOnly />
<TimePickerField label="Cutoff time" value={time} onChange={setTime} description="Leave applied after this time counts as same-day." />

// No visible label
<TimePickerField aria-label="Check-in" value={time} onChange={setTime} />
```

- `value` / `onChange`: `"HH:mm"`, `""` when empty. OK in the dialog and each complete typed time call `onChange`.
- `minuteStep`: minutes the dial stops on. Default `1`.
- `hourCycle`: `HourCycle.TWELVE` or `HourCycle.TWENTY_FOUR` (from `@/ds/lib/iso-time`). Leave it out — the user's setting comes from `KitProvider`.
- `label`, `description`, `errorMessage`, `isInvalid`, `isDisabled`, `isReadOnly`, `isRequired`, `aria-label`: same as `DatePickerField`.

### Formik

Bind the field to Formik with `useField`:

```tsx
import { useField } from "formik"

const [field, meta, helpers] = useField<string>("startTime")

<TimePickerField
  label="Start time"
  value={field.value}
  onChange={helpers.setValue}
  onBlur={() => helpers.setTouched(true)}
  isInvalid={Boolean(meta.touched && meta.error)}
  errorMessage={meta.error}
/>
```

### Date + time — two fields

Use `DatePickerField` for the day and `TimePickerField` for the time. Join them when saving.

```tsx
const [date, setDate] = useState<IsoDate>("")
const [time, setTime] = useState<IsoTime>("")

<DatePickerField label="Interview date" value={date} onChange={setDate} />
<TimePickerField label="Start time" value={time} onChange={setTime} />

const scheduledStart = date && time ? `${date}T${time}` : ""   // "2026-10-28T14:30", local time
```

## Month Picker

Months are `"YYYY-MM-01"` strings: the 1st of the month. Any day of a month is read, so a stored date shows its month.

### MonthPickerField — one month

File: `src/ds/ui/month-picker-field.tsx`

```tsx
import { MonthPickerField } from "@/ds/ui/month-picker-field"
import type { IsoDate } from "@/ds/lib/iso-date"

const [month, setMonth] = useState<IsoDate>("")

<MonthPickerField label="Payroll month" value={month} onChange={setMonth} />

// End month never before the start month
<MonthPickerField label="End month" value={end} onChange={setEnd} minValue={start || undefined} />

// Error, disabled, placeholder
<MonthPickerField label="Start month" value={month} onChange={setMonth} isRequired isInvalid={!month} errorMessage="Pick the start month" />
<MonthPickerField label="Start month" value={month} onChange={setMonth} isDisabled />
<MonthPickerField label="Start month" value={month} onChange={setMonth} placeholder="Auto-filled from joining month" />
```

- `value` / `onChange`: `"YYYY-MM-01"`, `""` when empty.
- `minValue` / `maxValue`: any day inside the first / last allowed month.
- A form that keeps `"YYYY-MM"`: pass `` `${month}-01` `` in and `iso.slice(0, 7)` out.
- `label`, `description`, `errorMessage`, `isInvalid`, `isDisabled`, `isRequired`, `aria-label`: same as `DatePickerField`.

## Slide Choice

A two-way answer that should not be given by a stray tap ("Did you attend?"). A glass pill rests in the middle, with chevrons rippling outward on both sides while unanswered (off under reduced motion); drag it towards the negative answer (left, red) or the positive one (right, green) and that word fades onto the pill. A release short of 60% glides back. ← / Home and → / End answer from the keyboard.

### SlideChoice — slide to answer

File: `src/ds/ui/slide-choice.tsx`

```tsx
import { Check, X } from "lucide-react"
import { SlideChoice, SlideChoiceSide } from "@/ds/ui/slide-choice"

const [answer, setAnswer] = useState<SlideChoiceSide | null>(null)

<SlideChoice
  aria-label="Did you attend?"
  value={answer}
  onValueChange={setAnswer}
  negative={{ label: "Absent", icon: <X aria-hidden /> }}
  positive={{ label: "Present", icon: <Check aria-hidden /> }}
/>

// Not answerable yet: say why beside it
<SlideChoice aria-label="Did you attend?" value={null} onValueChange={setAnswer} negative={...} positive={...} disabled />
```

- `value`: `SlideChoiceSide.NEGATIVE`, `SlideChoiceSide.POSITIVE`, or `null` while unanswered (pill in the middle).
- `onValueChange`: once per completed slide or arrow key onto the other side. Controlled: the pill rests where `value` says, so an answer that fails to save glides back.
- Fills its container's width in thirds (label, middle, label), so it fits any width. Touch screens get a 36px track, mouse screens 32px; label icons show from 16rem up.
- In use: the meeting ⋯ menu (`MeetingActionsMenu`), "Did you attend?".
