import dayjs from "dayjs";

import { type LeaveRules, type LeaveSelection, offDayKind } from "./leave-day";
import { resolveCalendarAppearance } from "@/app/pages/employee/attendance/personal/views/overview/calendar/appearance";
import type { AttendanceAppearance } from "@/app/pages/employee/attendance/personal/views/overview/employee-attendance-calendar/attendance-day";
import { LeaveTypes } from "@/constants/attendance";
import type { IsoDate } from "@/ds/lib/iso-date";
import { toWireDate } from "@/utils/dateFormats";

export const MONTH = "2026-11";
export const TODAY = "2026-11-04";
export const FISCAL_YEAR_START = "2026-04-01";
export const NO_SELECTION: LeaveSelection = { from: null, to: null };

export const HOLIDAYS: ReadonlyMap<IsoDate, string> = new Map([["2026-11-10", "Diwali Padwa"]]);
export const WEDNESDAYS_OFF = { monday: "1", tuesday: "1", wednesday: "0", thursday: "1", friday: "1", saturday: "0", sunday: "0" };

const BUILT_IN = resolveCalendarAppearance(null);

/** The colours the live calendars have today. */
export const COMPANY_APPEARANCE: AttendanceAppearance = {
  labels: BUILT_IN.labels,
  colors: { ...BUILT_IN.colors, sunday: "#B45F5F" },
};

/** One entry for each paid day left, in the order they are used. */
const PAID_DAYS = [
  LeaveTypes.CASUAL_LEAVE, LeaveTypes.CASUAL_LEAVE, LeaveTypes.SICK_LEAVE, LeaveTypes.FLOATER_LEAVE, LeaveTypes.ANNUAL_LEAVE,
];

const datesFrom = (from: IsoDate, to: IsoDate): IsoDate[] =>
  Array.from({ length: dayjs(to).diff(from, "day") + 1 }, (_, index) => toWireDate(dayjs(from).add(index, "day")));

interface LeavePreview extends Required<Pick<LeaveRules, "leaveByDate" | "sandwichDates">> {
  chargeableDays: number;
}

/** Stands in for the allocation and sandwich previews: paid days first, then unpaid, and a day off between two unpaid days is docked. */
export function previewLeave({ from, to }: LeaveSelection, rules: LeaveRules): LeavePreview {
  const dates = from ? datesFrom(from, to ?? from) : [];
  const leaveByDate = new Map(
    dates.filter((date) => !offDayKind(date, rules)).map((date, index) => [
      date, { leaveType: PAID_DAYS[index] ?? LeaveTypes.UNPAID_LEAVE, isPaid: index < PAID_DAYS.length },
    ]),
  );
  const isUnpaid = (date?: IsoDate) => !!date && leaveByDate.get(date)?.isPaid === false;
  const sandwichDates = new Set(dates.filter((date, index) =>
    !leaveByDate.has(date)
    && isUnpaid(dates.slice(0, index).reverse().find((before) => leaveByDate.has(before)))
    && isUnpaid(dates.slice(index + 1).find((after) => leaveByDate.has(after)))));
  return { leaveByDate, sandwichDates, chargeableDays: leaveByDate.size };
}
