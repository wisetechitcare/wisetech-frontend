import Button from "@/components/common/button/Button"
import { ChartBar, formatChartValue } from "./chart-parts"

import { ButtonVariant } from "@/components/common/button/button-variants"
import { toneColor } from "@/ds/lib/tone"
import { cn } from "@/ds/lib/utils"
import type { BreakdownSegment } from "./breakdown-bar"

const BAR_HEIGHT = 8
// The least a row above 0 shows, as a share of a full bar.
const MIN_SHARE = 0.01

export interface RankedBarListProps {
  /** The rows, in the order they show: the screen sorts them. */
  items: ReadonlyArray<BreakdownSegment>
  /** The value of a full bar. Defaults to the largest value; pass the whole for "4 of 22 days". */
  max?: number
  /** The whole the rows are part of. When given, each row also shows its share of it. */
  total?: number
  /** How amounts read, unless an item brings its own `display`. */
  formatValue?: (value: number) => string
  /** A click on a row, or Enter on it: e.g. open the list behind it. A row of 0 has nothing to open, so it stays inert. */
  onSelect?: (item: BreakdownSegment) => void
  className?: string
}

/**
 * Amounts side by side as horizontal bars: lead sources, teams, the most-changed fields, a working pattern. Each row
 * names its part and amount in text; the bar only shows the size. Rows take their `tone` (a status, a hue or an admin's
 * hex), or the brand colour.
 */
export function RankedBarList({
  items,
  max,
  total,
  formatValue = formatChartValue,
  onSelect,
  className,
}: RankedBarListProps) {
  const full = max ?? Math.max(0, ...items.map((item) => item.value))
  return (
    <ul data-slot="ranked-bar-list" className={cn("space-y-1 text-sm", className)}>
      {items.map((item, index) => {
        const length = Math.min(full, Math.max(item.value, full * MIN_SHARE))
        const row = (
          <>
            <span className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              <span className="tabular shrink-0 font-semibold">{item.display ?? formatValue(item.value)}</span>
              {total !== undefined && (
                <span className="tabular w-9 shrink-0 text-right text-xs text-muted-foreground">
                  {total > 0 ? Math.round((item.value / total) * 100) : 0}%
                </span>
              )}
            </span>
            <ChartBar
              parts={item.value > 0 ? [{ value: length, color: toneColor(item.tone) }] : []}
              total={full}
              height={BAR_HEIGHT}
              className="mt-1.5"
            />
          </>
        )
        return (
          <li key={index}>
            {onSelect ? (
              <Button
                variant={ButtonVariant.GHOST}
                disabled={item.value <= 0}
                onClick={() => onSelect(item)}
                className="h-auto w-full flex-col items-stretch gap-0 rounded-lg px-2 py-1.5 text-left text-sm font-normal tracking-normal whitespace-normal disabled:opacity-100"
              >
                {row}
              </Button>
            ) : (
              <div className="px-2 py-1.5">{row}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
