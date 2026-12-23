import { toneStyle, type Tone } from "@/ds/lib/tone"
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

// The share of a turn each arc covers, and where it starts, in degrees clockwise from 3 o'clock.
const ARCS = {
  [ProgressRingArc.FULL]: { sweep: 1, start: -90 },
  [ProgressRingArc.THREE_QUARTER]: { sweep: 0.75, start: 135 },
  [ProgressRingArc.HALF]: { sweep: 0.5, start: 180 },
}
const STROKE = 10
const RADIUS = 50 - STROKE / 2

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
  const arcStyle = (length: number) => ({ strokeDasharray: `${length * sweep * 100} 100` })

  return (
    <div
      role="meter"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(max, Math.max(0, value))}
      aria-valuetext={label ? `${figure} ${label}` : figure}
      data-slot="progress-ring"
      style={toneStyle(tone)}
      className={cn("relative w-36", className)}
    >
      {/* A half arc needs only the top of the circle, down to the round ends of the stroke. */}
      <svg aria-hidden viewBox={`0 0 100 ${half ? 50 + STROKE / 2 : 100}`} className="block w-full">
        <g transform={`rotate(${start} 50 50)`} fill="none" strokeWidth={STROKE} strokeLinecap="round">
          <circle cx={50} cy={50} r={RADIUS} pathLength={100} style={arcStyle(1)} className="stroke-muted" />
          {fraction > 0 && (
            <circle
              cx={50}
              cy={50}
              r={RADIUS}
              pathLength={100}
              style={arcStyle(fraction)}
              className="stroke-tone-strong transition-all duration-700 ease-spring"
            />
          )}
        </g>
      </svg>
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
