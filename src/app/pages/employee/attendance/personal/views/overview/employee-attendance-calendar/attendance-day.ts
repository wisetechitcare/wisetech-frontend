import dayjs from "dayjs";
import type { CSSProperties } from "react";

import { correctionContextFromDay, nothingLeftToRaise } from "@/app/modules/common/components/attendance/attendanceRequest";
import type { resolveCalendarAppearance } from "@/app/pages/employee/attendance/personal/views/overview/calendar/appearance";
import {
  type DayVisual, FillMode, lateBandOf, legendLabel, resolveDayVisual, resolveLegendVisual, RingMode,
} from "@/app/pages/employee/attendance/personal/views/overview/calendar/dayTokens";
import {
  type CalendarDay, DayModifier, DayStatus, LeaveSession, type LegendKey,
} from "@/types/attendance/attendance-calendar";
import type { HourCycle } from "@/ds/lib/iso-time";
import { CLOCK_FORMAT } from "@/lib/constants/common";
import { formatVerdictMinutes } from "@/utils/attendanceVerdicts";

export type AttendanceAppearance = ReturnType<typeof resolveCalendarAppearance>;

export interface DayPaint {
  tone: string;
  /** The present half of a half day. */
  secondTone?: string;
  fill: FillMode;
  /** An unresolved day: an outline in place of the fill. */
  ring?: RingMode;
}

const BLANK_STATUSES: DayStatus[] = [DayStatus.FUTURE, DayStatus.NOT_EMPLOYED];
const OFF_STATUSES: LegendKey[] = [DayStatus.HOLIDAY, DayStatus.WEEKLY_OFF];
const NON_WORKING_STATUSES: LegendKey[] = [...BLANK_STATUSES, ...OFF_STATUSES, DayStatus.LEAVE];

export const isBlankDay = (day: CalendarDay) => BLANK_STATUSES.includes(day.status) && day.modifiers.length === 0;

export const hasTimesToShow = ({ actual, request, status }: CalendarDay) =>
  Boolean(actual.checkIn || actual.checkOut || request) || !NON_WORKING_STATUSES.includes(status);

export const hasTimeToCorrect = (day: CalendarDay) =>
  Boolean(day.canRaiseCorrection) && !nothingLeftToRaise(correctionContextFromDay(day));

/** Every kind of day off looks the same: the colour set for Sunday, darker and stronger. */
const dayOffPaint = ({ colors }: AttendanceAppearance): DayPaint => ({
  tone: `oklch(from ${colors.sunday} calc(l - 0.1) calc(c + 0.07) h)`,
  fill: FillMode.TINT,
});

/** The first half of a half day always has the colour of leave. */
const dayColorsOf = ({ colors }: AttendanceAppearance) => ({ ...colors, half_day: colors.leave });

const toPaint = ({ trio, splitWith, fill, ring }: DayVisual): DayPaint => ({
  tone: trio.c,
  secondTone: splitWith?.c,
  fill,
  ...(ring !== RingMode.NONE && { ring }),
});

export function legendPaintOf(key: LegendKey, appearance: AttendanceAppearance): DayPaint {
  if (OFF_STATUSES.includes(key)) return dayOffPaint(appearance);
  const colors = dayColorsOf(appearance);
  const visual = resolveLegendVisual(key, colors, colors);
  const [dot] = visual.dots;
  return dot ? { tone: dot.trio.c, fill: FillMode.SOLID } : toPaint(visual);
}

/** Currently working has no dot: the green ring shows it. */
export const dayMarks = (day: CalendarDay, { colors }: AttendanceAppearance) =>
  resolveDayVisual(day.status, day.modifiers, colors, day.lateMark?.lateMinutes, colors).dots
    .filter(({ key }) => key !== DayModifier.IN_PROGRESS)
    .map(({ key, trio, size }) => ({ key, color: trio.c, size: size + 2 }));

export function paintOf(day: CalendarDay, appearance: AttendanceAppearance): DayPaint {
  if (OFF_STATUSES.includes(day.status)) return dayOffPaint(appearance);
  const colors = dayColorsOf(appearance);
  return toPaint(resolveDayVisual(day.status, day.modifiers, colors, null, colors));
}

export const paintStyle = ({ tone, secondTone }: DayPaint) => ({
  "--tone": tone,
  ...(secondTone && {
    backgroundImage: `linear-gradient(105deg, ${tone} 50%, ${secondTone} 50%)`,
    backgroundOrigin: "border-box",
  }),
}) as CSSProperties;

export const matchesFilter = (day: CalendarDay, keys: LegendKey[]) =>
  keys.includes(day.status) || day.modifiers.some((modifier) => keys.includes(modifier));

export const formatClock = (time: string, hourCycle: HourCycle) => dayjs(`2000-01-01T${time}`).format(CLOCK_FORMAT[hourCycle]);

export const lateText = ({ reason, lateMinutes }: NonNullable<CalendarDay["lateMark"]>) =>
  `${reason} · ${lateBandOf(lateMinutes).label.toLowerCase()}`;

export function leaveText({ type, fraction, session }: NonNullable<CalendarDay["leave"]>): string {
  if (fraction === 1) return `${type} · full day`;
  if (!session) return `${type} · half day`;
  return `${type} · half day (${session === LeaveSession.FIRST_HALF ? "1st half" : "2nd half"})`;
}

export function describeDay(day: CalendarDay, { labels }: AttendanceAppearance, hourCycle: HourCycle): string {
  const { actual, holiday, leave, modifiers, status } = day;
  return [
    dayjs(day.date).format("D MMMM"),
    legendLabel(status, labels),
    leave && `${leave.type}${leave.fraction === 0.5 ? ", half day" : ""}`,
    holiday?.name,
    ...modifiers.map((modifier) => legendLabel(modifier, labels)),
    actual.checkIn && `in ${formatClock(actual.checkIn, hourCycle)}`,
    actual.checkOut && `out ${formatClock(actual.checkOut, hourCycle)}`,
  ].filter(Boolean).join(", ");
}
