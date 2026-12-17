import { describe, expect, it } from "vitest";

import { dayAfterKey, monthWeeks } from "./calendar-month";

const WEDNESDAY = "2026-11-25";

describe("monthWeeks", () => {
  it("starts on Monday and always has six weeks", () => {
    const weeks = monthWeeks("2026-11");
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
