# How to Use Common Components

Use these components. Do not build your own.

More examples: Storybook → **Components / Cards** and **Forms / Date & Time**.

---

## Cards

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

// Whole card is a link
<EntityCard title="Leave policy" href="/settings/leave" />

// Whole card opens something (like a dialog)
<EntityCard title="Pune office" onOpen={openDialog} />

// Disabled — can see it, cannot click it
<EntityCard title="Approvals" href="/approvals" disabled />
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
```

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
