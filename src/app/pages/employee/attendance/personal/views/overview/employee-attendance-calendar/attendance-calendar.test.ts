import { describe, expect, it } from "vitest";

import { dayMarks, describeDay, hasTimesToShow, legendPaintOf, matchesFilter, paintOf } from "./attendance-day";
import { dayAfterKey, monthWeeks } from "./attendance-month";
import { attendanceMonth, DAY_OFF, HALF_DAY, HOLIDAY, late, MONTH, REGULARISED } from "./employee-attendance-calendar.fixtures";
import { resolveCalendarAppearance } from "@app/pages/employee/attendance/personal/views/overview/calendar/appearance";
import type { CalendarDay } from "@app/pages/employee/attendance/personal/views/overview/calendar/types";
import { HourCycle } from "@/ds/lib/iso-time";

const APPEARANCE = resolveCalendarAppearance(null);
const WEDNESDAY = "2026-11-25";

const day = (changes: Partial<CalendarDay> = {}, date = WEDNESDAY): CalendarDay => {
  const found = attendanceMonth(MONTH, { [date]: changes }).days.find((candidate) => candidate.date === date);
  if (!found) throw new Error(`${date} is not in ${MONTH}`);
  return found;
};

describe("monthWeeks", () => {
  it("starts on Monday and always has six weeks", () => {
    const weeks = monthWeeks(MONTH);
    expect(weeks).toHaveLength(6);
    expect(weeks[0]).toEqual([
      "2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29", "2026-10-30", "2026-10-31", "2026-11-01",
    ]);
    expect(weeks[5][6]).toBe("2026-12-06");
  });
});

describe("dayAfterKey", () => {
  it.each([
    ["ArrowLeft", false, "2026-11-24"],
    ["ArrowRight", false, "2026-11-26"],
    ["ArrowUp", false, "2026-11-18"],
    ["ArrowDown", false, "2026-12-02"],
    ["Home", false, "2026-11-23"],
    ["End", false, "2026-11-29"],
    ["PageUp", false, "2026-10-25"],
    ["PageDown", true, "2027-11-25"],
  ])("%s (shift %s) goes to %s", (key, isShift, expected) => {
    expect(dayAfterKey(WEDNESDAY, key, isShift)).toBe(expected);
  });

  it("stays on a real date when the next month is shorter, and leaves other keys alone", () => {
    expect(dayAfterKey("2027-01-31", "PageDown", false)).toBe("2027-02-28");
    expect(dayAfterKey(WEDNESDAY, "Enter", false)).toBeNull();
  });
});

describe("paintOf", () => {
  const { colors } = APPEARANCE;

  it("fills a worked day in the colour of present", () => {
    expect(paintOf(day(), APPEARANCE)).toMatchObject({ tone: colors.present, fill: "solid" });
  });

  it("splits a half day between the colours of leave and present, whatever the half day colour is set to", () => {
    const appearance = { ...APPEARANCE, colors: { ...colors, half_day: "#123456" } };
    const halfDay = { tone: colors.leave, secondTone: colors.present, fill: "split" };
    expect(paintOf(day(HALF_DAY), appearance)).toEqual(halfDay);
    expect(legendPaintOf("half_day", appearance)).toEqual(halfDay);
  });

  it("draws a holiday, a weekend and a weekly off like a Sunday, in the calendar and in the legend", () => {
    const sunday = paintOf(day(DAY_OFF, "2026-11-22"), APPEARANCE);
    expect(sunday).toEqual({ tone: expect.stringContaining(colors.sunday), fill: "tint" });
    expect(paintOf(day(DAY_OFF, "2026-11-21"), APPEARANCE)).toEqual(sunday);
    expect(paintOf(day(DAY_OFF), APPEARANCE)).toEqual(sunday);
    expect(paintOf(day(HOLIDAY), APPEARANCE)).toEqual(sunday);
    expect(legendPaintOf("weekly_off", APPEARANCE)).toEqual(sunday);
    expect(legendPaintOf("holiday", APPEARANCE)).toEqual(sunday);
  });

  it("fills a day that is still open in the colour of what it waits for, and a regularised one in its own", () => {
    expect(paintOf(day({ status: "absent", modifiers: ["request_pending"] }), APPEARANCE)).toMatchObject({ tone: colors.request_pending, fill: "solid" });
    expect(paintOf(day({ modifiers: ["missing_check_out"] }), APPEARANCE)).toMatchObject({ tone: colors.missing_check_out, fill: "solid" });
    expect(legendPaintOf("missing_check_out", APPEARANCE)).toMatchObject({ tone: colors.missing_check_out, fill: "solid" });
    expect(paintOf(day(REGULARISED), APPEARANCE)).toMatchObject({ tone: colors.regularized, fill: "solid" });
  });
});

describe("dayMarks", () => {
  it("gives every mark but currently working its own dot, and a later arrival a bigger one", () => {
    const marks = dayMarks(day({ modifiers: ["late_in", "remote", "in_progress"] }), APPEARANCE);
    expect(marks.map(({ color }) => color)).toEqual([APPEARANCE.colors.late_in, APPEARANCE.colors.remote]);
    expect(dayMarks(day(late("11:05", 85)), APPEARANCE)[0].size).toBeGreaterThan(dayMarks(day(late("09:51", 11)), APPEARANCE)[0].size);
  });
});

describe("the legend and the words", () => {
  it("uses the configured colours and names", () => {
    const appearance = { colors: { ...APPEARANCE.colors, late_in: "#123456" }, labels: { ...APPEARANCE.labels, present: "In office" } };
    expect(legendPaintOf("late_in", appearance)).toEqual({ tone: "#123456", fill: "solid" });
    expect(describeDay(day({ modifiers: ["late_in"] }), appearance, HourCycle.TWENTY_FOUR))
      .toBe("25 November, In office, Late check-in, in 09:27, out 18:34");
  });

  it("matches the filter by state or by mark", () => {
    const lateDay = day({ modifiers: ["late_in"] });
    expect(matchesFilter(lateDay, ["absent", "late_in"])).toBe(true);
    expect(matchesFilter(lateDay, ["present"])).toBe(true);
    expect(matchesFilter(lateDay, ["absent"])).toBe(false);
  });

  it("leaves the times out only on a day off with no punch", () => {
    expect(hasTimesToShow(day(DAY_OFF))).toBe(false);
    expect(hasTimesToShow(day({ status: "absent", actual: { checkIn: null, checkOut: null, minutesWorked: null } }))).toBe(true);
    expect(hasTimesToShow(day({ status: "holiday" }))).toBe(true);
  });
});
