"use client"

import * as React from "react"
import type { Time } from "@internationalized/date"

import { cn } from "@/lib/utils"
import { dayPeriodOf, HourCycle, NOON, to24Hour, twoDigits } from "@/ds/lib/iso-time"

export enum ClockView {
  HOURS = "hours",
  MINUTES = "minutes",
}

interface TimeClockProps {
  value: Time
  view: ClockView
  hourCycle: HourCycle
  minuteStep: number
  onChange: (value: Time) => void
  /** An hour was chosen (pointer released or Enter): the picker moves on to minutes. */
  onHourChosen: () => void
}

interface DialMark {
  value: number
  label: string
  position: number
  isInner: boolean
}

const DIAL_RADIUS = 128
const OUTER_RADIUS = 104
const INNER_RADIUS = 68
const RING_SPLIT = (OUTER_RADIUS + INNER_RADIUS) / 2
const POSITIONS = 12
const DEGREES_PER_TURN = 360
const DEGREES_PER_RADIAN = 180 / Math.PI
const DEGREES_PER_POSITION = DEGREES_PER_TURN / POSITIONS
const MINUTES_PER_HOUR = 60
const DEGREES_PER_MINUTE = DEGREES_PER_TURN / MINUTES_PER_HOUR
const HOURS_PER_DAY = 24
const MINUTES_PER_MARK = 5

function hourMarks(hourCycle: HourCycle): DialMark[] {
  if (hourCycle === HourCycle.TWELVE) {
    return Array.from({ length: POSITIONS }, (_, position) => ({
      value: position,
      label: String(position || NOON),
      position,
      isInner: false,
    }))
  }
  return Array.from({ length: HOURS_PER_DAY }, (_, hour) => ({
    value: hour,
    label: hour === 0 ? twoDigits(hour) : String(hour),
    position: hour % POSITIONS,
    isInner: hour === 0 || hour > NOON,
  }))
}

const MINUTE_MARKS: DialMark[] = Array.from({ length: POSITIONS }, (_, position) => ({
  value: position * MINUTES_PER_MARK,
  label: twoDigits(position * MINUTES_PER_MARK),
  position,
  isInner: false,
}))

/** The value the dial shows as chosen: a 12-hour dial works in 0–11 (12 is 0), a 24-hour one in 0–23. */
function dialValue(time: Time, view: ClockView, hourCycle: HourCycle): number {
  if (view === ClockView.MINUTES) return time.minute
  return hourCycle === HourCycle.TWELVE ? time.hour % NOON : time.hour
}

/** A dial value back onto the time; a 12-hour pick keeps the time's AM / PM. */
function withDialValue(time: Time, view: ClockView, hourCycle: HourCycle, value: number): Time {
  if (view === ClockView.MINUTES) return time.set({ minute: value })
  if (hourCycle === HourCycle.TWENTY_FOUR) return time.set({ hour: value })
  return time.set({ hour: to24Hour(value, dayPeriodOf(time.hour)) })
}

const snapMinute = (minute: number, step: number) => (Math.round(minute / step) * step) % MINUTES_PER_HOUR

/** A point on the face, relative to its centre, → the dial value under it. */
function valueAtPoint(x: number, y: number, view: ClockView, hourCycle: HourCycle, minuteStep: number): number {
  const degrees = (Math.atan2(x, -y) * DEGREES_PER_RADIAN + DEGREES_PER_TURN) % DEGREES_PER_TURN
  if (view === ClockView.MINUTES) return snapMinute(Math.round(degrees / DEGREES_PER_MINUTE), minuteStep)
  const position = Math.round(degrees / DEGREES_PER_POSITION) % POSITIONS
  if (hourCycle === HourCycle.TWELVE) return position
  const isInner = Math.hypot(x, y) < RING_SPLIT
  if (isInner) return position === 0 ? 0 : position + NOON
  return position === 0 ? NOON : position
}

/** Where a mark sits on the face: computed geometry, so it is an inline style, not a class. */
function markPosition({ position, isInner }: DialMark): React.CSSProperties {
  const radians = (position * DEGREES_PER_POSITION) / DEGREES_PER_RADIAN
  const radius = isInner ? INNER_RADIUS : OUTER_RADIUS
  return { left: DIAL_RADIUS + radius * Math.sin(radians), top: DIAL_RADIUS - radius * Math.cos(radians) }
}

/**
 * TimePickerField's clock dial: drag or tap the hand round the face, hours then minutes. A 24-hour dial
 * adds an inner ring (00, 13 … 23). Arrows move the hand (minutes by `minuteStep`), Home / End jump, and
 * Enter on hours moves on to minutes.
 */
function TimeClock({ value, view, hourCycle, minuteStep, onChange, onHourChosen }: TimeClockProps) {
  const id = React.useId()
  const [isDragging, setIsDragging] = React.useState<boolean>(false)

  const marks = view === ClockView.HOURS ? hourMarks(hourCycle) : MINUTE_MARKS
  const selected = dialValue(value, view, hourCycle)
  const selectedMark = marks.find((mark) => mark.value === selected)
  const isInnerHand =
    view === ClockView.HOURS && hourCycle === HourCycle.TWENTY_FOUR && (value.hour === 0 || value.hour > NOON)
  const handDegrees =
    view === ClockView.MINUTES ? value.minute * DEGREES_PER_MINUTE : (value.hour % POSITIONS) * DEGREES_PER_POSITION

  const pickAt = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - rect.left - rect.width / 2
    const y = event.clientY - rect.top - rect.height / 2
    onChange(withDialValue(value, view, hourCycle, valueAtPoint(x, y, view, hourCycle, minuteStep)))
  }

  const step = (delta: number) => {
    if (view === ClockView.HOURS) {
      onChange(value.set({ hour: (value.hour + delta + HOURS_PER_DAY) % HOURS_PER_DAY }))
      return
    }
    const onStep = value.minute - (value.minute % minuteStep)
    onChange(value.set({ minute: (onStep + delta * minuteStep + MINUTES_PER_HOUR) % MINUTES_PER_HOUR }))
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const isHours = view === ClockView.HOURS
    const actions: Record<string, () => void> = {
      ArrowUp: () => step(1),
      ArrowRight: () => step(1),
      ArrowDown: () => step(-1),
      ArrowLeft: () => step(-1),
      Home: () => onChange(isHours ? value.set({ hour: 0 }) : value.set({ minute: 0 })),
      End: () =>
        onChange(isHours ? value.set({ hour: HOURS_PER_DAY - 1 }) : value.set({ minute: MINUTES_PER_HOUR - minuteStep })),
      Enter: () => {
        if (isHours) onHourChosen()
      },
    }
    const action = actions[event.key]
    if (!action) return
    event.preventDefault()
    action()
  }

  return (
    <div
      role="listbox"
      aria-label={view === ClockView.HOURS ? "Hours" : "Minutes"}
      aria-activedescendant={selectedMark ? `${id}-${selectedMark.value}` : undefined}
      tabIndex={0}
      data-slot="time-clock"
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture?.(event.pointerId)
        setIsDragging(true)
        pickAt(event)
      }}
      onPointerMove={(event) => {
        if (isDragging) pickAt(event)
      }}
      onPointerUp={() => {
        if (!isDragging) return
        setIsDragging(false)
        if (view === ClockView.HOURS) onHourChosen()
      }}
      onPointerCancel={() => setIsDragging(false)}
      className="relative size-64 shrink-0 cursor-pointer touch-none rounded-full bg-muted outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span aria-hidden="true" className="absolute top-1/2 left-1/2 size-2 -translate-1/2 rounded-full bg-primary" />
      <span
        aria-hidden="true"
        data-slot="time-clock-hand"
        className={cn(
          "absolute bottom-1/2 left-1/2 w-0.5 -translate-x-1/2 origin-bottom bg-primary",
          !isDragging && "transition-transform duration-500 ease-out motion-reduce:transition-none",
        )}
        style={{ height: isInnerHand ? INNER_RADIUS : OUTER_RADIUS, rotate: `${handDegrees}deg` }}
      >
        <span className="absolute -top-5 left-1/2 flex size-10 -translate-x-1/2 items-center justify-center rounded-full bg-primary">
          {!selectedMark && <span className="size-1.5 rounded-full bg-primary-foreground" />}
        </span>
      </span>
      {marks.map((mark) => (
        <span
          key={`${view}-${mark.value}`}
          id={`${id}-${mark.value}`}
          role="option"
          aria-selected={mark.value === selected}
          className={cn(
            "pointer-events-none absolute flex size-10 -translate-1/2 items-center justify-center rounded-full text-sm font-medium tabular-nums transition-colors duration-500 motion-reduce:transition-none",
            mark.isInner && "text-xs",
            mark.value === selected && "text-primary-foreground",
          )}
          style={markPosition(mark)}
        >
          {mark.label}
        </span>
      ))}
    </div>
  )
}

export { TimeClock }
