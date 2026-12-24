import dayjs from "dayjs";

import {
  PersonAudience,
  PersonDateKind,
  ALL_DAY_EVENT_TYPES,
  WORKSPACE_EVENT_META,
  WorkspaceEventType,
  type WorkspaceEventMeta,
} from "@/lib/constants/calendar/workspace-event-type";
import { anniversaryDateOrNull } from "@/utils/anniversary";
import { getTimeTokens } from "@/utils/timeFormat";
import type { WorkingDaysMap } from "@/utils/workingDays";

export interface WorkspaceUser {
  id: string;
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string | null;
  isActive?: boolean;
  avatar?: string | null;
}

export interface WorkspaceEmployee {
  userId?: string;
  isActive?: boolean;
  avatar?: string | null;
  dateOfJoining?: string | null;
  anniversary?: string | null;
  users?: Omit<WorkspaceUser, "dateOfBirth"> | null;
}

export interface WorkspaceContact {
  id?: string;
  name?: string;
  dateOfBirth?: string | null;
  /** The only anniversary a contact has: it drives both the work and the marriage rows. */
  anniversary?: string | null;
  profilePhoto?: string | null;
}

export interface WorkspaceMeeting {
  id: string;
  title?: string;
  startDate: string;
  endDate?: string;
}

export interface WorkspaceCalendarRow {
  eventName: string;
  startDate: string;
  endDate: string;
}

export interface WorkspacePublicHoliday {
  holiday?: { name?: string } | null;
  from?: string | null;
  to?: string | null;
  colorCode?: string | null;
  date: string;
}

/** The signed-in person's own dates, which show even without access to the company roster. */
export interface WorkspaceOwnProfile {
  userId?: string;
  name: string;
  avatar: string | null;
  dateOfBirth?: string | Date | null;
  dateOfJoining?: string | Date | null;
  marriageDate?: string | Date | null;
}

export interface WorkspaceEventPerson {
  id: string;
  name: string;
  avatar: string | null;
}

export interface WorkspaceEventProps {
  type: WorkspaceEventType;
  filterKey?: string;
  icon?: string;
  user?: WorkspaceEventPerson;
  contact?: WorkspaceContact;
  meeting?: WorkspaceMeeting;
}

export interface WorkspaceEvent {
  title: string;
  start?: string | Date;
  end?: string;
  date?: string;
  allDay?: boolean;
  color?: string;
  extendedProps?: WorkspaceEventProps;
}

export interface EventAppearance {
  enabled: boolean;
  color: string;
  icon?: string;
}

export interface WorkspaceEventConfig {
  people: Record<PersonDateKind, Record<PersonAudience, EventAppearance>>;
  /** Every weekly off, Saturday or Sunday, is only this icon in its day's corner. */
  weekends: { enabled: boolean; icon: string };
  meetings: EventAppearance;
  /** A Badge, and this icon in its day's corner. No colour means each holiday's own `colorCode`. */
  holidays: { enabled: boolean; color?: string; icon: string };
}

export interface WorkspaceEventSources {
  /** See `yearsToLoad`. */
  years: number[];
  publicHolidays: WorkspacePublicHoliday[];
  workingDays: WorkingDaysMap;
  calendarRows: WorkspaceCalendarRow[];
  users: WorkspaceUser[];
  employees: WorkspaceEmployee[];
  contacts: WorkspaceContact[];
  meetings: WorkspaceMeeting[];
  own: WorkspaceOwnProfile;
}

const DAY_FORMAT = "YYYY-MM-DD";
const CALENDAR_ROW_COLOR = "#1E3A8A";

const PERSON_DATE_EVENTS: Record<
  PersonDateKind,
  { title: string; contactTitle: string; type: WorkspaceEventType; contactType: WorkspaceEventType }
> = {
  [PersonDateKind.BIRTHDAY]: {
    title: "Birthday",
    contactTitle: "Birthday",
    type: WorkspaceEventType.BIRTHDAY,
    contactType: WorkspaceEventType.CONTACT_BIRTHDAY,
  },
  [PersonDateKind.ANNIVERSARY]: {
    title: "Work Anniversary",
    contactTitle: "Anniversary",
    type: WorkspaceEventType.ANNIVERSARY,
    contactType: WorkspaceEventType.CONTACT_ANNIVERSARY,
  },
  [PersonDateKind.MARRIAGE]: {
    title: "Marriage Anniversary",
    contactTitle: "Marriage Anniversary",
    type: WorkspaceEventType.MARRIAGE_ANNIVERSARY,
    contactType: WorkspaceEventType.CONTACT_MARRIAGE_ANNIVERSARY,
  },
};

const WEEKEND_DAYS = [
  { dayIndex: 6, key: "saturday", title: "Saturday" },
  { dayIndex: 0, key: "sunday", title: "Sunday" },
] as const;

const dayKey = (d: dayjs.ConfigType) => dayjs(d).format(DAY_FORMAT);

/** The years of the days on screen (`end` is not shown any more), and this year, which the overview describes. */
export const yearsToLoad = (start: Date, end: Date, today = dayjs()): number[] => {
  const lastYear = dayjs(end).subtract(1, "day").year();
  const years = new Set([today.year()]);
  for (let year = start.getFullYear(); year <= lastYear; year++) years.add(year);
  return [...years].sort((a, b) => a - b);
};

/** Birthday date on the year being viewed: this year if still ahead, otherwise `viewYear`. */
export const nextBirthdayOnCalendar = (from: string | Date, viewYear: number, today = dayjs().startOf("day")) => {
  const birthDate = dayjs(from);
  let next = birthDate.year(today.year());
  if (next.isBefore(today, "day")) next = birthDate.year(viewYear);
  return next.format(DAY_FORMAT);
};

/** Where a person date lands: a birthday always shows; an anniversary needs one whole year behind it. */
const occurrencesOf = (kind: PersonDateKind, from: string | Date, years: number[], today: dayjs.Dayjs): string[] => {
  const days = years.map((year) =>
    kind === PersonDateKind.BIRTHDAY
      ? nextBirthdayOnCalendar(from, year, today)
      : anniversaryDateOrNull(dayjs(from), year, today)?.format(DAY_FORMAT),
  );
  return [...new Set(days)].filter((day) => day !== undefined);
};

const personDateEvent = (
  kind: PersonDateKind,
  audience: PersonAudience,
  appearance: EventAppearance,
  name: string,
  start: string,
  who: Pick<WorkspaceEventProps, "user" | "contact">,
): WorkspaceEvent => {
  const spec = PERSON_DATE_EVENTS[kind];
  const isExternal = audience === PersonAudience.EXTERNAL;
  const suffix = audience === PersonAudience.INACTIVE ? " (Inactive Employee)" : "";
  return {
    title: `${name}'s ${isExternal ? spec.contactTitle : spec.title}${suffix}`,
    start,
    allDay: true,
    color: appearance.color,
    extendedProps: {
      type: isExternal ? spec.contactType : spec.type,
      filterKey: `${kind}:${audience}`,
      icon: appearance.icon,
      ...who,
    },
  };
};

const holidayTitle = (name: string, from?: string | null, to?: string | null) => {
  if (from && to) return `${name} (${from} - ${to})`;
  if (from) return `${name} (from ${from})`;
  if (to) return `${name} (until ${to})`;
  return name;
};

/** `holidays` are public holidays and weekly offs, `calendarEvents` everything else. */
export const buildWorkspaceEvents = (
  sources: WorkspaceEventSources,
  config: WorkspaceEventConfig,
  today = dayjs().startOf("day"),
): { holidays: WorkspaceEvent[]; calendarEvents: WorkspaceEvent[] } => {
  const { years, users, employees, contacts, own } = sources;

  const holidayRows: WorkspaceEvent[] = !config.holidays.enabled
    ? []
    : sources.publicHolidays.map((holiday) => {
        const name = holiday?.holiday?.name || "Unnamed Holiday";
        // Rows literally named "Saturday"/"Sunday" are weekend days saved as holidays: they toggle with Weekly Offs.
        const weekendDay = name.trim().toLowerCase();
        const isWeekendRow = ["saturday", "sunday"].includes(weekendDay);
        return {
          title: holidayTitle(name, holiday?.from, holiday?.to),
          color: config.holidays.color || holiday?.colorCode || CALENDAR_ROW_COLOR,
          date: holiday?.date,
          allDay: true,
          extendedProps: isWeekendRow
            ? { type: WorkspaceEventType.WEEKEND, filterKey: `weekend:${weekendDay}`, icon: config.weekends.icon }
            : { type: WorkspaceEventType.HOLIDAY, filterKey: "holiday", icon: config.holidays.icon },
        };
      });

  const weekendRows: WorkspaceEvent[] = [];
  for (const year of config.weekends.enabled ? years : []) {
    for (let d = dayjs(`${year}-01-01`); d.year() === year; d = d.add(1, "day")) {
      const weekend = WEEKEND_DAYS.find((day) => day.dayIndex === d.day());
      if (!weekend || sources.workingDays[weekend.key] !== "0") continue;
      weekendRows.push({
        title: weekend.title,
        date: d.format(DAY_FORMAT),
        allDay: true,
        extendedProps: { type: WorkspaceEventType.WEEKEND, filterKey: `weekend:${weekend.key}`, icon: config.weekends.icon },
      });
    }
  }

  // A user account can outlive its employee record, so "active" needs both.
  const employeeByUserId = new Map<string, WorkspaceEmployee>();
  employees.forEach((employee) => {
    const userId = employee?.users?.id ?? employee?.userId;
    if (userId) employeeByUserId.set(userId, employee);
  });

  const userBirthdays = users
    .filter((user) => user.dateOfBirth)
    .flatMap((user) => {
      const audience =
        !user.isActive || !employeeByUserId.has(user.id) ? PersonAudience.INACTIVE : PersonAudience.ACTIVE;
      const appearance = config.people[PersonDateKind.BIRTHDAY][audience];
      if (!appearance.enabled) return [];
      const employee = employeeByUserId.get(user.id);
      const name = `${user.firstName} ${user.lastName}`;
      const avatar = employee?.avatar || user.avatar || employee?.users?.avatar || null;
      return occurrencesOf(PersonDateKind.BIRTHDAY, user.dateOfBirth as string, years, today).map((start) =>
        personDateEvent(PersonDateKind.BIRTHDAY, audience, appearance, name, start, { user: { id: user.id, name, avatar } }));
    });

  const employeeDates = (kind: PersonDateKind, field: "dateOfJoining" | "anniversary") =>
    employees
      .filter((employee) => employee[field] && employee?.users)
      .flatMap((employee) => {
        const person = employee.users as NonNullable<WorkspaceEmployee["users"]>;
        const audience =
          employee.isActive === false || person.isActive === false ? PersonAudience.INACTIVE : PersonAudience.ACTIVE;
        const appearance = config.people[kind][audience];
        if (!appearance.enabled) return [];
        const name = `${person.firstName} ${person.lastName}`;
        const avatar = employee.avatar || person.avatar || null;
        return occurrencesOf(kind, employee[field] as string, years, today).map((start) =>
          personDateEvent(kind, audience, appearance, name, start, { user: { id: person.id, name, avatar } }));
      });

  const contactDates = (kind: PersonDateKind, field: "dateOfBirth" | "anniversary") => {
    const appearance = config.people[kind][PersonAudience.EXTERNAL];
    if (!appearance.enabled) return [];
    return contacts
      .filter((contact) => contact[field])
      .flatMap((contact) => occurrencesOf(kind, contact[field] as string, years, today).map((start) =>
        personDateEvent(kind, PersonAudience.EXTERNAL, appearance, `${contact.name}`, start, { contact })));
  };

  const internalByKind: Record<PersonDateKind, WorkspaceEvent[]> = {
    [PersonDateKind.BIRTHDAY]: userBirthdays,
    [PersonDateKind.ANNIVERSARY]: employeeDates(PersonDateKind.ANNIVERSARY, "dateOfJoining"),
    [PersonDateKind.MARRIAGE]: employeeDates(PersonDateKind.MARRIAGE, "anniversary"),
  };

  const ownDates: Record<PersonDateKind, string | Date | null | undefined> = {
    [PersonDateKind.BIRTHDAY]: own.dateOfBirth,
    [PersonDateKind.ANNIVERSARY]: own.dateOfJoining,
    [PersonDateKind.MARRIAGE]: own.marriageDate,
  };
  if (own.userId && own.name) {
    const user = { id: own.userId, name: own.name, avatar: own.avatar };
    Object.values(PersonDateKind).forEach((kind) => {
      const appearance = config.people[kind][PersonAudience.ACTIVE];
      const from = ownDates[kind];
      const list = internalByKind[kind];
      if (!appearance.enabled || !from || list.some((e) => e.extendedProps?.user?.id === own.userId)) return;
      list.push(...occurrencesOf(kind, from, years, today).map((start) =>
        personDateEvent(kind, PersonAudience.ACTIVE, appearance, own.name, start, { user })));
    });
  }

  const meetingEvents: WorkspaceEvent[] = !config.meetings.enabled
    ? []
    : sources.meetings.map((meeting) => ({
        title: meeting.title as string,
        start: dayjs(meeting.startDate).format(),
        end: dayjs(meeting.endDate).format(),
        color: config.meetings.color,
        extendedProps: { type: WorkspaceEventType.MEETING, icon: config.meetings.icon, meeting },
      }));

  const calendarRowEvents: WorkspaceEvent[] = sources.calendarRows.map((row) => ({
    title: row.eventName,
    start: dayjs(row.startDate).format(),
    end: dayjs(row.endDate).format(),
    color: CALENDAR_ROW_COLOR,
  }));

  return {
    holidays: [...holidayRows, ...weekendRows],
    calendarEvents: [
      ...calendarRowEvents,
      ...internalByKind[PersonDateKind.BIRTHDAY],
      ...contactDates(PersonDateKind.BIRTHDAY, "dateOfBirth"),
      ...internalByKind[PersonDateKind.ANNIVERSARY],
      ...contactDates(PersonDateKind.ANNIVERSARY, "anniversary"),
      ...internalByKind[PersonDateKind.MARRIAGE],
      ...contactDates(PersonDateKind.MARRIAGE, "anniversary"),
      ...meetingEvents,
    ],
  };
};

/** Date rows carry `date`, everything else `start`; every event has one of the two. */
export const evDateOf = (e: WorkspaceEvent) => (e.date || e.start) as string | Date;

export const evType = (e: WorkspaceEvent): WorkspaceEventType =>
  e.extendedProps?.type || (e.date ? WorkspaceEventType.HOLIDAY : WorkspaceEventType.EVENT);

export const evMeta = (e: WorkspaceEvent): WorkspaceEventMeta =>
  WORKSPACE_EVENT_META[evType(e)] ?? WORKSPACE_EVENT_META[WorkspaceEventType.EVENT];

/** Clock time of a timed event in the user's format; empty for all-day kinds and midnight starts. */
export const evTimeOf = (e: WorkspaceEvent) => {
  if (!e.start || ALL_DAY_EVENT_TYPES.includes(evType(e))) return "";
  const d = dayjs(e.start);
  if (!d.isValid() || d.format("HH:mm") === "00:00") return "";
  return d.format(getTimeTokens().TIME);
};

export const meetingOf = (e: WorkspaceEvent) =>
  e?.extendedProps?.type === WorkspaceEventType.MEETING ? (e.extendedProps.meeting ?? null) : null;

export const eventsOn = (events: WorkspaceEvent[], d: dayjs.ConfigType) =>
  events
    .filter((e) => dayKey(evDateOf(e)) === dayKey(d))
    .sort((a, b) => (evTimeOf(a) || "zz").localeCompare(evTimeOf(b) || "zz"));

/** The public holidays in date order, without the weekly offs. */
export const publicHolidaysOf = (holidays: WorkspaceEvent[]) =>
  holidays
    .filter((h) => h.date && evType(h) === WorkspaceEventType.HOLIDAY)
    .sort((a, b) => dayjs(a.date).valueOf() - dayjs(b.date).valueOf());

/** Always about today's week and month, whatever the calendar shows. */
export const overviewOf = (events: WorkspaceEvent[], holidays: WorkspaceEvent[], today = dayjs().startOf("day")) => {
  const publicHolidays = publicHolidaysOf(holidays);
  const holidayDays = new Set(publicHolidays.map((h) => dayKey(h.date)));
  let workingDaysLeft = 0;
  for (let d = today; d.isSame(today, "month"); d = d.add(1, "day")) {
    if (d.day() !== 0 && d.day() !== 6 && !holidayDays.has(dayKey(d))) workingDaysLeft++;
  }
  return {
    monthCount: events.filter((e) => dayjs(evDateOf(e)).isSame(today, "month")).length,
    weekCount: events.filter((e) => dayjs(evDateOf(e)).isSame(today, "week")).length,
    workingDaysLeft,
    nextHoliday: publicHolidays.find((h) => !dayjs(h.date).isBefore(today, "day")),
  };
};

export const relLabel = (d: dayjs.ConfigType, today = dayjs().startOf("day")) => {
  const diff = dayjs(d).startOf("day").diff(today, "day");
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff > 1 && diff < 7) return dayjs(d).format("ddd");
  return dayjs(d).format("MMM D");
};
