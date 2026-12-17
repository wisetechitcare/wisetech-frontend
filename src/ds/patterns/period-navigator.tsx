import * as React from "react"
import { parseDate, type CalendarDate } from "@internationalized/date"
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"

import { Button } from "@/ds/ui/button"
import { ButtonGroup, ButtonGroupText } from "@/ds/ui/button-group"
import { Calendar, type CalendarGranularity } from "@/ds/ui/calendar"
import { Popover } from "@/ds/ui/popover"

import { cn } from "@/ds/lib/utils"

export type PeriodUnit = "day" | "week" | "month" | "year" | "period"

/** 'YYYY-MM-DD' → CalendarDate, or null for empty/invalid input (never throws into a render). */
function toCalendarDate(value?: string): CalendarDate | null {
  if (!value) return null
  try {
    return parseDate(value.slice(0, 10))
  } catch {
    return null
  }
}

const CHOOSE: Record<CalendarGranularity, string> = { day: "choose a date", month: "choose a month", year: "choose a year" }

/**
 * Step through periods — ‹ October 2026 › — on attendance, payroll, timesheet and reimbursement screens.
 *
 * One connected control: the arrows step, the label in the middle says where you are. Give `onPick` and
 * the label becomes a button that opens the kit Calendar at the matching `pickGranularity` — the month
 * grid for a monthly view, the year grid for a yearly one — so October → January is one click, not three.
 * Picks are emitted as 'YYYY-MM-DD' at the START of the period (the 1st of the month, 1 Jan), so callers can
 * use the value as an anchor directly. The label is announced when it changes.
 *
 * Below `sm` it fills its row (the label takes the slack) so the arrows stay at the thumb's reach.
 */
export function PeriodNavigator({
  label,
  secondaryLabel,
  onPrevious,
  onNext,
  onToday,
  disablePrevious,
  disableNext,
  unit = "month",
  previousLabel,
  nextLabel,
  onPick,
  pickValue,
  pickGranularity = "day",
  pickMin,
  pickMax,
  fullWidth = false,
  className,
  labelClassName,
}: {
  label: string
  /** e.g. "22 working days" */
  secondaryLabel?: string
  onPrevious: () => void
  onNext: () => void
  /** Shows a "Today" button when given. */
  onToday?: () => void
  disablePrevious?: boolean
  disableNext?: boolean
  /** Names the buttons: "Previous month", "Next week"… */
  unit?: PeriodUnit
  /** Overrides the arrow names, e.g. "Previous fortnight". */
  previousLabel?: string
  nextLabel?: string
  /** Makes the label a jump picker; receives 'YYYY-MM-DD' at the start of the picked period. */
  onPick?: (value: string) => void
  /** The current period as 'YYYY-MM-DD' — what the picker opens on and highlights. */
  pickValue?: string
  pickGranularity?: CalendarGranularity
  /** 'YYYY-MM-DD' bounds; periods wholly outside them are disabled in the picker. */
  pickMin?: string
  pickMax?: string
  /** Fills its row on every screen size, with the "Today" button beside it. */
  fullWidth?: boolean
  className?: string
  /** Width/colour of the middle segment, e.g. `min-w-40` so the arrows don't shift as labels change. */
  labelClassName?: string
}) {
  const [open, setOpen] = React.useState<boolean>(false)
  const middle = cn(
    "min-w-0 flex-1 shrink justify-center px-3 text-base! font-bold! whitespace-normal! text-foreground tabular sm:min-w-32 sm:flex-none sm:shrink-0 sm:whitespace-nowrap",
    fullWidth && "sm:flex-1",
    labelClassName,
  )

  return (
    <div data-slot="period-navigator" className={cn("flex w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-1", fullWidth ? "flex-nowrap" : "sm:w-fit", className)}>
      <ButtonGroup className={cn("w-full min-w-0", fullWidth ? "flex-1" : "sm:w-fit")}>
        <Button variant="outline" size="icon" aria-label={previousLabel ?? `Previous ${unit}`} disabled={disablePrevious} onClick={onPrevious}>
          <ChevronLeft aria-hidden />
        </Button>

        {onPick ? (
          <Popover
            open={open}
            onOpenChange={setOpen}
            aria-label={`${label}, ${CHOOSE[pickGranularity]}`}
            className="w-auto p-0"
            content={
              <Calendar
                aria-label={`${label}, ${CHOOSE[pickGranularity]}`}
                granularity={pickGranularity}
                value={toCalendarDate(pickValue)}
                minValue={toCalendarDate(pickMin)}
                maxValue={toCalendarDate(pickMax)}
                autoFocus
                onChange={(next) => {
                  if (!next) return
                  onPick(next.toString())
                  setOpen(false)
                }}
              />
            }
          >
            <Button variant="outline" className={cn(middle, "gap-1.5")}>
              {/* The visible label starts the accessible name, so "click October 2026" works by voice. */}
              <span className="text-balance whitespace-normal" aria-live="polite">
                {label}
              </span>
              <span className="sr-only">, {CHOOSE[pickGranularity]}</span>
              <ChevronDown aria-hidden className="size-3.5 opacity-60" />
            </Button>
          </Popover>
        ) : (
          <ButtonGroupText data-slot="period-navigator-label" className={middle}>
            <span className="text-balance whitespace-normal" aria-live="polite">
              {label}
            </span>
          </ButtonGroupText>
        )}

        <Button variant="outline" size="icon" aria-label={nextLabel ?? `Next ${unit}`} disabled={disableNext} onClick={onNext}>
          <ChevronRight aria-hidden />
        </Button>
      </ButtonGroup>

      {secondaryLabel && <span className="text-balance text-xs whitespace-normal text-muted-foreground">{secondaryLabel}</span>}
      {onToday && (
        <Button variant="ghost" size="sm" onClick={onToday}>
          Today
        </Button>
      )}
    </div>
  )
}
