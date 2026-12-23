import * as React from "react"
import { areaY, barY, defineChart, group, lineY } from "@tanstack/charts"
import { d3Curve } from "@tanstack/charts/d3/shape"
import { Chart, type ChartPoint } from "@tanstack/charts/react"
import { scaleBand } from "@tanstack/charts/scales/band"
import { scaleLinear } from "@tanstack/charts/scales/linear"
import { scalePoint } from "@tanstack/charts/scales/point"
import { curveMonotoneX, curveStep } from "d3-shape"

import { ChartLegend, ChartTooltip, chartColor, formatChartValue, useChartFocus } from "./chart-parts"

import { cn } from "@/ds/lib/utils"

export enum SeriesMark {
  BAR = "bar",
  LINE = "line",
  AREA = "area",
}

export enum SeriesCurve {
  SMOOTH = "smooth",
  STEP = "step",
}

type FieldOf<TRow, TValue> = { [K in keyof TRow]-?: TRow[K] extends TValue ? K : never }[keyof TRow]

export interface CartesianSeries<TRow> {
  /** The row field this series reads. An empty value leaves a gap in a line, and no bar. */
  field: FieldOf<TRow, number | null | undefined>
  label: string
  mark: SeriesMark
  /** Lines and areas only. Straight segments when left out. */
  curve?: SeriesCurve
  /** A line that is not a measured value: a target or a forecast. */
  dashed?: boolean
}

export interface CartesianChartProps<TRow extends object> {
  /** The chart's name for screen readers: usually the card's title. */
  "aria-label": string
  /** One row per category along the bottom, in that order. */
  data: ReadonlyArray<TRow>
  /** The row field that names the category, e.g. the month. */
  x: FieldOf<TRow, string>
  /** Several bar series stand side by side. Lines and areas draw over the bars. The legend and tooltip keep this order. */
  series: ReadonlyArray<CartesianSeries<TRow>>
  /** How amounts read on the axis and in the tooltip. */
  formatValue?: (value: number) => string
  height?: number
  /** A click on a category, or Enter on it: e.g. open that month's list. */
  onSelect?: (row: TRow) => void
  className?: string
}

interface SeriesPoint<TRow> {
  row: TRow
  x: string
  series: string
  order: number
  value: number | null
  color: string
}

const CURVES = {
  [SeriesCurve.SMOOTH]: d3Curve(curveMonotoneX),
  // Centred steps: each value is a flat step on its own category, the last one included.
  [SeriesCurve.STEP]: d3Curve(curveStep),
}

/**
 * Values across categories: columns, grouped columns, lines (a dashed target or forecast), smooth or stepped areas,
 * and columns with a line, all on one zero-based axis. The rows and the series come from the screen; the chart draws,
 * names and explains them. Hover, or Tab and the arrow keys, show every series at one category.
 */
export function CartesianChart<TRow extends object>({
  "aria-label": ariaLabel,
  data,
  x,
  series,
  formatValue = formatChartValue,
  height = 256,
  onSelect,
  className,
}: CartesianChartProps<TRow>) {
  const definition = React.useMemo(() => {
    const points = series.map((entry, order) =>
      data.map<SeriesPoint<TRow>>((row) => ({
        row,
        x: String(row[x]),
        series: entry.label,
        order,
        value: (row[entry.field] as number | null | undefined) ?? null,
        color: chartColor(order),
      })),
    )
    const bars = series.flatMap((entry, order) =>
      entry.mark === SeriesMark.BAR ? points[order].filter((point) => point.value !== null) : [],
    )
    const values = points.flat().flatMap((point) => (point.value === null ? [] : [point.value]))
    const top = Math.max(0, ...values)
    const bottom = Math.min(0, ...values)

    return defineChart({
      marks: [
        ...(bars.length
          ? [
              barY(bars, {
                x: "x",
                y: "value",
                z: "series",
                fill: (point) => point.color,
                layout: group({ padding: 0.12 }),
                radius: { end: 4 },
                maxThickness: 40,
              }),
            ]
          : []),
        ...series.flatMap((entry, order) => {
          if (entry.mark === SeriesMark.BAR) return []
          const curve = entry.curve && CURVES[entry.curve]
          const line = lineY(points[order], {
            x: "x",
            y: "value",
            z: "series",
            stroke: chartColor(order),
            strokeDasharray: entry.dashed ? "5 4" : undefined,
            curve,
          })
          if (entry.mark === SeriesMark.LINE) return [line]
          const area = areaY(points[order], { x: "x", y1: 0, y2: "value", z: "series", fill: chartColor(order), fillOpacity: 0.16, curve })
          return [area, line]
        }),
      ],
      scales: {
        x: {
          scale: bars.length ? () => scaleBand<string>().padding(0.2) : () => scalePoint<string>().padding(0.3),
          axis: { ticks: { size: 0 } },
        },
        y: {
          scale: scaleLinear().domain([bottom, top === bottom ? 1 : top]),
          nice: true,
          grid: { strokeOpacity: 0.12 },
          axis: { line: false, ticks: { count: 5, size: 0, format: formatValue } },
        },
      },
      focus: "group-x",
      focusRing: false,
      svgAnimation: { duration: 300, easing: "ease-out" },
    })
  }, [data, x, series, formatValue])

  const focus = useChartFocus<ChartPoint<SeriesPoint<TRow>>>()
  const focused = focus.points.map(({ datum }) => datum).sort((left, right) => left.order - right.order)

  return (
    <div data-slot="cartesian-chart" className={cn("space-y-3", className)}>
      <div className="relative">
        <Chart<SeriesPoint<TRow>>
          definition={definition}
          height={height}
          ariaLabel={ariaLabel}
          onSelect={onSelect && ((point) => point && onSelect(point.datum.row))}
          onFocusGroupChange={focus.onFocusGroupChange}
        />
        <ChartTooltip
          open={focus.open}
          points={focus.points}
          title={focused[0]?.x}
          items={focused.map((datum) => ({
            key: datum.series,
            label: datum.series,
            color: datum.color,
            value: datum.value === null ? "–" : formatValue(datum.value),
          }))}
        />
      </div>
      <ChartLegend items={series.map((entry, order) => ({ key: entry.label, label: entry.label, color: chartColor(order) }))} />
    </div>
  )
}
