// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { matchesLegendKey, WorkspaceLegend } from "./WorkspaceLegend";

import { SHOW_BIRTHDAYS_EXTERNAL, SHOW_WEEKENDS_ON_CALENDAR } from "@/constants/configurations-key";
import type { SavedAppearance } from "@/lib/utils/calendar/appearance-setting";
import { buildEventConfig } from "@/lib/utils/calendar/workspace-event-config";

const legendNames = (saved: Record<string, SavedAppearance> = {}, hidden: string[] = []) => {
  render(<WorkspaceLegend config={buildEventConfig(saved)} hiddenCats={new Set(hidden)} value={null} onValueChange={vi.fn()} />);
  return screen.getAllByRole("button").map((entry) => entry.getAttribute("aria-label"));
};

afterEach(cleanup);

describe("WorkspaceLegend", () => {
  it("lists what Calendar → Configure shows by default", () => {
    expect(legendNames()).toEqual([
      "Show only Meetings",
      "Show only Birthdays",
      "Show only Work Anniversaries",
      "Show only Marriage Anniversaries",
      "Show only Public Holidays",
    ]);
  });

  it("follows Configure, and drops what Show on Calendar hides", () => {
    const names = legendNames({ [SHOW_BIRTHDAYS_EXTERNAL]: { enabled: true }, [SHOW_WEEKENDS_ON_CALENDAR]: { enabled: true } }, ["meeting"]);

    expect(names).toContain("Show only Birthdays · External contacts");
    expect(names).toContain("Show only Weekly Offs");
    expect(names).not.toContain("Show only Meetings");
  });

  it("a weekend pick covers both days, a person pick only its audience", () => {
    expect(matchesLegendKey("weekend:sunday", "weekend")).toBe(true);
    expect(matchesLegendKey("birthday:active", "birthday:external")).toBe(false);
    expect(matchesLegendKey("holiday", null)).toBe(true);
  });
});
