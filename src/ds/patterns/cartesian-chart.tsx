import * as React from "react"
import { areaY, barY, defineChart, group, lineY, type ConfiguredScaleLike } from "@tanstack/charts"
import { d3Curve } from "@tanstack/charts/d3/shape"
import { Chart, type ChartPoint } from "@tanstack/charts/react"
import { scaleBand } from "@tanstack/charts/scales/band"
import { scaleLinear } from "@tanstack/charts/scales/linear"
import { scalePoint } from "@tanstack/charts/scales/point"
import { curveMonotoneX, curveStep } from "d3-shape"

import { ChartLegend, ChartTooltip, chartColor, formatChartValue, useChartFocus } from "./chart-parts"

import type { Tone } from "@/ds/lib/tone"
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
  /** A status, a hue or an admin's hex. The next chart colour when left out. */
  tone?: Tone | (string & {})
  /** Columns or areas with the same stack name pile up, the first series at the bottom. Lines never stack. */
  stack?: string
}

/** The one series a click landed on, and its amount in that row. */
export interface CartesianSelection<TRow> {
  series: CartesianSeries<TRow>
  value: number
}

export interface CartesianChartProps<TRow extends object> {
  /** The chart's name for screen readers: usually the card's title. */
  "aria-label": string
  /** One row per category along the bottom, in that order. */
  data: ReadonlyArray<TRow>
  /** The row field that names the category, e.g. the month. */
  x: FieldOf<TRow, string>
  /** Several bar series stand side by side, unless they share a `stack`. Lines and areas draw over the bars. The legend and tooltip keep this order. */
  series: ReadonlyArray<CartesianSeries<TRow>>
  /** How amounts read on the axis and in the tooltip. */
  formatValue?: (value: number) => string
  height?: number
  /**
   * A click on a mark, or Enter on a category: e.g. open that month's list. A click also names the series, or the
   * nearest one (a line too) when it misses. Enter picks the whole category, so `selection` is left out when the chart
   * has several series.
   */
  onSelect?: (row: TRow, selection?: CartesianSelection<TRow>) => void
  className?: string
}

interface SeriesPoint<TRow> {
  row: TRow
  x: string
  /** The series' place in `series`. */
  order: number
  value: number | null
  /** Where the mark starts and ends on the axis: from zero, or from the series under it in the stack. */
  start: number
  end: number | null
  /** The last of its stack, which gets the rounded end. */
  isOuter: boolean
  color: string
}

function seriesPoints<TRow>(data: ReadonlyArray<TRow>, x: keyof TRow, series: ReadonlyArray<CartesianSeries<TRow>>) {
  const points: SeriesPoint<TRow>[][] = series.map(() => [])
  for (const row of data) {
    // The last point of each stack so far. Amounts below zero pile up downwards, on their own.
    const outer = new Map<string, SeriesPoint<TRow>>()
    series.forEach((entry, order) => {
      const value = (row[entry.field] as number | null | undefined) ?? null
      const point: SeriesPoint<TRow> = {
        row,
        x: String(row[x]),
        order,
        value,
        start: 0,
        end: value,
        isOuter: true,
        color: chartColor(order, entry.tone),
      }
      points[order].push(point)
      if (entry.stack === undefined || entry.mark === SeriesMark.LINE || value === null) return
      const key = `${entry.mark}:${value < 0}:${entry.stack}`
      const below = outer.get(key)
      point.start = below?.end ?? 0
      point.end = point.start + value
      if (value === 0) return
      if (below) below.isOuter = false
      outer.set(key, point)
    })
  }
  return points
}

/** Places the columns of one category side by side. The series of one stack share a place; one without a bar has none. */
function columnScale<TRow>(series: ReadonlyArray<CartesianSeries<TRow>>, bars: ReadonlyArray<SeriesPoint<TRow>>) {
  const orders = [...new Set(bars.map((point) => point.order))]
  const place = (order: number) => {
    const { stack } = series[order]
    return stack === undefined ? `series:${order}` : `stack:${stack}`
  }
  const places = scaleBand<string>().domain([...new Set(orders.map(place))]).padding(0.12)
  const scale = Object.assign((order: number) => places(place(order)), {
    domain: () => orders,
    range: (values: Iterable<number>) => {
      places.range(values)
      return scale
    },
    bandwidth: () => places.bandwidth(),
    copy: () => columnScale(series, bars),
  }) as ConfiguredScaleLike<number>
  return scale
}

const CURVES = {
  [SeriesCurve.SMOOTH]: d3Curve(curveMonotoneX),
  // Centred steps: each value is a flat step on its own category, the last one included.
  [SeriesCurve.STEP]: d3Curve(curveStep),
}

/**
 * Values across categories: columns, grouped or stacked columns, lines (a dashed target or forecast), smooth, stepped or stacked areas,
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
  const points = React.useMemo(() => seriesPoints(data, x, series), [data, x, series])
  const isKeyboardSelect = React.useRef<boolean>(false)

  const definition = React.useMemo(() => {
    const bars = series.flatMap((entry, order) =>
      entry.mark === SeriesMark.BAR ? points[order].filter((point) => point.value !== null) : [],
    )
    const values = points.flat().flatMap((point) => (point.end === null ? [] : [point.end]))
    const top = Math.max(0, ...values)
    const bottom = Math.min(0, ...values)

    return defineChart({
      marks: [
        ...(bars.length
          ? [
              barY(bars, {
                x: "x",
                y: "value",
                y1: "start",
                y2: "end",
                z: "order",
                fill: (point) => point.color,
                layout: group({ scale: columnScale(series, bars) }),
                radius: { end: (point) => (point.isOuter ? 4 : 0) },
                maxThickness: 40,
              }),
            ]
          : []),
        ...series.flatMap((entry, order) => {
          if (entry.mark === SeriesMark.BAR) return []
          const curve = entry.curve && CURVES[entry.curve]
          const color = chartColor(order, entry.tone)
          const line = lineY(points[order], {
            x: "x",
            y: "end",
            z: "order",
            stroke: color,
            strokeDasharray: entry.dashed ? "5 4" : undefined,
            curve,
          })
          if (entry.mark === SeriesMark.LINE) return [line]
          const area = areaY(points[order], { x: "x", y1: "start", y2: "end", z: "order", fill: color, fillOpacity: 0.16, curve })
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
      selection: {
        type: "keyed",
        change: (_point, source) => {
          isKeyboardSelect.current = source === "keyboard"
        },
      },
      svgAnimation: { duration: 300, easing: "ease-out" },
    })
  }, [points, series, formatValue])

  const focus = useChartFocus<ChartPoint<SeriesPoint<TRow>>>()
  const focused = focus.points.map(({ datum }) => datum).sort((left, right) => left.order - right.order)

  const select = (point: ChartPoint<SeriesPoint<TRow>> | null) => {
    if (!point || !onSelect) return
    const { row, order, value } = point.datum
    const isOneSeries = !isKeyboardSelect.current || series.length === 1
    onSelect(row, isOneSeries && value !== null ? { series: series[order], value } : undefined)
  }

  return (
    <div data-slot="cartesian-chart" className={cn("space-y-3", className)}>
      <div className="relative">
        <Chart<SeriesPoint<TRow>>
          definition={definition}
          height={height}
          ariaLabel={ariaLabel}
          onSelect={select}
          onFocusGroupChange={focus.onFocusGroupChange}
        />
        <ChartTooltip
          open={focus.open}
          points={focus.points}
          title={focused[0]?.x}
          items={focused.map((datum) => ({
            key: datum.order,
            label: series[datum.order]?.label,
            color: datum.color,
            value: datum.value === null ? "–" : formatValue(datum.value),
          }))}
        />
      </div>
      <ChartLegend items={series.map((entry, order) => ({ key: order, label: entry.label, color: chartColor(order, entry.tone) }))} />
    </div>
  )
}
