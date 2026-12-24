import * as React from "react"
import { defineChart } from "@tanstack/charts"
import { pie, polar, radialArc } from "@tanstack/charts/polar"
import { Chart, type ChartPoint } from "@tanstack/charts/react"

import { ChartLegend, ChartTooltip, chartColor, formatChartValue, useChartFocus, type ChartKeyItem } from "./chart-parts"

import { cn } from "@/ds/lib/utils"
import type { BreakdownSegment } from "./breakdown-bar"

export enum DonutChartVariant {
  DONUT = "donut",
  PIE = "pie",
}

export interface DonutChartProps {
  /** The chart's name for screen readers: usually the card's title. */
  "aria-label": string
  /** The parts, in the order they go round from the top. Parts of 0 or less are left out. */
  items: ReadonlyArray<BreakdownSegment>
  variant?: DonutChartVariant
  /** The figure in the hole, e.g. the total. Donut only. */
  centerValue?: React.ReactNode
  /** The caption under it, e.g. "Leads". */
  centerLabel?: React.ReactNode
  /** How amounts read in the legend and tooltip, unless an item brings its own `display`. */
  formatValue?: (value: number) => string
  /** A click on a slice, or Enter on it: e.g. open the list behind it. */
  onSelect?: (item: BreakdownSegment) => void
  className?: string
}

interface Slice {
  item: BreakdownSegment
  id: number
  color: string
}

const HEIGHT = 192
const HOLE = 0.62
const GAP_ANGLE = 0.015

/**
 * How a whole splits into parts, as a donut or a pie, with a legend that names every part, its amount and its share.
 * Leads by status, a salary breakdown, an attendance mix. The same items as `BreakdownBar`: each part takes its
 * `tone` (a status, a hue or an admin's hex), or the next chart colour. Wide enough, the legend sits beside the chart.
 */
export function DonutChart({
  "aria-label": ariaLabel,
  items,
  variant = DonutChartVariant.DONUT,
  centerValue,
  centerLabel,
  formatValue = formatChartValue,
  onSelect,
  className,
}: DonutChartProps) {
  const slices = React.useMemo<Slice[]>(
    () => items.flatMap((item, id) => (item.value > 0 ? [{ item, id, color: chartColor(id, item.tone) }] : [])),
    [items],
  )
  const total = slices.reduce((sum, slice) => sum + slice.item.value, 0)

  const definition = React.useMemo(
    () =>
      defineChart({
        marks: [
          polar({
            marks: [
              radialArc(pie(slices, { value: (slice) => slice.item.value, gapAngle: GAP_ANGLE }), {
                innerRadius: variant === DonutChartVariant.PIE ? 0 : ({ radius }) => radius * HOLE,
                fill: (slice) => slice.color,
                key: (slice) => slice.id,
              }),
            ],
            scales: { angle: null, radius: null },
          }),
        ],
        scales: { x: null, y: null },
        focusRing: false,
        svgAnimation: { duration: 300, easing: "ease-out" },
      }),
    [slices, variant],
  )
  const focus = useChartFocus<ChartPoint<Slice>>()

  const keyItem = (slice: Slice): ChartKeyItem => ({
    key: slice.id,
    label: slice.item.label,
    color: slice.color,
    value: slice.item.display ?? formatValue(slice.item.value),
    share: slice.item.value / total,
  })

  return (
    <div data-slot="donut-chart" className={cn("@container", className)}>
      <div className="flex flex-col items-center gap-4 @md:flex-row">
        <div className="relative w-full @md:w-48 @md:shrink-0">
          <Chart<Slice>
            definition={definition}
            height={HEIGHT}
            ariaLabel={ariaLabel}
            onSelect={onSelect && ((point) => point && onSelect(point.datum.item))}
            onFocusGroupChange={focus.onFocusGroupChange}
          />
          <ChartTooltip open={focus.open} points={focus.points} items={focus.points.map((point) => keyItem(point.datum))} />
          {variant === DonutChartVariant.DONUT && (centerValue || centerLabel) && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              {centerValue && <span className="tabular text-2xl leading-none font-semibold">{centerValue}</span>}
              {centerLabel && <span className="mt-1 text-xs text-muted-foreground">{centerLabel}</span>}
            </div>
          )}
        </div>
        <ChartLegend items={slices.map(keyItem)} className="w-full flex-col @md:flex-1" />
      </div>
    </div>
  )
}
