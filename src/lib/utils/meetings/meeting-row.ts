import dayjs, { type Dayjs } from "dayjs";

import { kindOfExisting } from "./meeting-types";
import { CANCELLED_TONE, MEETING_KIND_TONES } from "@/lib/constants/meetings/meeting-colors";

/** Whose meetings a list shows. */
export enum MeetingsMode {
  PROJECT = "project",
  CONTACT = "contact",
  EMPLOYEE = "employee",
}

export enum MeetingsLayout {
  CALENDAR = "calendar",
  TABLE = "table",
}

export enum MeetingLifecycle {
  SCHEDULED = "SCHEDULED",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
}

/** A meeting as the by-project, by-contact and by-employee lists return it. */
export interface MeetingRow {
  id: string;
  title: string;
  description?: string;
  /** Older servers send only this; see `modeOfExisting`. */
  isOnline: boolean;
  meetingMode?: string | null;
  meetingLink?: string | null;
  location?: string | null;
  startDate: string;
  endDate: string;
  lifecycle?: MeetingLifecycle;
  loggedMinutes?: number;
  loggedBy?: number;
  /** Absent on rows from an older server. */
  pendingTimesheetNames?: string[];
  cancelReason?: string | null;
  /** The organizer. */
  employeeId?: string;
  /** Ids as stored, which the edit form needs back. */
  participants?: string;
  externalParticipants?: string | null;
  projectId?: string | null;
  projectName?: string | null;
  projectNumber?: string | null;
  isLead?: boolean;
  organizerName?: string;
  participantNames?: string[];
  externalParticipantNames?: string[];
  attendees?: MeetingAttendee[];
  externalAttendees?: MeetingGuest[];
  canManage?: boolean;
  /** Absent on older rows; see `kindOfExisting`. */
  meetingType?: string | null;
  visitNo?: number | null;
  seriesId?: string | null;
  recurrence?: string | null;
}

interface MeetingGuest {
  id: string;
  name: string;
  avatar?: string | null;
}

export interface MeetingAttendee extends MeetingGuest {
  isOrganizer?: boolean;
  pendingTimesheet?: boolean;
  absent?: boolean;
}

export enum DayHalf {
  AM = "am",
  PM = "pm",
}

export enum TimesheetState {
  FILLED = "filled",
  PENDING = "pending",
}

const HALF_BOUNDARY_HOUR = 12;
const HALF_OPENING_HOUR: Record<DayHalf, number> = { [DayHalf.AM]: 9, [DayHalf.PM]: 14 };

/** A meeting that ends before this hour is not shown on that day too, so an overnight one stays on its first day. */
export const NEXT_DAY_HOUR = 9;

const storedIds = (raw?: string | null): string[] => {
  if (!raw) return [];
  try {
    const ids: unknown = JSON.parse(raw);
    return Array.isArray(ids) ? ids.filter(Boolean) : [];
  } catch {
    // Older rows hold a comma-separated list instead of JSON.
    return raw.split(",").map((id) => id.trim()).filter(Boolean);
  }
};

/** The shape the meeting form opens an existing meeting with. */
export const toEditableMeeting = (m: MeetingRow) => ({
  id: m.id,
  title: m.title,
  description: m.description,
  isOnline: m.isOnline,
  meetingMode: m.meetingMode,
  meetingLink: m.meetingLink,
  location: m.location,
  startDate: m.startDate,
  endDate: m.endDate,
  projectId: m.projectId,
  participantIds: storedIds(m.participants),
  externalParticipantIds: storedIds(m.externalParticipants),
  meetingType: m.meetingType ?? null,
  visitNo: m.visitNo ?? null,
  seriesId: m.seriesId ?? null,
  recurrence: m.recurrence ?? null,
});

export const dayKey = (day: Dayjs | Date | string) => dayjs(day).format("YYYY-MM-DD");

export const meetingCountLabel = (count: number) => `${count || "No"} ${count === 1 ? "meeting" : "meetings"}`;

/** Only the start decides, so a meeting running past noon is never listed twice. */
export const splitHalves = <T extends Pick<MeetingRow, "startDate">>(list: T[]) => {
  const am: T[] = [];
  const pm: T[] = [];
  for (const m of list) (dayjs(m.startDate).hour() < HALF_BOUNDARY_HOUR ? am : pm).push(m);
  return { am, pm };
};

export const halfOpening = (day: string, half: DayHalf) =>
  dayjs(day).startOf("day").hour(HALF_OPENING_HOUR[half]).toISOString();

export const meetingsByDay = <T extends Pick<MeetingRow, "startDate" | "endDate">>(meetings: T[]) => {
  const byDay = new Map<string, T[]>();
  const ordered = [...meetings].sort((a, b) => dayjs(a.startDate).valueOf() - dayjs(b.startDate).valueOf());
  for (const meeting of ordered) {
    const end = dayjs(meeting.endDate);
    const lastDay = (end.hour() < NEXT_DAY_HOUR ? end.subtract(1, "day") : end).startOf("day");
    let day = dayjs(meeting.startDate).startOf("day");
    do {
      const key = dayKey(day);
      byDay.set(key, [...(byDay.get(key) ?? []), meeting]);
      day = day.add(1, "day");
    } while (day.valueOf() <= lastDay.valueOf());
  }
  return byDay;
};

/** Null on the meeting's own day. Whole days move, so the clock time stays, also across a DST change. */
export const movedToDay = (meeting: Pick<MeetingRow, "startDate" | "endDate">, day: Date | string) => {
  const start = dayjs(meeting.startDate);
  const dayShift = dayjs(day).startOf("day").diff(start.startOf("day"), "day");
  if (!dayShift) return null;
  return {
    startDate: start.add(dayShift, "day").toISOString(),
    endDate: dayjs(meeting.endDate).add(dayShift, "day").toISOString(),
  };
};

export const isCancelled = (m: Pick<MeetingRow, "lifecycle">) => m.lifecycle === MeetingLifecycle.CANCELLED;
export const isHeld = (m: Pick<MeetingRow, "lifecycle">) => m.lifecycle === MeetingLifecycle.COMPLETED;
export const isAwaitingTime = (m: Pick<MeetingRow, "lifecycle" | "loggedMinutes">) => isHeld(m) && !m.loggedMinutes;

export const meetingToneOf = (m: MeetingRow) => (isCancelled(m) ? CANCELLED_TONE : MEETING_KIND_TONES[kindOfExisting(m)]);

type TimesheetRow = Pick<MeetingRow, "lifecycle" | "pendingTimesheetNames" | "attendees">;

/** Someone on the meeting sees their own state, anyone else the whole team's. */
export const timesheetStateOf = (m: TimesheetRow, viewerId?: string): TimesheetState | null => {
  if (!isHeld(m) || !m.pendingTimesheetNames) return null;
  const me = viewerId ? m.attendees?.find((a) => a.id === viewerId) : undefined;
  const isPending = me ? me.pendingTimesheet : m.pendingTimesheetNames.length > 0;
  return isPending ? TimesheetState.PENDING : TimesheetState.FILLED;
};

export const dayTimesheetMarker = (list: TimesheetRow[], viewerId?: string): TimesheetState | null => {
  const states = list.map((m) => timesheetStateOf(m, viewerId));
  if (states.includes(TimesheetState.PENDING)) return TimesheetState.PENDING;
  return states.includes(TimesheetState.FILLED) ? TimesheetState.FILLED : null;
};
