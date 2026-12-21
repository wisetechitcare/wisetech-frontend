import dayjs from "dayjs";
import type { CSSProperties } from "react";

import { structuralDayKind, StructuralDayKind } from "@/app/modules/common/components/ui/tw/calendarDayTones";
import {
  type AttendanceAppearance, legendPaintOf,
} from "@/app/pages/employee/attendance/personal/views/overview/employee-attendance-calendar/attendance-day";
import { toWireDate } from "@/utils/dateFormats";
import { isNonWorkingWeekday, type WorkingDaysMap } from "@/utils/workingDays";
import type { IsoDate } from "@/ds/lib/iso-date";
import { DayStatus } from "@/types/attendance/attendance-calendar";
import { type LeaveTypeColorConfig, resolveLeaveTypeColor, SANDWICH_DAY } from "@/utils/leaveTypeColors";

/** Both ends are included. The same day twice is a single day. */
export interface LeaveSelection {
  from: IsoDate | null;
  to: IsoDate | null;
}

export interface LeaveRules {
  today: IsoDate;
  /** 1 April of the current fiscal year: leave cannot be backdated past it. Null when a saved request is reviewed. */
  fiscalYearStart: IsoDate | null;
  dateOfJoining?: IsoDate | null;
  /** Checked in and out today, so no day is left to take. */
  isTodayWorked?: boolean;
  /** Checked in today, so only the second half is left to take. */
  isTodayCheckedIn?: boolean;
  /** Days covered by the employee's other requests. Leave out the request being edited. */
  blockedDates?: ReadonlySet<IsoDate>;
  /** What each selected day is booked as: the allocation preview, or the saved request. */
  leaveByDate?: ReadonlyMap<IsoDate, { leaveType: string; isPaid: boolean }>;
  /** The server's sandwich preview. */
  sandwichDates?: ReadonlySet<IsoDate>;
  /** The name of the holiday on each date. */
  holidays?: ReadonlyMap<IsoDate, string>;
  /** `parseWorkingDays(branch.workingAndOffDays)`. Without it Saturday and Sunday are off. */
  workingAndOffDays?: WorkingDaysMap;
}

export enum Weekday {
  SUNDAY = 0,
  MONDAY = 1,
}

export const isRange = ({ from, to }: LeaveSelection) => !!from && !!to && to !== from;

/** The first pick is a single day, the second makes it a range (or clears it), the third starts again. */
export function pickDate(selection: LeaveSelection, date: IsoDate): LeaveSelection {
  const { from } = selection;
  if (!from || isRange(selection)) return { from: date, to: date };
  if (date === from) return { from: null, to: null };
  return date < from ? { from: date, to: from } : { from, to: date };
}

export const isWithin = (date: IsoDate, { from, to }: LeaveSelection) => !!from && date >= from && date <= (to ?? from);

export const conflictsOf = (selection: LeaveSelection, { blockedDates }: LeaveRules) =>
  [...(blockedDates ?? [])].filter((date) => isWithin(date, selection)).sort();

export function unavailableReason(date: IsoDate, rules: LeaveRules): string | null {
  if (rules.dateOfJoining && date < rules.dateOfJoining) return "Before joining date";
  if (rules.blockedDates?.has(date)) return "Already have a leave here";
  if (rules.isTodayWorked && date === rules.today) return "Already checked in and out today — nothing left to take as leave";
  if (rules.fiscalYearStart && date < rules.fiscalYearStart) return "Backdating is limited to this financial year";
  return null;
}

export const offDayKind = (date: IsoDate, { holidays, workingAndOffDays }: LeaveRules) =>
  structuralDayKind(date, {
    isHoliday: !!holidays?.has(date),
    isOffDay: isNonWorkingWeekday(dayjs(date).toDate(), workingAndOffDays),
  });

/** Every kind of day off looks the same, as in the attendance calendar. */
export function offDayTone(date: IsoDate, rules: LeaveRules, appearance: AttendanceAppearance): string | null {
  if (rules.blockedDates?.has(date) || !offDayKind(date, rules)) return null;
  return legendPaintOf(DayStatus.WEEKLY_OFF, appearance).tone;
}

export const CHARGED_TONE = "var(--primary)";
export const INVALID_TONE = "var(--destructive)";
export const CHARGED_LABEL = "Charged";
export const SANDWICH_LABEL = "Sandwich · Unpaid weekend/holiday";

/**
 * A picked day takes the colour of what it is booked as, from the Leave Types colours of Appearance Settings.
 * A day off that costs nothing has none: it keeps its Holiday look. A day not booked yet takes `unbookedTone`.
 */
export function rangeDayTone(
  date: IsoDate,
  rules: LeaveRules,
  leaveTypeColors: LeaveTypeColorConfig,
  unbookedTone: string = CHARGED_TONE,
): string | null {
  if (rules.sandwichDates?.has(date)) return resolveLeaveTypeColor(SANDWICH_DAY, leaveTypeColors);
  // A saved request books a whole span, days off included.
  if (offDayKind(date, rules)) return null;
  const leaveType = rules.leaveByDate?.get(date)?.leaveType;
  return leaveType ? resolveLeaveTypeColor(leaveType, leaveTypeColors) : unbookedTone;
}

/** A free day off inside a range carries on in the colour of the leave before it (or after it), so the ribbon never breaks. */
export function carriedTone(
  date: IsoDate,
  range: LeaveSelection,
  rules: LeaveRules,
  leaveTypeColors: LeaveTypeColorConfig,
  unbookedTone?: string,
): string | null {
  const end = range.to ?? range.from;
  const toneOf = (day: dayjs.Dayjs) => {
    const iso = toWireDate(day);
    return rules.sandwichDates?.has(iso) ? null : rangeDayTone(iso, rules, leaveTypeColors, unbookedTone);
  };
  for (let day = dayjs(date).subtract(1, "day"); range.from && !day.isBefore(range.from); day = day.subtract(1, "day")) {
    const tone = toneOf(day);
    if (tone) return tone;
  }
  for (let day = dayjs(date).add(1, "day"); end && !day.isAfter(end); day = day.add(1, "day")) {
    const tone = toneOf(day);
    if (tone) return tone;
  }
  return null;
}

export interface RangeLegendEntry {
  label: string;
  tone: string;
  isSandwich?: boolean;
}

export function rangeLegendOf(rules: LeaveRules, leaveTypeColors: LeaveTypeColorConfig): RangeLegendEntry[] {
  const leaveTypes = [...(rules.leaveByDate ?? [])]
    .filter(([date]) => !offDayKind(date, rules) && !rules.sandwichDates?.has(date))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, { leaveType }]) => leaveType);
  const entries: RangeLegendEntry[] = [...new Set(leaveTypes)].map((label) => ({ label, tone: resolveLeaveTypeColor(label, leaveTypeColors) }));
  if (!entries.length) entries.push({ label: CHARGED_LABEL, tone: CHARGED_TONE });
  if (rules.sandwichDates?.size) {
    entries.push({ label: SANDWICH_LABEL, tone: resolveLeaveTypeColor(SANDWICH_DAY, leaveTypeColors), isSandwich: true });
  }
  return entries;
}

// Not toneStyle: its ink mixes toward the page text in oklch, which turns yellow green and misses 4.5:1 on the tint.
export const rangeToneStyle = (tone: string) => ({
  "--tone": tone,
  "--tone-ink": `oklch(from ${tone} 0.4 min(c, 0.1) h)`,
  "--tone-ink-dark": `oklch(from ${tone} 0.85 min(c, 0.1) h)`,
}) as CSSProperties;

export const RANGE_TEXT = "text-(--tone-ink) dark:text-(--tone-ink-dark)";

function placeInSelection(date: IsoDate, selection: LeaveSelection): string | null {
  if (!isWithin(date, selection)) return null;
  if (!isRange(selection)) return "Selected";
  if (date === selection.from) return "Start date";
  return date === selection.to ? "End date" : "In range";
}

function offDayName(date: IsoDate, rules: LeaveRules, { labels }: AttendanceAppearance): string | null {
  const kind = offDayKind(date, rules);
  if (!kind) return null;
  if (kind === StructuralDayKind.HOLIDAY) return rules.holidays?.get(date) || "Public holiday";
  return kind === StructuralDayKind.TEAM_OFF ? labels.team_off : dayjs(date).format("dddd");
}

/** The tooltip and the accessible name say the same. */
export function describeLeaveDay(
  date: IsoDate, rules: LeaveRules, selection: LeaveSelection, appearance: AttendanceAppearance,
): string {
  const reason = unavailableReason(date, rules);
  const leaveType = rules.leaveByDate?.get(date)?.leaveType;
  const isSandwich = rules.sandwichDates?.has(date);
  const offDay = offDayName(date, rules, appearance);
  const facts = reason ? [reason] : [
    isSandwich ? "Sandwich — excluded from salary (not a leave-balance day)" : leaveType,
    offDay && (isSandwich || leaveType ? offDay : `${offDay} — not charged`),
    rules.isTodayCheckedIn && date === rules.today && "Checked in today — only the PM half can be taken",
    rules.fiscalYearStart && date < rules.today && "Backdated — late-apply penalty may apply",
  ];
  return [placeInSelection(date, selection), ...facts].filter(Boolean).join(" · ") || "Available";
}
