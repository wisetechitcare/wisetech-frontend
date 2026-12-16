import { describe, expect, test } from "vitest";

import { buildEventConfig, EVENT_SETTING_MODULES } from "./workspace-event-config";

describe("buildEventConfig", () => {
  test("shows colleagues, meetings and holidays until someone configures them", () => {
    const { people, saturday, sunday, meetings, holidays } = buildEventConfig({});

    expect(Object.values(people).map((kind) => [kind.active.enabled, kind.inactive.enabled, kind.external.enabled]))
      .toEqual([[true, false, false], [true, false, false], [true, false, false]]);
    expect([saturday.enabled, sunday.enabled, meetings.enabled, holidays.enabled]).toEqual([false, false, true, true]);
    expect(holidays.color).toBeUndefined();
  });

  test("a saved colour wins over the company colour, which wins over the default", () => {
    const company = { birthdaysColor: "#111111", anniversariesColor: "#222222" };

    expect(buildEventConfig({}, company).people.birthday.active.color).toBe("#111111");
    expect(buildEventConfig({}, company).people.birthday.external.color).toBe("#0288d1");
    expect(buildEventConfig({ showBirthdaysInternal: { color: "#333333" } }, company).people.birthday.active.color).toBe("#333333");
  });

  test("rows saved before `enabled` existed keep their old switch", () => {
    const saved = { showBirthdaysInternal: { showBirthdaysInternal: false }, showBirthdaysExternal: { enabled: false, showBirthdaysExternal: true } };
    const { birthday } = buildEventConfig(saved).people;

    expect([birthday.active.enabled, birthday.external.enabled]).toEqual([false, false]);
  });

  test("fetches each of the 13 modules once", () => {
    expect(new Set(EVENT_SETTING_MODULES).size).toBe(13);
    expect(EVENT_SETTING_MODULES).toHaveLength(13);
  });
});
