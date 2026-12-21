import dayjs, { type Dayjs } from "dayjs";

import { kindOfExisting } from "./meeting-types";
import { LegendMark, type MeetingLooks } from "@/lib/constants/meetings/meeting-colors";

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
  /** Minutes lines with an assignee that are not a task yet. */
  tasksPending?: number;
  /** Site visits: a published site report, or its scans. */
  reportFiled?: boolean;
  /** The latest MoM revision is finalized; until then the MoM is still pending. */
  momFinalized?: boolean;
  loggedMinutes?: number;
  loggedBy?: number;
  /** Absent on rows from an older server. */
  pendingTimesheetNames?: string[];
  /** The organizer marked "Log pending" N/A: nobody owes time for it. */
  logNotApplicable?: boolean;
  /** The organizer marked "MoM pending" N/A: it needs no minutes. */
  momNotApplicable?: boolean;
  /** The organizer marked "Tasks" N/A: it produces no tasks. */
  taskNotApplicable?: boolean;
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

interface LifecycleRow {
  lifecycle?: string;
}

export const isCancelled = (m: LifecycleRow) => m.lifecycle === MeetingLifecycle.CANCELLED;
export const isHeld = (m: LifecycleRow) => m.lifecycle === MeetingLifecycle.COMPLETED;
/** Nobody has logged yet. Counted by who logged: a 0 h 0 m entry on a short meeting still counts. */
export const isAwaitingTime = (m: LifecycleRow & Pick<MeetingRow, "loggedMinutes" | "loggedBy" | "logNotApplicable">) =>
  isHeld(m) && !(m.loggedBy ?? m.loggedMinutes) && !m.logNotApplicable;

export const meetingLookOf = (m: MeetingRow, looks: MeetingLooks) => looks[isCancelled(m) ? LegendMark.CANCELLED : kindOfExisting(m)];

type TimesheetRow = LifecycleRow & Pick<MeetingRow, "pendingTimesheetNames" | "attendees" | "logNotApplicable">;

/** Someone on the meeting sees their own state, anyone else the whole team's. */
export const timesheetStateOf = (m: TimesheetRow, viewerId?: string): TimesheetState | null => {
  if (!isHeld(m) || !m.pendingTimesheetNames || m.logNotApplicable) return null;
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
  TIME_LOGGED = "TIME_LOGGED",
  AGENDA_PENDING = "AGENDA_PENDING",
  MOM_PENDING = "MOM_PENDING",
  MOM_DONE = "MOM_DONE",
  REPORT_PENDING = "REPORT_PENDING",
  REPORT_FILED = "REPORT_FILED",
  TASKS_PENDING = "TASKS_PENDING",
  TASKS_ASSIGNED = "TASKS_ASSIGNED",
  SCHEDULED = "SCHEDULED",
  NOT_APPLICABLE = "NOT_APPLICABLE",
}

type StatusBadgeVariant = "success" | "warning" | "danger" | "info" | "brand" | "neutral";

/** The same Badge colours the Agenda page gives each stage. Kept here, not in meeting-colors, to avoid an import cycle. */
export const MEETING_STATUS_META: Record<MeetingStatus, { label: string; variant: StatusBadgeVariant }> = {
  [MeetingStatus.TIME_PENDING]: { label: "Timesheet pending", variant: "warning" },
  [MeetingStatus.TIME_LOGGED]: { label: "Timesheet filled", variant: "success" },
  [MeetingStatus.AGENDA_PENDING]: { label: "Agenda pending", variant: "warning" },
  [MeetingStatus.MOM_PENDING]: { label: "MoM pending", variant: "danger" },
  [MeetingStatus.MOM_DONE]: { label: "MoM done", variant: "success" },
  [MeetingStatus.REPORT_PENDING]: { label: "Report pending", variant: "danger" },
  [MeetingStatus.REPORT_FILED]: { label: "Report filed", variant: "success" },
  [MeetingStatus.TASKS_PENDING]: { label: "Tasks pending", variant: "brand" },
  [MeetingStatus.TASKS_ASSIGNED]: { label: "Tasks assigned", variant: "success" },
  [MeetingStatus.SCHEDULED]: { label: "Scheduled", variant: "info" },
  [MeetingStatus.CANCELLED]: { label: "Cancelled", variant: "neutral" },
  [MeetingStatus.NOT_APPLICABLE]: { label: "N/A", variant: "neutral" },
};

/** Which pending status the organizer can mark N/A. Matches the API's `kind`. */
export enum MeetingNaKind {
  LOG = "LOG",
  MOM = "MOM",
  TASK = "TASK",
}

type StatusRow = TimesheetRow & Pick<
  MeetingRow,
  | "loggedMinutes" | "loggedBy" | "stage" | "tasksAssigned" | "tasksPending" | "reportFiled" | "momFinalized"
  | "momNotApplicable" | "taskNotApplicable" | "meetingType" | "projectId"
>;

/** Timesheet column: time still owed, filled once the meeting is held, or N/A. */
export const logStatusOf = (m: StatusRow, viewerId?: string): MeetingStatus | null => {
  if (isCancelled(m)) return null;
  if (m.logNotApplicable) return MeetingStatus.NOT_APPLICABLE;
  const owesTime = timesheetStateOf(m, viewerId) === TimesheetState.PENDING || isAwaitingTime(m);
  if (owesTime) return MeetingStatus.TIME_PENDING;
  return isHeld(m) ? MeetingStatus.TIME_LOGGED : null;
};

/** Records column: the agenda before, then the MoM (a meeting) or the site report (a site visit). */
export const recordsStatusOf = (m: StatusRow): MeetingStatus | null => {
  if (isCancelled(m)) return MeetingStatus.CANCELLED;
  if (m.momNotApplicable) return MeetingStatus.NOT_APPLICABLE;
  if (!m.stage) return null;
  if (m.stage === MeetingStage.AGENDA_NEEDED) return MeetingStatus.AGENDA_PENDING;
  if (m.stage === MeetingStage.SCHEDULED) return MeetingStatus.SCHEDULED;
  if (kindOfExisting(m) === "SITE_VISIT") return m.reportFiled ? MeetingStatus.REPORT_FILED : MeetingStatus.REPORT_PENDING;
  return m.stage === MeetingStage.MOM_PENDING || !m.momFinalized ? MeetingStatus.MOM_PENDING : MeetingStatus.MOM_DONE;
};

/** Tasks column: once the minutes exist, whether their action lines became tasks. */
export const tasksStatusOf = (m: StatusRow): MeetingStatus | null => {
  if (isCancelled(m)) return null;
  if (m.taskNotApplicable) return MeetingStatus.NOT_APPLICABLE;
  if (m.stage === MeetingStage.TASKS_PENDING || (m.tasksPending ?? 0) > 0) return MeetingStatus.TASKS_PENDING;
  return (m.tasksAssigned ?? 0) > 0 ? MeetingStatus.TASKS_ASSIGNED : null;
};

/** The values the Timesheet / Records / Tasks columns show, so the Status filter matches the screen. */
export const meetingStatusesOf = (m: StatusRow, viewerId?: string): MeetingStatus[] =>
  [logStatusOf(m, viewerId), recordsStatusOf(m), tasksStatusOf(m)].filter((s): s is MeetingStatus => !!s);
