import { describe, expect, it } from "vitest";

import { dayMarks, describeDay, hasTimesToShow, legendPaintOf, matchesFilter, paintOf } from "./attendance-day";
import { attendanceMonth, DAY_OFF, HALF_DAY, HOLIDAY, late, MONTH, REGULARISED } from "./employee-attendance-calendar.fixtures";
import { resolveCalendarAppearance } from "@/app/pages/employee/attendance/personal/views/overview/calendar/appearance";
import { type CalendarDay, DayModifier, DayStatus } from "@/types/attendance/attendance-calendar";
import { HourCycle } from "@/ds/lib/iso-time";

const APPEARANCE = resolveCalendarAppearance(null);
const WEDNESDAY = "2026-11-25";

const day = (changes: Partial<CalendarDay> = {}, date = WEDNESDAY): CalendarDay => {
  const found = attendanceMonth(MONTH, { [date]: changes }).days.find((candidate) => candidate.date === date);
  if (!found) throw new Error(`${date} is not in ${MONTH}`);
  return found;
};

describe("paintOf", () => {
  const { colors } = APPEARANCE;

  it("fills a worked day in the colour of present", () => {
    expect(paintOf(day(), APPEARANCE)).toMatchObject({ tone: colors.present, fill: "solid" });
  });

  it("splits a half day between the colours of leave and present, whatever the half day colour is set to", () => {
    const appearance = { ...APPEARANCE, colors: { ...colors, half_day: "#123456" } };
    const halfDay = { tone: colors.leave, secondTone: colors.present, fill: "split" };
    expect(paintOf(day(HALF_DAY), appearance)).toEqual(halfDay);
    expect(legendPaintOf(DayStatus.HALF_DAY, appearance)).toEqual(halfDay);
  });

  it("draws a holiday, a weekend and a weekly off like a Sunday, in the calendar and in the legend", () => {
    const sunday = paintOf(day(DAY_OFF, "2026-11-22"), APPEARANCE);
    expect(sunday).toEqual({ tone: expect.stringContaining(colors.sunday), fill: "tint" });
    expect(paintOf(day(DAY_OFF, "2026-11-21"), APPEARANCE)).toEqual(sunday);
    expect(paintOf(day(DAY_OFF), APPEARANCE)).toEqual(sunday);
    expect(paintOf(day(HOLIDAY), APPEARANCE)).toEqual(sunday);
    expect(legendPaintOf(DayStatus.WEEKLY_OFF, APPEARANCE)).toEqual(sunday);
    expect(legendPaintOf(DayStatus.HOLIDAY, APPEARANCE)).toEqual(sunday);
  });

  it("outlines a day that is still open in the colour of what it waits for, and fills a regularised one in its own", () => {
    expect(paintOf(day({ status: DayStatus.ABSENT, modifiers: [DayModifier.REQUEST_PENDING] }), APPEARANCE)).toMatchObject({ tone: colors.request_pending, fill: "none", ring: "dashed" });
    expect(paintOf(day({ modifiers: [DayModifier.MISSING_CHECK_OUT] }), APPEARANCE)).toMatchObject({ tone: colors.missing_check_out, fill: "none", ring: "solid" });
    expect(legendPaintOf(DayModifier.MISSING_CHECK_OUT, APPEARANCE)).toMatchObject({ tone: colors.missing_check_out, fill: "none", ring: "solid" });
    expect(paintOf(day(REGULARISED), APPEARANCE)).toMatchObject({ tone: colors.regularized, fill: "solid" });
  });
});

describe("dayMarks", () => {
  it("gives every mark but currently working its own dot, and a later arrival a bigger one", () => {
    const marks = dayMarks(day({ modifiers: [DayModifier.LATE_IN, DayModifier.REMOTE, DayModifier.IN_PROGRESS] }), APPEARANCE);
    expect(marks.map(({ color }) => color)).toEqual([APPEARANCE.colors.late_in, APPEARANCE.colors.remote]);
    expect(dayMarks(day(late("11:05", 85)), APPEARANCE)[0].size).toBeGreaterThan(dayMarks(day(late("09:51", 11)), APPEARANCE)[0].size);
  });
});

describe("the legend and the words", () => {
  it("uses the configured colours and names", () => {
    const appearance = { colors: { ...APPEARANCE.colors, late_in: "#123456" }, labels: { ...APPEARANCE.labels, present: "In office" } };
    expect(legendPaintOf(DayModifier.LATE_IN, appearance)).toEqual({ tone: "#123456", fill: "solid" });
    expect(describeDay(day({ modifiers: [DayModifier.LATE_IN] }), appearance, HourCycle.TWENTY_FOUR))
      .toBe("25 November, In office, Late check-in, in 09:27, out 18:34");
  });

  it("matches the filter by state or by mark", () => {
    const lateDay = day({ modifiers: [DayModifier.LATE_IN] });
    expect(matchesFilter(lateDay, [DayStatus.ABSENT, DayModifier.LATE_IN])).toBe(true);
    expect(matchesFilter(lateDay, [DayStatus.PRESENT])).toBe(true);
    expect(matchesFilter(lateDay, [DayStatus.ABSENT])).toBe(false);
  });

  it("leaves the times out only on a day off with no punch", () => {
    expect(hasTimesToShow(day(DAY_OFF))).toBe(false);
    expect(hasTimesToShow(day({ status: DayStatus.ABSENT, actual: { checkIn: null, checkOut: null, minutesWorked: null } }))).toBe(true);
    expect(hasTimesToShow(day({ status: DayStatus.HOLIDAY }))).toBe(true);
  });
});
