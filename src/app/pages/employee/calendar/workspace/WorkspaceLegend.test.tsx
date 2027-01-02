// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { matchesLegendKey, WorkspaceLegend } from "./WorkspaceLegend";

import { SHOW_BIRTHDAYS_EXTERNAL, SHOW_WEEKENDS_ON_CALENDAR } from "@/constants/configurations-key";
import type { SavedAppearance } from "@/lib/utils/calendar/appearance-setting";
import { buildEventConfig } from "@/lib/utils/calendar/workspace-event-config";

const legendNames = (saved: Record<string, SavedAppearance> = {}, hidden: string[] = []) => {
  render(<WorkspaceLegend config={buildEventConfig(saved)} hiddenCats={new Set(hidden)} value={[]} onValueChange={vi.fn()} />);
  return screen.getAllByRole("button").map((entry) => entry.textContent);
};

afterEach(cleanup);

describe("WorkspaceLegend", () => {
  it("lists what Calendar → Configure shows by default", () => {
    expect(legendNames()).toEqual([
      "Meetings",
      "Birthdays",
      "Work Anniversaries",
      "Marriage Anniversaries",
      "Public Holidays",
    ]);
  });

  it("follows Configure, and drops what Show on Calendar hides", () => {
    const names = legendNames({ [SHOW_BIRTHDAYS_EXTERNAL]: { enabled: true }, [SHOW_WEEKENDS_ON_CALENDAR]: { enabled: true } }, ["meeting"]);

    expect(names).toContain("Birthdays · External contacts");
    expect(names).toContain("Weekly Offs");
    expect(names).not.toContain("Meetings");
  });

  it("a weekend pick covers both days, a person pick only its audience", () => {
    expect(matchesLegendKey("weekend:sunday", ["weekend"])).toBe(true);
    expect(matchesLegendKey("birthday:active", ["birthday:external"])).toBe(false);
    expect(matchesLegendKey("holiday", [])).toBe(true);
  });

  it("several picks show the events of any of them", () => {
    expect(matchesLegendKey("holiday", ["meeting", "holiday"])).toBe(true);
    expect(matchesLegendKey("weekend:sunday", ["meeting", "holiday"])).toBe(false);
  });
});
