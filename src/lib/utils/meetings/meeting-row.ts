import dayjs, { type Dayjs } from "dayjs";

export enum MeetingLifecycle {
  SCHEDULED = "SCHEDULED",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
}

/** How far the meeting's records are, derived server-side: agenda, then minutes, then tasks. */
export enum MeetingStage {
  AGENDA_NEEDED = "AGENDA_NEEDED",
  SCHEDULED = "SCHEDULED",
  MOM_PENDING = "MOM_PENDING",
  TASKS_PENDING = "TASKS_PENDING",
  COMPLETED = "COMPLETED",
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
  /** Absent on rows from an older server. */
  stage?: MeetingStage | null;
  /** Minutes lines that are tasks. */
  tasksAssigned?: number;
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

interface LifecycleRow {
  lifecycle?: string;
}

export const isCancelled = (m: LifecycleRow) => m.lifecycle === MeetingLifecycle.CANCELLED;
export const isHeld = (m: LifecycleRow) => m.lifecycle === MeetingLifecycle.COMPLETED;
export const isAwaitingTime = (m: LifecycleRow & Pick<MeetingRow, "loggedMinutes">) => isHeld(m) && !m.loggedMinutes;

type TimesheetRow = LifecycleRow & Pick<MeetingRow, "pendingTimesheetNames" | "attendees">;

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

export enum MeetingStatus {
  CANCELLED = "CANCELLED",
  TIME_PENDING = "TIME_PENDING",
  AGENDA_PENDING = "AGENDA_PENDING",
  MOM_PENDING = "MOM_PENDING",
  TASKS_PENDING = "TASKS_PENDING",
  TASKS_ASSIGNED = "TASKS_ASSIGNED",
  SCHEDULED = "SCHEDULED",
  COMPLETED = "COMPLETED",
}

const STATUS_OF_STAGE: Record<MeetingStage, MeetingStatus> = {
  [MeetingStage.AGENDA_NEEDED]: MeetingStatus.AGENDA_PENDING,
  [MeetingStage.SCHEDULED]: MeetingStatus.SCHEDULED,
  [MeetingStage.MOM_PENDING]: MeetingStatus.MOM_PENDING,
  [MeetingStage.TASKS_PENDING]: MeetingStatus.TASKS_PENDING,
  [MeetingStage.COMPLETED]: MeetingStatus.COMPLETED,
};

/** Everything still owed on a meeting; with nothing owed, how it stands. Time and minutes can be owed together. */
export const meetingStatusesOf = (
  m: TimesheetRow & Pick<MeetingRow, "loggedMinutes" | "stage" | "tasksAssigned">,
  viewerId?: string,
): MeetingStatus[] => {
  if (isCancelled(m)) return [MeetingStatus.CANCELLED];
  const owesTime = timesheetStateOf(m, viewerId) === TimesheetState.PENDING || isAwaitingTime(m);
  const statuses = owesTime ? [MeetingStatus.TIME_PENDING] : [];
  if (!m.stage) return statuses;
  if (m.stage !== MeetingStage.COMPLETED) return [...statuses, STATUS_OF_STAGE[m.stage]];
  if (m.tasksAssigned) return [...statuses, MeetingStatus.TASKS_ASSIGNED];
  return owesTime ? statuses : [MeetingStatus.COMPLETED];
};
