import { describe, expect, it } from "vitest";

import { daysLeftLabel, restoreWindowOf } from "./meeting-archive";

const ARCHIVED = "2026-12-01T10:00:00Z";
const PURGE = "2026-12-31T10:00:00Z";

describe("restoreWindowOf", () => {
  it("is full on the day it was archived", () => {
    expect(restoreWindowOf(ARCHIVED, PURGE, ARCHIVED)).toMatchObject({ daysLeft: 30, remaining: 1, isUrgent: false });
  });

  it("turns urgent in the last days", () => {
    expect(restoreWindowOf(ARCHIVED, PURGE, "2026-12-27T10:00:00Z")).toMatchObject({ daysLeft: 4, isUrgent: true });
  });

  it("never goes below empty once the purge date passed", () => {
    expect(restoreWindowOf(ARCHIVED, PURGE, "2027-01-05T10:00:00Z")).toMatchObject({ daysLeft: 0, remaining: 0 });
  });
});

describe("daysLeftLabel", () => {
  it("says what happens on the last day", () => {
    expect(daysLeftLabel(0)).toBe("Last day to restore");
    expect(daysLeftLabel(1)).toBe("1 day left");
    expect(daysLeftLabel(12)).toBe("12 days left");
  });
});
