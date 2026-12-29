import { defineChart } from "@tanstack/charts"
import { polar, radialArc, type PolarLength } from "@tanstack/charts/polar"
import { Chart } from "@tanstack/charts/react"

import { toneColor, type Tone } from "@/ds/lib/tone"
import { cn } from "@/ds/lib/utils"

export enum ProgressRingArc {
  FULL = "full",
  THREE_QUARTER = "three-quarter",
  HALF = "half",
}

export interface ProgressRingProps {
  /** What it measures, for screen readers: usually the card's title. */
  "aria-label": string
  value: number
  /** The value of a full arc. */
  max?: number
  /** A full ring, a gauge open at the bottom, or a half arc over a baseline. */
  arc?: ProgressRingArc
  /** A status, a hue or an admin's hex. */
  tone?: Tone | (string & {})
  /** How the value reads in the middle. Defaults to its percentage of `max`. */
  formatValue?: (value: number) => string
  /** The caption under it: "of workday", "out of 10", "Healthy". Screen readers hear it after the value. */
  label?: string
  /** Its width, e.g. `w-28`. The height follows the arc. */
  className?: string
}

// Where each arc starts and how far it goes, in turns clockwise from twelve o'clock.
const ARCS = {
  [ProgressRingArc.FULL]: { start: 0, sweep: 1 },
  [ProgressRingArc.THREE_QUARTER]: { start: -0.375, sweep: 0.75 },
  [ProgressRingArc.HALF]: { start: -0.25, sweep: 0.5 },
}
const TURN = 2 * Math.PI
// The line's thickness, as a share of the radius.
const THICKNESS = 0.2
const innerRadius: PolarLength = ({ radius }) => radius * (1 - THICKNESS)
const cornerRadius: PolarLength = ({ radius }) => (radius * THICKNESS) / 2

/**
 * One value out of a whole, as a ring or a gauge: working time, a company rating, pipeline health, attendance. The
 * value in the middle is text; the arc only shows how far it is. The screen picks the tone, e.g. from a score band.
 */
export function ProgressRing({
  "aria-label": ariaLabel,
  value,
  max = 100,
  arc = ProgressRingArc.FULL,
  tone = "brand",
  formatValue,
  label,
  className,
}: ProgressRingProps) {
  const { sweep, start } = ARCS[arc]
  const fraction = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  const figure = formatValue ? formatValue(value) : `${Math.round(fraction * 100)}%`
  const half = arc === ProgressRingArc.HALF
  const arcTo = (id: string, length: number, color: string) => ({
    id,
    color,
    startAngle: start * TURN,
    endAngle: (start + sweep * length) * TURN,
  })
  const arcs = [arcTo("track", 1, "var(--muted)"), ...(fraction > 0 ? [arcTo("value", fraction, toneColor(tone))] : [])]
  const definition = defineChart({
    marks: [
      polar({
        marks: [radialArc(arcs, { innerRadius, cornerRadius, fill: (row) => row.color, key: "id" })],
        scales: { angle: null, radius: null },
      }),
    ],
    scales: { x: null, y: null },
    margin: 0,
    keyboard: false,
    pointer: false,
    focusRing: false,
    svgAnimation: { duration: 300, easing: "ease-out" },
  })

  return (
    <div
      role="meter"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(max, Math.max(0, value))}
      aria-valuetext={label ? `${figure} ${label}` : figure}
      data-slot="progress-ring"
      className={cn("relative w-36", className)}
    >
      {/* A half arc needs only the top half of the circle. */}
      <div aria-hidden className={cn("overflow-hidden", half ? "aspect-2/1" : "aspect-square")}>
        <Chart definition={definition} aspectRatio={1} ariaLabel="" />
      </div>
      <div
        className={cn(
          "absolute inset-0 flex flex-col items-center text-center",
          half ? "justify-end" : "justify-center",
        )}
      >
        <span className="tabular text-2xl leading-none font-semibold">{figure}</span>
        {label && <span className="mt-1 text-xs text-muted-foreground">{label}</span>}
      </div>
    </div>
  )
}
