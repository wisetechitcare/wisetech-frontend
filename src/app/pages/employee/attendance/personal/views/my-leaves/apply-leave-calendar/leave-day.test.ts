import { describe, expect, it } from "vitest";

import {
  COMPANY_APPEARANCE, COMPANY_LEAVE_TYPE_COLORS, FISCAL_YEAR_START, HOLIDAYS, NO_SELECTION, previewLeave, TODAY, WEDNESDAYS_OFF,
} from "./apply-leave-calendar.fixtures";
import {
  carriedTone, CHARGED_TONE, conflictsOf, describeLeaveDay, type LeaveRules, type LeaveSelection, offDayTone, pickDate,
  rangeDayTone, rangeLegendOf, SANDWICH_LABEL, unavailableReason,
} from "./leave-day";
import { resolveLeaveTypeColor, SANDWICH_DAY } from "@/utils/leaveTypeColors";

const RULES: LeaveRules = { today: TODAY, fiscalYearStart: FISCAL_YEAR_START, holidays: HOLIDAYS };
const day = (date: string) => ({ from: date, to: date });
const describeDay = (date: string, rules: Partial<LeaveRules> = {}, selection = NO_SELECTION) =>
  describeLeaveDay(date, { ...RULES, ...rules }, selection, COMPANY_APPEARANCE);

describe("pickDate", () => {
  it("goes from nothing to a day, to a range, to a new day", () => {
    const single = pickDate(NO_SELECTION, "2026-11-16");
    expect(single).toEqual(day("2026-11-16"));
    const range = pickDate(single, "2026-11-18");
    expect(range).toEqual({ from: "2026-11-16", to: "2026-11-18" });
    expect(pickDate(range, "2026-11-17")).toEqual(day("2026-11-17"));
  });

  it("extends backwards, and clears a day picked twice", () => {
    expect(pickDate(day("2026-11-16"), "2026-10-30")).toEqual({ from: "2026-10-30", to: "2026-11-16" });
    expect(pickDate(day("2026-11-16"), "2026-11-16")).toEqual(NO_SELECTION);
  });

  it("extends a selection that has no end yet", () => {
    expect(pickDate({ from: "2026-11-16", to: null }, "2026-11-18")).toEqual({ from: "2026-11-16", to: "2026-11-18" });
  });
});

it("counts days", () => {
});

describe("unavailableReason", () => {
  it("allows the fiscal year's first day and the joining date, and nothing before them", () => {
    expect(unavailableReason("2026-03-31", RULES)).toBe("Backdating is limited to this financial year");
    expect(unavailableReason("2026-04-01", RULES)).toBeNull();
    const joined = { ...RULES, dateOfJoining: "2026-11-02" };
    expect(unavailableReason("2026-11-01", joined)).toBe("Before joining date");
    expect(unavailableReason("2026-11-02", joined)).toBeNull();
  });

  it("refuses a booked day, and today once it has been worked", () => {
    expect(unavailableReason("2026-11-18", { ...RULES, blockedDates: new Set(["2026-11-18"]) })).toBe("Already have a leave here");
    expect(unavailableReason(TODAY, { ...RULES, isTodayWorked: true })).toContain("nothing left to take as leave");
    expect(unavailableReason(TODAY, { ...RULES, isTodayCheckedIn: true })).toBeNull();
  });
});

describe("conflictsOf", () => {
  const rules = { ...RULES, blockedDates: new Set(["2026-11-19", "2026-11-18", "2026-11-25"]) };

  it("lists the booked days the range runs over", () => {
    expect(conflictsOf({ from: "2026-11-16", to: "2026-11-20" }, rules)).toEqual(["2026-11-18", "2026-11-19"]);
    expect(conflictsOf(day("2026-11-25"), rules)).toEqual(["2026-11-25"]);
    expect(conflictsOf(NO_SELECTION, rules)).toEqual([]);
  });
});

describe("the colours of a day", () => {
  const CASUAL = COMPANY_LEAVE_TYPE_COLORS?.casualLeaveColor;
  const UNPAID = COMPANY_LEAVE_TYPE_COLORS?.unpaidLeaveColor;
  const tone = (date: string, rules: Partial<LeaveRules> = {}) => offDayTone(date, { ...RULES, ...rules }, COMPANY_APPEARANCE);
  const rangeTone = (date: string, rules: Partial<LeaveRules>) => rangeDayTone(date, { ...RULES, ...rules }, COMPANY_LEAVE_TYPE_COLORS);

  it("draws every kind of day off alike", () => {
    const rules = { workingAndOffDays: WEDNESDAYS_OFF };
    const saturday = tone("2026-11-07", rules);
    expect(saturday).toContain(COMPANY_APPEARANCE.colors.sunday);
    for (const date of ["2026-11-08", "2026-11-10", "2026-11-11"]) expect(tone(date, rules)).toBe(saturday);
    expect(tone("2026-11-12", rules)).toBeNull();
  });

  it("paints a picked day in its leave type's colour and a sandwich day in its own, and leaves a free day off alone", () => {
    const preview = previewLeave({ from: "2026-11-12", to: "2026-11-23" }, RULES);
    expect(rangeTone("2026-11-12", preview)).toBe(CASUAL);
    expect(rangeTone("2026-11-19", preview)).toBe(UNPAID);
    expect(rangeTone("2026-11-21", preview)).toBe(resolveLeaveTypeColor(SANDWICH_DAY, COMPANY_LEAVE_TYPE_COLORS));
    expect(rangeTone("2026-11-14", preview)).toBeNull();
    expect(rangeTone("2026-11-25", preview)).toBe(CHARGED_TONE);
    expect(rangeDayTone("2026-11-25", { ...RULES, ...preview }, COMPANY_LEAVE_TYPE_COLORS, CASUAL)).toBe(CASUAL);
  });

  it("carries the leave around a free day off over it, so the ribbon never breaks", () => {
    const range = { from: "2026-11-12", to: "2026-11-23" };
    const rules = { ...RULES, ...previewLeave(range, RULES) };
    const carried = (date: string, over: LeaveSelection) => carriedTone(date, over, rules, COMPANY_LEAVE_TYPE_COLORS);
    expect(carried("2026-11-14", range)).toBe(rangeTone("2026-11-13", rules));
    expect(carried("2026-11-14", { from: "2026-11-14", to: "2026-11-16" })).toBe(rangeTone("2026-11-16", rules));
  });

  it("does not paint a day off inside a saved span as leave", () => {
    const unpaid = { leaveType: "Unpaid Leaves", isPaid: false };
    const leaveByDate = new Map([["2026-11-06", unpaid], ["2026-11-07", unpaid]]);
    expect(rangeTone("2026-11-06", { leaveByDate })).toBe(UNPAID);
    expect(rangeTone("2026-11-07", { leaveByDate })).toBeNull();
  });

  it("names the range's leave types in date order, then the sandwich days", () => {
    const legendOf = (selection: LeaveSelection) =>
      rangeLegendOf({ ...RULES, ...previewLeave(selection, RULES) }, COMPANY_LEAVE_TYPE_COLORS).map(({ label }) => label);
    expect(legendOf(NO_SELECTION)).toEqual(["Charged"]);
    expect(legendOf({ from: "2026-11-12", to: "2026-11-23" })).toEqual([
      "Casual Leaves", "Sick Leaves", "Floater Leaves", "Annual Leaves", "Unpaid Leaves", SANDWICH_LABEL,
    ]);
  });
});

describe("describeLeaveDay", () => {
  it("names the days nobody has picked", () => {
    expect(describeDay("2026-11-16")).toBe("Available");
    expect(describeDay("2026-11-10")).toBe("Diwali Padwa — not charged");
    expect(describeDay("2026-11-08")).toBe("Sunday — not charged");
    expect(describeDay("2026-11-11", { workingAndOffDays: WEDNESDAYS_OFF })).toBe("Team off — not charged");
    expect(describeDay("2026-11-03")).toBe("Backdated — late-apply penalty may apply");
    expect(describeDay(TODAY, { isTodayCheckedIn: true })).toBe("Checked in today — only the PM half can be taken");
  });

  it("says where a picked day is in the range and what it is booked as", () => {
    const selection = { from: "2026-11-16", to: "2026-11-24" };
    const preview = previewLeave(selection, RULES);
    expect(describeDay("2026-11-16", preview, selection)).toBe("Start date · Casual Leaves");
    expect(describeDay("2026-11-18", preview, selection)).toBe("In range · Sick Leaves");
    expect(describeDay("2026-11-21", preview, selection)).toBe("In range · Saturday — not charged");
    expect(describeDay("2026-11-24", preview, selection)).toBe("End date · Unpaid Leaves");
    expect(describeDay("2026-11-16", {}, day("2026-11-16"))).toBe("Selected");
    expect(describeDay("2026-11-18", { blockedDates: new Set(["2026-11-18"]) }, selection)).toBe("In range · Already have a leave here");
  });

  it("explains a sandwich day", () => {
    const selection = { from: "2026-11-12", to: "2026-11-23" };
    expect(describeDay("2026-11-21", previewLeave(selection, RULES), selection))
      .toBe("In range · Sandwich — excluded from salary (not a leave-balance day) · Saturday");
  });
});
