import dayjs from "dayjs";
import { describe, expect, test } from "vitest";

import {
  buildWorkspaceEvents,
  eventsOn,
  evMeta,
  evTimeOf,
  evType,
  overviewOf,
  relLabel,
  type EventAppearance,
  type WorkspaceEvent,
  type WorkspaceEventConfig,
  type WorkspaceEventSources,
  yearsToLoad,
} from "./workspace-events";
import { WorkspaceEventType } from "@/lib/constants/calendar/workspace-event-type";

const TODAY = dayjs("2026-06-15").startOf("day");

const on = (color: string, icon?: string): EventAppearance => ({ enabled: true, color, icon });
const off = (color: string): EventAppearance => ({ enabled: false, color });

const makeConfig = (overrides: Partial<WorkspaceEventConfig> = {}): WorkspaceEventConfig => ({
  people: {
    birthday: { active: on("#b1", "cake.svg"), inactive: on("#b2"), external: on("#b3") },
    anniversary: { active: on("#a1"), inactive: on("#a2"), external: on("#a3") },
    marriage: { active: on("#m1"), inactive: on("#m2"), external: on("#m3") },
  },
  weekends: { enabled: true, icon: "lucide:tent-tree" },
  meetings: on("#meet", "kt:video"),
  holidays: { enabled: true, icon: "lucide:party-popper" },
  ...overrides,
});

const makeSources = (overrides: Partial<WorkspaceEventSources> = {}): WorkspaceEventSources => ({
  years: [2026],
  publicHolidays: [],
  workingDays: {},
  calendarRows: [],
  users: [],
  employees: [],
  contacts: [],
  meetings: [],
  own: { name: "", avatar: null },
  ...overrides,
});

const build = (sources: Partial<WorkspaceEventSources>, config = makeConfig()) =>
  buildWorkspaceEvents(makeSources(sources), config, TODAY);

const filterKeys = (events: WorkspaceEvent[]) => events.map((e) => e.extendedProps?.filterKey);

describe("buildWorkspaceEvents — person dates", () => {
  const ROSTER = {
    users: [
      { id: "u1", firstName: "Asha", lastName: "Rao", dateOfBirth: "1990-08-20", isActive: true, avatar: "u1.png" },
      { id: "u2", firstName: "Ben", lastName: "Old", dateOfBirth: "1985-03-10", isActive: false },
      { id: "u3", firstName: "Cara", lastName: "Gone", dateOfBirth: "1992-12-01", isActive: true },
    ],
    employees: [{ users: { id: "u1", firstName: "Asha", lastName: "Rao", isActive: true }, avatar: "e1.png" }],
    contacts: [{ id: "c1", name: "Dev Client", dateOfBirth: "1980-07-04", profilePhoto: "c1.png" }],
  };

  test("splits birthdays into current, former and external", () => {
    const { calendarEvents } = build(ROSTER);

    expect(calendarEvents.map((e) => [e.title, e.start, e.extendedProps?.filterKey, e.color])).toEqual([
      ["Asha Rao's Birthday", "2026-08-20", "birthday:active", "#b1"],
      ["Ben Old's Birthday (Inactive Employee)", "2026-03-10", "birthday:inactive", "#b2"],
      // An active user with no employee record has left: filed as former.
      ["Cara Gone's Birthday (Inactive Employee)", "2026-12-01", "birthday:inactive", "#b2"],
      ["Dev Client's Birthday", "2026-07-04", "birthday:external", "#b3"],
    ]);
    expect(calendarEvents[0]).toMatchObject({
      allDay: true,
      extendedProps: { type: WorkspaceEventType.BIRTHDAY, icon: "cake.svg", user: { id: "u1", name: "Asha Rao", avatar: "e1.png" } },
    });
    expect(calendarEvents[3].extendedProps).toMatchObject({ type: WorkspaceEventType.CONTACT_BIRTHDAY, contact: ROSTER.contacts[0] });
  });

  test("drops an audience whose toggle is off", () => {
    const config = makeConfig();
    config.people.birthday.inactive = off("#b2");
    config.people.birthday.external = off("#b3");

    expect(filterKeys(build(ROSTER, config).calendarEvents)).toEqual(["birthday:active"]);
  });

  test("a birthday already past this year lands in the viewed year", () => {
    const { calendarEvents } = build({ ...ROSTER, years: [2027] });

    expect(calendarEvents.find((e) => e.extendedProps?.user?.id === "u2")?.start).toBe("2027-03-10");
  });

  test("drops anniversaries with less than one whole year behind them", () => {
    const employees = [
      { users: { id: "e-new", firstName: "New", lastName: "Joiner" }, dateOfJoining: "2026-01-10", anniversary: "2026-02-01" },
      { users: { id: "e-one", firstName: "One", lastName: "Year" }, dateOfJoining: "2025-09-01", anniversary: "2020-11-11" },
    ];
    const contacts = [
      { id: "c-new", name: "Fresh", anniversary: "2026-02-02" },
      { id: "c-old", name: "Long", anniversary: "2010-10-10" },
    ];

    const titles = build({ employees, contacts }).calendarEvents.map((e) => e.title);

    expect(titles).toEqual([
      "One Year's Work Anniversary",
      "Long's Anniversary",
      "One Year's Marriage Anniversary",
      "Long's Marriage Anniversary",
    ]);
  });

  test("files work and marriage anniversaries under their own legend rows", () => {
    const employees = [
      { users: { id: "e1", firstName: "A", lastName: "B", isActive: true }, dateOfJoining: "2020-07-01", anniversary: "2015-08-01" },
      { users: { id: "e2", firstName: "C", lastName: "D", isActive: false }, dateOfJoining: "2019-07-02", anniversary: "2014-08-02" },
    ];
    const contacts = [{ id: "c1", name: "E", anniversary: "2000-09-01" }];

    const events = build({ employees, contacts }).calendarEvents;

    expect(events.map((e) => [e.extendedProps?.type, e.extendedProps?.filterKey])).toEqual([
      [WorkspaceEventType.ANNIVERSARY, "anniversary:active"],
      [WorkspaceEventType.ANNIVERSARY, "anniversary:inactive"],
      [WorkspaceEventType.CONTACT_ANNIVERSARY, "anniversary:external"],
      [WorkspaceEventType.MARRIAGE_ANNIVERSARY, "marriage:active"],
      [WorkspaceEventType.MARRIAGE_ANNIVERSARY, "marriage:inactive"],
      [WorkspaceEventType.CONTACT_MARRIAGE_ANNIVERSARY, "marriage:external"],
    ]);
  });
});

describe("buildWorkspaceEvents — own dates", () => {
  const OWN = {
    userId: "me",
    name: "Me Self",
    avatar: "me.png",
    dateOfBirth: "1991-09-09",
    dateOfJoining: "2020-10-10",
    marriageDate: "2018-11-11",
  };

  test("shows the signed-in person's dates without the roster", () => {
    const events = build({ own: OWN }).calendarEvents;

    expect(events.map((e) => [e.title, e.start, e.extendedProps?.filterKey])).toEqual([
      ["Me Self's Birthday", "2026-09-09", "birthday:active"],
      ["Me Self's Work Anniversary", "2026-10-10", "anniversary:active"],
      ["Me Self's Marriage Anniversary", "2026-11-11", "marriage:active"],
    ]);
    expect(events[0].extendedProps?.user).toEqual({ id: "me", name: "Me Self", avatar: "me.png" });
  });

  test("does not repeat a date the roster already has", () => {
    const users = [{ id: "me", firstName: "Me", lastName: "Self", dateOfBirth: "1991-09-09", isActive: true }];
    const employees = [{ users: { id: "me", firstName: "Me", lastName: "Self" }, dateOfJoining: "2020-10-10" }];

    const events = build({ users, employees, own: OWN }).calendarEvents;

    expect(events.filter((e) => e.extendedProps?.user?.id === "me").map((e) => e.extendedProps?.filterKey)).toEqual([
      "birthday:active",
      "anniversary:active",
      "marriage:active",
    ]);
  });

  test("needs an id and a name", () => {
    expect(build({ own: { ...OWN, name: "" } }).calendarEvents).toEqual([]);
    expect(build({ own: { ...OWN, userId: undefined } }).calendarEvents).toEqual([]);
  });
});

describe("buildWorkspaceEvents — holidays and weekly offs", () => {
  test("files holiday rows named after a weekend day as weekly offs", () => {
    const publicHolidays = [
      { holiday: { name: "Diwali" }, from: "10:00", to: "14:00", colorCode: "#f00", date: "2026-11-08" },
      { holiday: { name: " Saturday " }, date: "2026-01-03" },
      { holiday: { name: "Sunday" }, date: "2026-01-04" },
    ];

    const { holidays } = build({ publicHolidays });

    expect(holidays.map((h) => [h.title, h.color, h.extendedProps?.type, h.extendedProps?.filterKey])).toEqual([
      ["Diwali (10:00 - 14:00)", "#f00", WorkspaceEventType.HOLIDAY, "holiday"],
      [" Saturday ", "#1E3A8A", WorkspaceEventType.WEEKEND, "weekend:saturday"],
      ["Sunday", "#1E3A8A", WorkspaceEventType.WEEKEND, "weekend:sunday"],
    ]);
    // Each row carries the icon for its day's corner.
    expect(holidays.map((h) => h.extendedProps?.icon)).toEqual(["lucide:party-popper", "lucide:tent-tree", "lucide:tent-tree"]);
  });

  test("the configured holiday colour wins over each holiday's own", () => {
    const publicHolidays = [{ holiday: { name: "Holi" }, from: "09:00", colorCode: "#f00", date: "2026-03-04" }];

    const [holi] = build({ publicHolidays }, makeConfig({ holidays: { enabled: true, color: "#0f0", icon: "lucide:party-popper" } })).holidays;

    expect([holi.title, holi.color]).toEqual(["Holi (from 09:00)", "#0f0"]);
  });

  test("marks every off Saturday of the branch week and none of its working Sundays", () => {
    const { holidays } = build({ workingDays: { saturday: "0", sunday: "1" } });

    expect(holidays).toHaveLength(52);
    expect(holidays.every((h) => dayjs(h.date).day() === 6 && h.extendedProps?.filterKey === "weekend:saturday")).toBe(true);
    expect(holidays[0]).toMatchObject({ title: "Saturday", date: "2026-01-03", allDay: true, extendedProps: { icon: "lucide:tent-tree" } });
  });

  test("a weekly off on 31 December counts", () => {
    const { holidays } = build({ years: [2022], workingDays: { saturday: "0" } });

    expect(holidays.at(-1)?.date).toBe("2022-12-31");
  });

  test("the week around New Year gets the dates of both years, each once", () => {
    const { holidays, calendarEvents } = build({
      years: [2026, 2027],
      workingDays: { sunday: "0" },
      users: [
        { id: "u1", firstName: "Asha", lastName: "Rao", dateOfBirth: "1990-12-30", isActive: true },
        { id: "u2", firstName: "Ben", lastName: "Old", dateOfBirth: "1985-01-02", isActive: true },
      ],
    });

    expect(calendarEvents.filter((e) => ["2026-12-30", "2027-01-02"].includes(e.start as string)).map((e) => e.title))
      .toEqual(["Asha Rao's Birthday (Inactive Employee)", "Ben Old's Birthday (Inactive Employee)"]);
    expect(holidays.map((h) => h.date)).toEqual(expect.arrayContaining(["2026-12-27", "2027-01-03"]));
  });

  test("no rows when holidays and weekly offs are switched off", () => {
    const config = makeConfig({ holidays: { enabled: false, icon: "lucide:party-popper" }, weekends: { enabled: false, icon: "lucide:tent-tree" } });

    const { holidays } = build(
      { publicHolidays: [{ holiday: { name: "Diwali" }, date: "2026-11-08" }], workingDays: { saturday: "0", sunday: "0" } },
      config,
    );

    expect(holidays).toEqual([]);
  });
});

describe("buildWorkspaceEvents — order and meetings", () => {
  test("keeps the page's list order", () => {
    const events = build({
      calendarRows: [{ eventName: "Offsite", startDate: "2026-07-01T09:00:00", endDate: "2026-07-01T17:00:00" }],
      users: [{ id: "u1", firstName: "A", lastName: "B", dateOfBirth: "1990-08-20", isActive: true }],
      employees: [{ users: { id: "u1", firstName: "A", lastName: "B" }, dateOfJoining: "2020-07-01", anniversary: "2015-08-01" }],
      contacts: [{ id: "c1", name: "C", dateOfBirth: "1980-07-04", anniversary: "2000-09-01" }],
      meetings: [{ id: "m-1", title: "Standup", startDate: "2026-06-16T10:00:00", endDate: "2026-06-16T10:15:00" }],
    }).calendarEvents;

    expect(events.map((e) => e.extendedProps?.type ?? e.title)).toEqual([
      "Offsite",
      WorkspaceEventType.BIRTHDAY,
      WorkspaceEventType.CONTACT_BIRTHDAY,
      WorkspaceEventType.ANNIVERSARY,
      WorkspaceEventType.CONTACT_ANNIVERSARY,
      WorkspaceEventType.MARRIAGE_ANNIVERSARY,
      WorkspaceEventType.CONTACT_MARRIAGE_ANNIVERSARY,
      WorkspaceEventType.MEETING,
    ]);
    expect(events[0]).toEqual({
      title: "Offsite",
      start: dayjs("2026-07-01T09:00:00").format(),
      end: dayjs("2026-07-01T17:00:00").format(),
      color: "#1E3A8A",
    });
    expect(events[7]).toMatchObject({
      title: "Standup",
      color: "#meet",
      extendedProps: { type: WorkspaceEventType.MEETING, icon: "kt:video", meeting: { title: "Standup" } },
    });
    expect(events[7].extendedProps?.filterKey).toBeUndefined();
  });

  test("meetings switched off leave the list", () => {
    const meetings = [{ id: "m-1", title: "Standup", startDate: "2026-06-16T10:00:00", endDate: "2026-06-16T10:15:00" }];

    expect(build({ meetings }, makeConfig({ meetings: off("#meet") })).calendarEvents).toEqual([]);
  });
});

describe("event accessors", () => {
  test("type falls back to holiday for date rows and event for the rest", () => {
    expect(evType({ title: "Row", date: "2026-01-01" })).toBe(WorkspaceEventType.HOLIDAY);
    expect(evType({ title: "Row", start: "2026-01-01" })).toBe(WorkspaceEventType.EVENT);
    expect(evMeta({ title: "Row", start: "2026-01-01" }).label).toBe("Event");
  });

  test("all-day kinds and midnight starts have no clock time", () => {
    const birthday: WorkspaceEvent = {
      title: "B",
      start: "2026-06-15T10:00:00",
      extendedProps: { type: WorkspaceEventType.BIRTHDAY },
    };

    expect(evTimeOf(birthday)).toBe("");
    expect(evTimeOf({ title: "Row", start: "2026-06-15T00:00:00" })).toBe("");
    expect(evTimeOf({ title: "Row", start: "2026-06-15T10:30:00" })).not.toBe("");
  });

  test("a day's events list timed ones first, by time", () => {
    const events: WorkspaceEvent[] = [
      { title: "all-day", date: "2026-06-15" },
      { title: "late", start: "2026-06-15T11:00:00" },
      { title: "other day", start: "2026-06-16T09:00:00" },
      { title: "early", start: "2026-06-15T10:00:00" },
    ];

    expect(eventsOn(events, "2026-06-15").map((e) => e.title)).toEqual(["early", "late", "all-day"]);
  });

  test("relative labels", () => {
    expect(relLabel("2026-06-15", TODAY)).toBe("Today");
    expect(relLabel("2026-06-16", TODAY)).toBe("Tomorrow");
    expect(relLabel("2026-06-18", TODAY)).toBe("Thu");
    expect(relLabel("2026-07-01", TODAY)).toBe("Jul 1");
  });
});

describe("yearsToLoad", () => {
  const today = dayjs("2026-12-16");
  const days = (start: string, end: string) => yearsToLoad(new Date(`${start}T00:00`), new Date(`${end}T00:00`), today);

  test("December's Month view also shows the first days of January", () => {
    expect(days("2026-11-30", "2027-01-04")).toEqual([2026, 2027]);
  });

  test("a view that ends with the year stays in it", () => {
    expect(days("2026-12-31", "2027-01-01")).toEqual([2026]);
  });

  test("this year is always there, and no year on screen is skipped", () => {
    expect(days("2029-12-31", "2031-01-06")).toEqual([2026, 2029, 2030, 2031]);
  });
});

describe("overviewOf", () => {
  const overview = (years: number[]) => {
    const { holidays, calendarEvents } = build({
      years,
      publicHolidays: [
        { date: "2026-12-25", holiday: { name: "Christmas" } },
        { date: "2027-01-01", holiday: { name: "New Year" } },
      ],
    });
    return overviewOf([...holidays, ...calendarEvents], holidays, dayjs("2026-12-16"));
  };

  test("the numbers are about this month, also while another year is on screen", () => {
    expect(overview([2026, 2027])).toMatchObject({ monthCount: 1, weekCount: 0, workingDaysLeft: 11, nextHoliday: { title: "Christmas" } });
    expect(overview([2026, 2027])).toEqual(overview([2026]));
  });
});
