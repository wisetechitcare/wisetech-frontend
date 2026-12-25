import { describe, expect, it } from "vitest";

import { buildLeadProgress } from "./lead-progress";

const step = (label: string, value: number, isActive: boolean) => ({
  label,
  value,
  count: isActive ? 1 : 0,
  isActive,
  target: 1000,
});

describe("buildLeadProgress", () => {
  it("adds up the actual value, then forecasts from the last active step", () => {
    const points = buildLeadProgress([step("1", 100, true), step("2", 200, true), step("3", 0, false), step("4", 0, false)], 1000);

    // Running totals 100 and 300: the forecast adds their average, 200, per step.
    expect(points.map(({ actual }) => actual)).toEqual([100, 300, null, null]);
    expect(points.map(({ forecast }) => forecast)).toEqual([null, 300, 500, 700]);
    expect(points.map(({ requiredPace }) => requiredPace)).toEqual([225, 233.33, 250, 300]);
    expect(points.map(({ gap }) => gap)).toEqual([-900, -700, -700, -700]);
    expect(points.map(({ count }) => count)).toEqual([1, 2, 2, 2]);
  });

  it("has no forecast without any activity, and no pace once the goal is met", () => {
    expect(buildLeadProgress([step("1", 0, false)], 1000)[0]).toMatchObject({ actual: null, forecast: null, requiredPace: 1000 });
    expect(buildLeadProgress([step("1", 1500, true)], 1000)[0]).toMatchObject({ requiredPace: 0, gap: 500 });
  });
});
