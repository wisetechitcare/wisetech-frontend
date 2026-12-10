import dayjs from "dayjs";

/**
 * A birthday is often known without its year. The column stores a full date, so an unknown
 * year is saved as this one: a LEAP year, so 29 February still fits. Greetings compare only
 * day and month, so they work unchanged; every screen shows such a date without a year and
 * never works out an age from it. Keep in step with the backend's `YEARLESS_BIRTH_YEAR`.
 * The date field passes it to the kit's `PartialDateField` as `unknownYear`.
 */
export const YEARLESS_YEAR = 1904;

export const isYearless = (date: string | Date | null | undefined): boolean =>
  !!date && dayjs(date).isValid() && dayjs(date).year() === YEARLESS_YEAR;

/** "12 Mar" when the year is unknown, "12 Mar 1990" when it is; "" for no date. */
export const formatBirthday = (date: string | Date | null | undefined): string => {
  if (!date || !dayjs(date).isValid()) return "";
  return dayjs(date).format(isYearless(date) ? "D MMM" : "D MMM YYYY");
};

/** Age in whole years on `on`, or null when there is no date or no known year. */
export const ageFrom = (date: string | Date | null | undefined, on: Date = new Date()): number | null => {
  if (!date || !dayjs(date).isValid() || isYearless(date)) return null;
  return dayjs(on).diff(dayjs(date), "year");
};
