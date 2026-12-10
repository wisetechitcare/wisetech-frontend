/** A calendar day as ISO `YYYY-MM-DD`; `''` until day and month are both known. */
export type PartialDateValue = string

/** A date split into the parts a person picks. The year is optional. */
export type PartialDateParts = {
  day: number | null
  month: number | null
  year: number | null
}

const ISO_PREFIX = /^(\d{4})-(\d{2})-(\d{2})/
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

const isLeapYear = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0

/** Days in a month (1-12). With no year, February has 29: the year may turn out to be a leap one. */
export function daysInPartialMonth(month: number, year?: number | null): number {
  if (month === 2) return !year || isLeapYear(year) ? 29 : 28
  return DAYS[month - 1] ?? 31
}

/**
 * The stored value for the picked parts. Day and month are required; with no year the value carries
 * `unknownYear`, which the caller chooses (a leap year, so 29 February still fits).
 */
export function composePartialDate(parts: PartialDateParts, unknownYear: number): PartialDateValue {
  const { day, month, year } = parts
  if (!day || !month) return ""
  return `${year || unknownYear}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

/**
 * Splits a stored value back into parts; `unknownYear` reads as no year. Reads the leading
 * `YYYY-MM-DD` as written, so a trailing time or zone never moves the day. Anything else, and
 * impossible days such as `2023-02-30`, read as empty.
 */
export function splitPartialDate(value: string | null | undefined, unknownYear: number): PartialDateParts {
  const match = value ? ISO_PREFIX.exec(value) : null
  if (!match) return { day: null, month: null, year: null }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > daysInPartialMonth(month, year)) {
    return { day: null, month: null, year: null }
  }
  return { day, month, year: year === unknownYear ? null : year }
}
