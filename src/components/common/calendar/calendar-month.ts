import dayjs from "dayjs";

import type { IsoDate } from "@/ds/lib/iso-date";
import { DATE_FORMATS } from "@/utils/dateFormats";

const DAYS_PER_WEEK = 7;
/** Always six weeks, so the calendar keeps its height from month to month. */
const WEEKS_SHOWN = 6;

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const mondayFirstIndex = (date: dayjs.Dayjs) => (date.day() + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK;

export function monthWeeks(month: string): IsoDate[][] {
  const first = dayjs(`${month}-01`);
  const start = first.subtract(mondayFirstIndex(first), "day");
  return Array.from({ length: WEEKS_SHOWN }, (_, week) =>
    Array.from({ length: DAYS_PER_WEEK }, (_, day) => start.add(week * DAYS_PER_WEEK + day, "day").format(DATE_FORMATS.WIRE)));
}

export function dayAfterKey(from: IsoDate, key: string, isShift: boolean): IsoDate | null {
  const date = dayjs(from);
  const page = isShift ? "year" : "month";
  const moves: Record<string, dayjs.Dayjs> = {
    ArrowLeft: date.subtract(1, "day"),
    ArrowRight: date.add(1, "day"),
    ArrowUp: date.subtract(1, "week"),
    ArrowDown: date.add(1, "week"),
    Home: date.subtract(mondayFirstIndex(date), "day"),
    End: date.add(DAYS_PER_WEEK - 1 - mondayFirstIndex(date), "day"),
    PageUp: date.subtract(1, page),
    PageDown: date.add(1, page),
  };
  return moves[key]?.format(DATE_FORMATS.WIRE) ?? null;
}
