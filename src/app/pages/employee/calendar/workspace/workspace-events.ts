import dayjs from "dayjs";

import {
  PersonAudience,
  PersonDateKind,
  ALL_DAY_EVENT_TYPES,
  WORKSPACE_EVENT_META,
  WorkspaceEventType,
  type WorkspaceEventMeta,
} from "@/lib/constants/calendar/workspace-event-type";
import { anniversaryDateOrNull } from "@utils/anniversary";
import { getTimeTokens } from "@utils/timeFormat";
import type { WorkingDaysMap } from "@utils/workingDays";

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
  /** The marriage date captured on the employee profile. */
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
  textColor?: string;
  borderColor?: string;
  className?: string;
  fixed?: boolean;
  extendedProps?: WorkspaceEventProps;
}

export interface EventAppearance {
  enabled: boolean;
  color: string;
  icon?: string;
}

export interface WorkspaceEventConfig {
  people: Record<PersonDateKind, Record<PersonAudience, EventAppearance>>;
  saturday: EventAppearance;
  sunday: EventAppearance;
  meetings: EventAppearance;
  /** No colour means each holiday's own `colorCode`. */
  holidays: { enabled: boolean; color?: string; icon?: string };
}

export interface WorkspaceEventSources {
  year: number;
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
const PERSON_TEXT_COLOR = "#FFFFFF";

const PERSON_DATE_EVENTS: Record<
  PersonDateKind,
  { title: string; contactTitle: string; className: string; type: WorkspaceEventType; contactType: WorkspaceEventType }
> = {
  [PersonDateKind.BIRTHDAY]: {
    title: "Birthday",
    contactTitle: "Birthday",
    className: "birthday-event",
    type: WorkspaceEventType.BIRTHDAY,
    contactType: WorkspaceEventType.CONTACT_BIRTHDAY,
  },
  [PersonDateKind.ANNIVERSARY]: {
    title: "Work Anniversary",
    contactTitle: "Anniversary",
    className: "anniversary-event",
    type: WorkspaceEventType.ANNIVERSARY,
    contactType: WorkspaceEventType.CONTACT_ANNIVERSARY,
  },
  [PersonDateKind.MARRIAGE]: {
    title: "Marriage Anniversary",
    contactTitle: "Marriage Anniversary",
    className: "marriage-anniversary-event",
    type: WorkspaceEventType.MARRIAGE_ANNIVERSARY,
    contactType: WorkspaceEventType.CONTACT_MARRIAGE_ANNIVERSARY,
  },
};

const WEEKEND_DAYS = [
  { dayIndex: 6, key: "saturday", title: "Saturday" },
  { dayIndex: 0, key: "sunday", title: "Sunday" },
] as const;

const dayKey = (d: dayjs.ConfigType) => dayjs(d).format(DAY_FORMAT);

/** Birthday date on the year being viewed: this year if still ahead, otherwise `viewYear`. */
export const nextBirthdayOnCalendar = (from: string | Date, viewYear: number, today = dayjs().startOf("day")) => {
  const birthDate = dayjs(from);
  let next = birthDate.year(today.year());
  if (next.isBefore(today, "day")) next = birthDate.year(viewYear);
  return next.format(DAY_FORMAT);
};

/** Where a person date lands: a birthday always shows; an anniversary needs one whole year behind it. */
const occurrenceOf = (kind: PersonDateKind, from: string | Date, viewYear: number, today: dayjs.Dayjs) =>
  kind === PersonDateKind.BIRTHDAY
    ? nextBirthdayOnCalendar(from, viewYear, today)
    : (anniversaryDateOrNull(dayjs(from), viewYear, today)?.format(DAY_FORMAT) ?? null);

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
    textColor: PERSON_TEXT_COLOR,
    borderColor: appearance.color,
    className: isExternal ? `${spec.className}-external` : spec.className,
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

/**
 * Turns the workspace calendar's API rows into FullCalendar events, in the order and shape the page has always
 * drawn them. `holidays` are date rows (public holidays + weekly offs); `calendarEvents` are everything else.
 */
export const buildWorkspaceEvents = (
  sources: WorkspaceEventSources,
  config: WorkspaceEventConfig,
  today = dayjs().startOf("day"),
): { holidays: WorkspaceEvent[]; calendarEvents: WorkspaceEvent[] } => {
  const { year, users, employees, contacts, own } = sources;

  // Every holiday of the year, fixed and floating, as the Holiday Schedule list shows them.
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
          extendedProps: {
            type: isWeekendRow ? WorkspaceEventType.WEEKEND : WorkspaceEventType.HOLIDAY,
            filterKey: isWeekendRow ? `weekend:${weekendDay}` : "holiday",
            icon: config.holidays.icon,
          },
        };
      });

  // shortcut: stops before 31 Dec (a known bug, fixed in W3), kept so this chunk stays behaviour-identical.
  const weekendRows: WorkspaceEvent[] = [];
  const lastDay = dayjs(`${year}-12-31`);
  for (let d = dayjs(`${year}-01-01`); d.isBefore(lastDay); d = d.add(1, "day")) {
    const weekend = WEEKEND_DAYS.find((day) => day.dayIndex === d.day());
    if (!weekend) continue;
    const appearance = config[weekend.key];
    if (sources.workingDays[weekend.key] !== "0" || !appearance.enabled) continue;
    weekendRows.push({
      title: weekend.title,
      color: appearance.color,
      date: d.format(DAY_FORMAT),
      fixed: true,
      extendedProps: { type: WorkspaceEventType.WEEKEND, filterKey: `weekend:${weekend.key}`, icon: appearance.icon },
    });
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
      const start = nextBirthdayOnCalendar(user.dateOfBirth as string, year, today);
      return [personDateEvent(PersonDateKind.BIRTHDAY, audience, appearance, name, start, { user: { id: user.id, name, avatar } })];
    });

  const employeeDates = (kind: PersonDateKind, field: "dateOfJoining" | "anniversary") =>
    employees
      .filter((employee) => employee[field] && employee?.users)
      .flatMap((employee) => {
        const person = employee.users as NonNullable<WorkspaceEmployee["users"]>;
        const start = occurrenceOf(kind, employee[field] as string, year, today);
        if (!start) return [];
        const audience =
          employee.isActive === false || person.isActive === false ? PersonAudience.INACTIVE : PersonAudience.ACTIVE;
        const appearance = config.people[kind][audience];
        if (!appearance.enabled) return [];
        const name = `${person.firstName} ${person.lastName}`;
        const avatar = employee.avatar || person.avatar || null;
        return [personDateEvent(kind, audience, appearance, name, start, { user: { id: person.id, name, avatar } })];
      });

  const contactDates = (kind: PersonDateKind, field: "dateOfBirth" | "anniversary") => {
    const appearance = config.people[kind][PersonAudience.EXTERNAL];
    if (!appearance.enabled) return [];
    return contacts
      .filter((contact) => contact[field])
      .flatMap((contact) => {
        const start = occurrenceOf(kind, contact[field] as string, year, today);
        if (!start) return [];
        return [personDateEvent(kind, PersonAudience.EXTERNAL, appearance, `${contact.name}`, start, { contact })];
      });
  };

  const internalByKind: Record<PersonDateKind, WorkspaceEvent[]> = {
    [PersonDateKind.BIRTHDAY]: userBirthdays,
    [PersonDateKind.ANNIVERSARY]: employeeDates(PersonDateKind.ANNIVERSARY, "dateOfJoining"),
    [PersonDateKind.MARRIAGE]: employeeDates(PersonDateKind.MARRIAGE, "anniversary"),
  };

  // Own dates come from the session profile: enough with Calendar Read alone, and fills gaps the roster missed.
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
      const start = occurrenceOf(kind, from, year, today);
      if (start) list.push(personDateEvent(kind, PersonAudience.ACTIVE, appearance, own.name, start, { user }));
    });
  }

  const meetingEvents: WorkspaceEvent[] = !config.meetings.enabled
    ? []
    : sources.meetings.map((meeting) => ({
        title: meeting.title as string,
        start: dayjs(meeting.startDate).format(),
        end: dayjs(meeting.endDate).format(),
        color: config.meetings.color,
        className: "meeting-event",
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

/** The meeting behind an event, or null when the event is not one. */
export const meetingOf = (e: WorkspaceEvent) =>
  e?.extendedProps?.type === WorkspaceEventType.MEETING ? (e.extendedProps.meeting ?? null) : null;

/** A day's events, timed ones first by clock time. */
export const eventsOn = (events: WorkspaceEvent[], d: dayjs.ConfigType) =>
  events
    .filter((e) => dayKey(evDateOf(e)) === dayKey(d))
    .sort((a, b) => (evTimeOf(a) || "zz").localeCompare(evTimeOf(b) || "zz"));

export const relLabel = (d: dayjs.ConfigType, today = dayjs().startOf("day")) => {
  const diff = dayjs(d).startOf("day").diff(today, "day");
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff > 1 && diff < 7) return dayjs(d).format("ddd");
  return dayjs(d).format("MMM D");
};
