import * as React from "react"
import { cn } from "cn"

import { SearchSelect, type SearchSelectOption } from "@/ds/patterns/search-select"
import { FieldDescription, FieldLegend, FieldSet } from "@/ds/ui/field"
import {
  composePartialDate,
  daysInPartialMonth,
  splitPartialDate,
  type PartialDateValue,
} from "@/ds/lib/partial-date"

const FIRST_YEAR = 1900

const monthOptions = (locale: string): SearchSelectOption[] => {
  const format = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" })
  return Array.from({ length: 12 }, (_, i) => ({
    value: String(i + 1),
    label: format.format(Date.UTC(2000, i, 1)),
  }))
}

const rangeOptions = (from: number, to: number): SearchSelectOption[] =>
  Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => {
    const n = from <= to ? from + i : from - i
    return { value: String(n), label: String(n) }
  })

const toNumber = (value: string | null) => (value ? Number(value) : null)

/**
 * A date whose YEAR IS OPTIONAL: Day + Month + Year as three searchable selects under one caption.
 * For birthdays and anniversaries, which are often known without the year.
 *
 * Controlled, with ISO `YYYY-MM-DD` in and out. Day and month are both required for a value: until then
 * `onValueChange('')` is called, and the picked parts stay on screen. An unknown year is stored as
 * `unknownYear` (the caller's choice, a leap year so 29 February fits) and shown as no year.
 *
 * A day past the month's end (31 → February) is pulled back to the last day, not rejected.
 */
export function PartialDateField({
  id,
  label,
  value,
  onValueChange,
  unknownYear,
  maxYear = new Date().getFullYear(),
  minYear = FIRST_YEAR,
  locale = "en",
  disabled,
  hint = "Year is optional.",
  className,
}: {
  id: string
  /** The caption for the whole date ("Date of Birth"). The selects inside are always Day / Month / Year. */
  label: string
  value: PartialDateValue | null | undefined
  onValueChange: (value: PartialDateValue) => void
  /** The year saved when none is picked. Must be a leap year so 29 February fits. */
  unknownYear: number
  /** Newest year offered. Default: this year. */
  maxYear?: number
  /** Oldest year offered. Default: 1900. */
  minYear?: number
  /** Language of the month names. */
  locale?: string
  disabled?: boolean
  /** Shown under the group while both day and month are picked or both are empty. */
  hint?: React.ReactNode
  className?: string
}) {
  const [parts, setParts] = React.useState(() => splitPartialDate(value, unknownYear))
  const [seenValue, setSeenValue] = React.useState(value)

  // Re-seed only when the value changed from OUTSIDE (another record loaded, a form reset). Our own edits
  // already match, and a half-picked date (month only) is value '' and must survive. `seenValue` also stops
  // a malformed value from re-seeding on every render.
  if (value !== seenValue) {
    setSeenValue(value)
    if ((value ?? "") !== composePartialDate(parts, unknownYear)) setParts(splitPartialDate(value, unknownYear))
  }

  const months = React.useMemo(() => monthOptions(locale), [locale])
  const years = React.useMemo(() => rangeOptions(maxYear, minYear), [maxYear, minYear])
  const days = React.useMemo(
    () => rangeOptions(1, parts.month ? daysInPartialMonth(parts.month, parts.year) : 31),
    [parts.month, parts.year],
  )

  const change = (next: Partial<typeof parts>) => {
    const merged = { ...parts, ...next }
    const day = merged.day && merged.month ? Math.min(merged.day, daysInPartialMonth(merged.month, merged.year)) : merged.day
    const settled = { ...merged, day }
    const composed = composePartialDate(settled, unknownYear)
    setParts(settled)
    setSeenValue(composed)
    onValueChange(composed)
  }

  const half = Boolean(parts.day || parts.month) && !(parts.day && parts.month)

  return (
    // A fieldset's default min-content width would force it wider than its cell, so `min-w-0`. It is also the
    // container the layout below answers to: the room a form gives this field, not the screen's width.
    <FieldSet className={cn("@container min-w-0 gap-0", className)} disabled={disabled}>
      <FieldLegend variant="label" className="mb-2">
        {label}
      </FieldLegend>
      {/* Each select carries a clear button and a chevron, so Year needs ~130px beside its value. Below 36rem: Day | Month,
          then Year on its own row. From 36rem: one row of four tracks, Month takes two (it holds "September"). DOM order is
          Day, Month, Year in both, so keyboard order never changes. */}
      <div className="grid grid-cols-2 gap-2 @xl:grid-cols-4">
        <SearchSelect
          id={`${id}-day`}
          label="Day"
          placeholder="Day"
          options={days}
          value={parts.day ? String(parts.day) : null}
          onValueChange={(v) => change({ day: toNumber(v) })}
          disabled={disabled}
        />
        <SearchSelect
          id={`${id}-month`}
          label="Month"
          placeholder="Month"
          options={months}
          value={parts.month ? String(parts.month) : null}
          onValueChange={(v) => change({ month: toNumber(v) })}
          disabled={disabled}
          className="@xl:col-span-2"
        />
        <SearchSelect
          id={`${id}-year`}
          label="Year"
          placeholder="Year"
          options={years}
          limit={years.length}
          value={parts.year ? String(parts.year) : null}
          onValueChange={(v) => change({ year: toNumber(v) })}
          disabled={disabled}
          className="col-span-2 @xl:col-span-1"
        />
      </div>
      <FieldDescription className="mt-1 px-1 text-xs" aria-live="polite">
        {half ? "Pick both the day and the month." : hint}
      </FieldDescription>
    </FieldSet>
  )
}
