import { Time } from "@internationalized/date"

/** A wall-clock time as 24-hour `HH:mm` (no date, no time zone). `''` means no time. */
export type IsoTime = string

/** 12-hour (with AM/PM) or 24-hour display. The value is `HH:mm` either way. */
export enum HourCycle {
  TWELVE = 12,
  TWENTY_FOUR = 24,
}

export enum DayPeriod {
  AM = "AM",
  PM = "PM",
}

export const DEFAULT_HOUR_CYCLE = HourCycle.TWELVE
export const NOON = 12
export const LAST_HOUR = 23
export const LAST_MINUTE = 59

// Older stored values carry seconds (`09:30:00`) or a one-digit hour (`9:30`); both are read.
const TIME_PATTERN = /^(\d{1,2}):(\d{2})(?::\d{2})?$/

/** `HH:mm` or `HH:mm:ss` → Time; null when empty, malformed or not a real time (`24:00`, `09:60`). */
export function parseIsoTime(value: IsoTime | null | undefined): Time | null {
  const match = value ? TIME_PATTERN.exec(value.trim()) : null
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  return hour <= LAST_HOUR && minute <= LAST_MINUTE ? new Time(hour, minute) : null
}

export const twoDigits = (value: number): string => String(value).padStart(2, "0")

/** Time → `HH:mm`; seconds are dropped. */
export function toIsoTime(time: Time): IsoTime {
  return `${twoDigits(time.hour)}:${twoDigits(time.minute)}`
}

export const dayPeriodOf = (hour: number): DayPeriod => (hour >= NOON ? DayPeriod.PM : DayPeriod.AM)

/** 24-hour hour → the 12-hour clock's 12, 1 … 11. */
export const to12Hour = (hour: number): number => hour % NOON || NOON

/** A 24-hour time on the 12-hour clock: `8 AM`, `8:30 PM`. Whole hours leave out `:00`. */
export function formatTwelveHour(hour: number, minute: number): string {
  const clock = minute ? `${to12Hour(hour)}:${twoDigits(minute)}` : `${to12Hour(hour)}`
  return `${clock} ${dayPeriodOf(hour)}`
}

/** A 12-hour clock hour in a day period → the 24-hour hour: 12 AM is 0, 12 PM is 12. */
export const to24Hour = (hour12: number, period: DayPeriod): number =>
  (hour12 % NOON) + (period === DayPeriod.PM ? NOON : 0)
