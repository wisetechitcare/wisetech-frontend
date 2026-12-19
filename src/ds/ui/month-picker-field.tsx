"use client"

import * as React from "react"
import type { CalendarDate } from "@internationalized/date"
import { CalendarDaysIcon } from "lucide-react"
import {
  Button,
  DatePicker as AriaDatePicker,
  Dialog,
  Group,
  Popover,
  composeRenderProps,
  useLocale,
  type DatePickerProps,
} from "@animate-ui/react/primitives/react-aria"

import { AriaInputGroup, FieldChrome, type FieldChromeProps } from "@/ds/ui/aria-field"
import { Calendar } from "@/ds/ui/calendar"
import { fieldVariants } from "@/ds/ui/field"
import { popoverSurfaceClassName } from "@/ds/ui/popover"

import { cn } from "@/lib/utils"
import { parseIsoDate, type IsoDate } from "@/ds/lib/iso-date"

type MonthValueProps =
  | "value"
  | "defaultValue"
  | "onChange"
  | "minValue"
  | "maxValue"
  | "isDateUnavailable"
  | "placeholderValue"
  | "granularity"
  | "hourCycle"
  | "hideTimeZone"
  | "children"

export interface MonthPickerFieldProps extends Omit<DatePickerProps<CalendarDate>, MonthValueProps>, FieldChromeProps {
  /** `YYYY-MM-DD`, any day of the month (the 1st is what onChange gives). Empty shows an empty field. */
  value: IsoDate | null | undefined
  /** The 1st of the picked month as `YYYY-MM-DD`, or `''` once cleared. */
  onChange: (value: IsoDate) => void
  /** Earliest month, as any day inside it. */
  minValue?: IsoDate
  /** Latest month, as any day inside it. */
  maxValue?: IsoDate
  /** Shown while empty. */
  placeholder?: string
}

const DEFAULT_PLACEHOLDER = "Select month"

const firstOfMonth = (value: IsoDate | null | undefined): CalendarDate | null => parseIsoDate(value)?.set({ day: 1 }) ?? null

/**
 * A month on a form, `YYYY-MM-01` in and out:
 *
 *   <MonthPickerField label="Payroll month" value={month} onChange={setMonth} />
 *
 * The kit calendar's month grid in the date picker's pill and popover.
 */
function MonthPickerField({
  value,
  onChange,
  minValue,
  maxValue,
  placeholder = DEFAULT_PLACEHOLDER,
  label,
  description,
  errorMessage,
  className,
  ...props
}: MonthPickerFieldProps) {
  const { locale } = useLocale()
  const month = React.useMemo(() => firstOfMonth(value), [value])
  const monthLabel = month
    ? new Intl.DateTimeFormat(locale, { month: "short", year: "numeric", timeZone: "UTC" }).format(month.toDate("UTC"))
    : ""

  return (
    <AriaDatePicker
      data-slot="month-picker"
      data-filled={Boolean(month)}
      className={composeRenderProps(className, (className) => cn(fieldVariants(), className))}
      {...props}
      value={month}
      minValue={firstOfMonth(minValue) ?? undefined}
      maxValue={parseIsoDate(maxValue) ?? undefined}
      onChange={(next) => onChange(next ? next.set({ day: 1 }).toString() : "")}
    >
      <FieldChrome label={label} description={description} errorMessage={errorMessage}>
        <AriaInputGroup>
          <Group className="flex h-full w-full min-w-0 items-center">
            <Button
              data-slot="input-group-control"
              aria-label={monthLabel || placeholder}
              aria-invalid={props.isInvalid || undefined}
              className="flex h-full min-w-0 flex-1 items-center justify-between gap-2 px-3 text-start outline-none disabled:cursor-not-allowed"
            >
              <span data-slot={label ? "month-picker-value" : undefined} className={cn("truncate", !month && "text-muted-foreground")}>{monthLabel || placeholder}</span>
              <CalendarDaysIcon className="size-4 shrink-0 text-muted-foreground" />
            </Button>
          </Group>
        </AriaInputGroup>
      </FieldChrome>
      <Popover
        data-slot="popover-content"
        placement="bottom"
        offset={5}
        className={cn(popoverSurfaceClassName, "z-(--z-popover) w-80 origin-(--trigger-anchor-point) overflow-x-hidden p-3")}
      >
        <Dialog className="flex min-w-0 flex-col outline-none">
          <Calendar className="w-full max-w-full p-0" granularity="month" />
        </Dialog>
      </Popover>
    </AriaDatePicker>
  )
}

export { MonthPickerField }
