import dayjs from "dayjs";

import type { AttendanceAppearance } from "./attendance-day";
import { resolveCalendarAppearance } from "@/app/pages/employee/attendance/personal/views/overview/calendar/appearance";
import {
  type AttendanceCalendarResponse, type CalendarDay, CorrectionRefusal, DayModifier, DayRequestKind, DayRequestStatus, DayStatus, LeaveSession, type LegendKey, ShiftSource,
} from "@/types/attendance/attendance-calendar";
import { monthWeeks } from "@/components/common/calendar/calendar-month";

export const TODAY = "2026-11-26";
export const MONTH = "2026-11";

const BUILT_IN = resolveCalendarAppearance(null);

/** The colours the live calendar has today. */
export const COMPANY_APPEARANCE: AttendanceAppearance = {
  labels: BUILT_IN.labels,
  colors: {
    ...BUILT_IN.colors, present: "#2ECC71", absent: "#EF4444", leave: "#FFBB00", half_day: "#FFBB00", weekly_off: "#9E9A9A",
    sunday: "#B45F5F",
  },
};

export const RENAMED_APPEARANCE: AttendanceAppearance = {
  labels: { ...BUILT_IN.labels, present: "In office", absent: "No show", leave: "Time off", late_in: "Late", regularized: "Manually approved" },
  colors: { ...BUILT_IN.colors, present: "#0D9488", absent: "#7F1D1D", leave: "#FACC15", late_in: "#DB2777", regularized: "#4F46E5", today: "#EA580C" },
};

type DayChanges = Partial<Omit<CalendarDay, "date" | "inMonth">>;
type MonthChanges = Record<string, DayChanges>;

const SHIFT: CalendarDay["expected"] = { checkIn: "09:30", checkOut: "18:30", source: ShiftSource.COMPANY_DEFAULT };

export const punches = (checkIn: string | null, checkOut: string | null): CalendarDay["actual"] => ({
  checkIn,
  checkOut,
  minutesWorked: checkIn && checkOut ? dayjs(`2000-01-01T${checkOut}`).diff(`2000-01-01T${checkIn}`, "minute") : null,
});
const NO_PUNCHES = punches(null, null);

export const late = (checkIn: string, minutes: number): DayChanges => ({
  modifiers: [DayModifier.LATE_IN],
  actual: punches(checkIn, "18:45"),
  lateMark: { isLate: true, rule: "grace", reason: `Late by ${minutes}m`, lateMinutes: minutes, thresholdLabel: "9:40 AM" },
});

const leave = (type: string): DayChanges => ({
  status: DayStatus.LEAVE,
  actual: NO_PUNCHES,
  workMode: null,
  leave: { type, fraction: 1, session: null, leaveId: "leave-1" },
  canRaiseCorrection: false,
  correctionRefusedReason: CorrectionRefusal.DAY_TYPE,
});

export const HALF_DAY: DayChanges = {
  status: DayStatus.HALF_DAY,
  actual: punches("14:00", "18:35"),
  leave: { type: "Casual Leave", fraction: 0.5, session: LeaveSession.FIRST_HALF, leaveId: "leave-2" },
};

export const HOLIDAY: DayChanges = {
  status: DayStatus.HOLIDAY,
  actual: NO_PUNCHES,
  workMode: null,
  holiday: { name: "Diwali Padwa", observedIn: "Maharashtra" },
};

export const ABSENT: DayChanges = { status: DayStatus.ABSENT, actual: NO_PUNCHES, workMode: null };
export const DAY_OFF: DayChanges = { status: DayStatus.WEEKLY_OFF, actual: NO_PUNCHES, workMode: null };
export const CASUAL_LEAVE = leave("Casual Leave");

export const MISSING_CHECK_OUT: DayChanges = {
  modifiers: [DayModifier.MISSING_CHECK_OUT],
  actual: punches("09:28", null),
};

const request = (changes: Partial<NonNullable<CalendarDay["request"]>>): CalendarDay["request"] => ({
  id: "request-1",
  hasCheckIn: false,
  hasCheckOut: true,
  checkIn: null,
  checkOut: "18:40",
  kind: DayRequestKind.CHECK_OUT,
  status: DayRequestStatus.PENDING,
  stage: "Reporting manager",
  ...changes,
});

export const CHECK_OUT_PENDING: DayChanges = {
  modifiers: [DayModifier.REQUEST_PENDING],
  actual: punches("09:31", null),
  request: request({}),
};

export const BOTH_TIMES_PENDING: DayChanges = {
  ...ABSENT,
  modifiers: [DayModifier.REQUEST_PENDING],
  request: request({ kind: DayRequestKind.BOTH, hasCheckIn: true, checkIn: "09:30" }),
};

export const REQUEST_REJECTED: DayChanges = {
  ...ABSENT,
  modifiers: [DayModifier.REQUEST_REJECTED],
  request: request({ status: DayRequestStatus.REJECTED, stage: null }),
};

export const REGULARISED: DayChanges = {
  modifiers: [DayModifier.REGULARIZED],
  request: request({ status: DayRequestStatus.APPROVED, stage: null }),
};

export const ORDINARY_DAYS: MonthChanges = {
  "2026-11-03": late("09:51", 11),
  "2026-11-04": { modifiers: [DayModifier.EARLY_IN], actual: punches("08:55", "18:32") },
  "2026-11-05": ABSENT,
  "2026-11-06": REGULARISED,
  "2026-11-10": HOLIDAY,
  "2026-11-11": { modifiers: [DayModifier.REMOTE], workMode: "Remote" },
  "2026-11-12": late("10:12", 32),
  "2026-11-13": MISSING_CHECK_OUT,
  "2026-11-14": { ...DAY_OFF, status: DayStatus.PRESENT, modifiers: [DayModifier.WORKED_ON_OFF_DAY], actual: punches("10:00", "14:10"), workMode: "Office" },
  "2026-11-17": CASUAL_LEAVE,
  "2026-11-18": late("11:05", 85),
  "2026-11-19": CHECK_OUT_PENDING,
  "2026-11-20": HALF_DAY,
  "2026-11-24": { modifiers: [DayModifier.ON_SITE], workMode: "On-site" },
  [TODAY]: { modifiers: [DayModifier.IN_PROGRESS], actual: punches("09:26", null) },
};

const statusOf = (date: string): DayStatus => {
  if ([0, 6].includes(dayjs(date).day())) return DayStatus.WEEKLY_OFF;
  return date > TODAY ? DayStatus.FUTURE : DayStatus.PRESENT;
};

const calendarDay = (date: string, month: string, changes: DayChanges = {}): CalendarDay => {
  const status = statusOf(date);
  const isWorked = status === DayStatus.PRESENT;
  return {
    date,
    inMonth: date.startsWith(month),
    status,
    modifiers: [],
    actual: isWorked ? punches("09:27", "18:34") : NO_PUNCHES,
    expected: SHIFT,
    workMode: isWorked ? "Office" : null,
    ...(date > TODAY ? { canRaiseCorrection: false, correctionRefusedReason: CorrectionRefusal.FUTURE } : { canRaiseCorrection: true }),
    ...changes,
  };
};

/** Stands in for `GET /attendance/calendar`. */
export function attendanceMonth(month: string, changes: MonthChanges = ORDINARY_DAYS): AttendanceCalendarResponse {
  const days = monthWeeks(month).flat().map((date) => calendarDay(date, month, changes[date]));
  const inMonth = days.filter((day) => day.inMonth);
  const counts = new Map<LegendKey, number>();
  inMonth.flatMap((day) => [day.status, ...day.modifiers]).forEach((key) => counts.set(key, (counts.get(key) ?? 0) + 1));
  const countOf = (key: LegendKey) => counts.get(key) ?? 0;

  return {
    month,
    timezone: "Asia/Kolkata",
    employeeId: "employee-1",
    days,
    legend: [...counts].map(([key, count]) => ({ key, count, label: key })),
    summary: {
      present: countOf(DayStatus.PRESENT),
      leave: countOf(DayStatus.LEAVE),
      absent: countOf(DayStatus.ABSENT),
      late: countOf(DayModifier.LATE_IN),
      missingPunch: countOf(DayModifier.MISSING_CHECK_IN) + countOf(DayModifier.MISSING_CHECK_OUT),
      pending: countOf(DayModifier.REQUEST_PENDING),
      workedOffDays: countOf(DayModifier.WORKED_ON_OFF_DAY),
      holidays: countOf(DayStatus.HOLIDAY),
      weeklyOffs: countOf(DayStatus.WEEKLY_OFF),
      minutesWorked: inMonth.reduce((total, day) => total + (day.actual.minutesWorked ?? 0), 0),
    },
  };
}
