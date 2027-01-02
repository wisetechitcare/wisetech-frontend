import { describe, expect, test } from "vitest";

import { buildEventConfig, EVENT_SETTING_MODULES } from "./workspace-event-config";

describe("buildEventConfig", () => {
  test("shows colleagues, meetings and holidays until someone configures them", () => {
    const { people, weekends, meetings, holidays } = buildEventConfig({});

    expect(Object.values(people).map((kind) => [kind.active.enabled, kind.inactive.enabled, kind.external.enabled]))
      .toEqual([[true, false, false], [true, false, false], [true, false, false]]);
    expect([weekends.enabled, meetings.enabled, holidays.enabled]).toEqual([false, true, true]);
    expect(holidays.color).toBe("#1E3A8A");
  });

  test("every event kind has its default icon until one is picked", () => {
    const { people, weekends, meetings, holidays } = buildEventConfig({ showBirthdaysInternal: { icon: "lucide:star" } });

    expect([people.birthday.active.icon, people.birthday.external.icon, people.anniversary.active.icon, people.marriage.active.icon])
      .toEqual(["lucide:star", "lucide:gift", "lucide:medal", "lucide:heart"]);
    expect([weekends.icon, meetings.icon, holidays.icon]).toEqual(["lucide:tent-tree", "lucide:video", "lucide:party-popper"]);
  });

  test("a saved colour wins over the default", () => {
    expect(buildEventConfig({}).people.birthday.active.color).toBe("#AE4787");
    expect(buildEventConfig({}).people.anniversary.active.color).toBe("#6E5DC6");
    expect(buildEventConfig({ showBirthdaysInternal: { color: "#333333" } }).people.birthday.active.color).toBe("#333333");
  });

  test("rows saved before `enabled` existed keep their old switch", () => {
    const saved = { showBirthdaysInternal: { showBirthdaysInternal: false }, showBirthdaysExternal: { enabled: false, showBirthdaysExternal: true } };
    const { birthday } = buildEventConfig(saved).people;

    expect([birthday.active.enabled, birthday.external.enabled]).toEqual([false, false]);
  });

  test("weekends follow the old Saturday and Sunday switches until Weekends is saved", () => {
    expect(buildEventConfig({ showSundayOnCalendar: { enabled: true } }).weekends.enabled).toBe(true);
    expect(buildEventConfig({ showSundayOnCalendar: { enabled: true }, showWeekendsOnCalendar: { enabled: false } }).weekends.enabled)
      .toBe(false);
  });

  test("fetches each of the 14 modules once", () => {
    expect(new Set(EVENT_SETTING_MODULES).size).toBe(14);
    expect(EVENT_SETTING_MODULES).toHaveLength(14);
  });
});
