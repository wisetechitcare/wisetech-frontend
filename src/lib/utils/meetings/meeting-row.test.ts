import dayjs from "dayjs";
import { describe, expect, it } from "vitest";

import {
  DayHalf, dayTimesheetMarker, halfOpening, isAwaitingTime, MeetingLifecycle, meetingsByDay, MeetingStage, MeetingStatus,
  meetingStatusesOf, movedToDay, splitHalves, TimesheetState, timesheetStateOf, toEditableMeeting,
} from "./meeting-row";

const meeting = (id: string, start: string, end: string) => ({ id, startDate: start, endDate: end });
const idsOn = (byDay: ReturnType<typeof meetingsByDay<ReturnType<typeof meeting>>>, day: string) =>
  byDay.get(day)?.map((m) => m.id);

describe("meetingsByDay", () => {
  it("lists a day's meetings in start order", () => {
    const byDay = meetingsByDay([
      meeting("late", "2026-11-12T15:00", "2026-11-12T16:00"),
      meeting("early", "2026-11-12T09:00", "2026-11-12T10:00"),
    ]);
    expect(idsOn(byDay, "2026-11-12")).toEqual(["early", "late"]);
  });

  it("puts a meeting over several days on each of them", () => {
    const byDay = meetingsByDay([meeting("summit", "2026-11-24T10:00", "2026-11-26T17:00")]);
    expect([...byDay.keys()]).toEqual(["2026-11-24", "2026-11-25", "2026-11-26"]);
  });

  it("keeps an overnight or early-morning meeting on its own day only", () => {
    const byDay = meetingsByDay([
      meeting("overnight", "2026-11-12T22:00", "2026-11-13T02:00"),
      meeting("dawn", "2026-11-15T06:00", "2026-11-15T07:00"),
    ]);
    expect([...byDay.keys()]).toEqual(["2026-11-12", "2026-11-15"]);
  });
});

describe("movedToDay", () => {
  const review = meeting("review", "2026-11-12T10:00", "2026-11-12T11:30");

  it("moves the date and keeps the clock time and the length", () => {
    expect(movedToDay(review, "2026-11-19")).toEqual({
      startDate: dayjs("2026-11-19T10:00").toISOString(),
      endDate: dayjs("2026-11-19T11:30").toISOString(),
    });
  });

  it("keeps an overnight meeting as long as it was, also when moving back", () => {
    expect(movedToDay(meeting("overnight", "2026-11-12T22:00", "2026-11-13T02:00"), "2026-10-31")).toEqual({
      startDate: dayjs("2026-10-31T22:00").toISOString(),
      endDate: dayjs("2026-11-01T02:00").toISOString(),
    });
  });

  it("is no move when it is dropped on its own day", () => {
    expect(movedToDay(review, "2026-11-12")).toBeNull();
  });
});

describe("splitHalves", () => {
  it("files a meeting under the half it starts in, noon being the second", () => {
    const pastNoon = meeting("past noon", "2026-11-12T11:59", "2026-11-12T13:00");
    const atNoon = meeting("at noon", "2026-11-12T12:00", "2026-11-12T12:30");
    expect(splitHalves([atNoon, pastNoon])).toEqual({ am: [pastNoon], pm: [atNoon] });
  });
});

describe("halfOpening", () => {
  it("opens a half at the hour someone would have typed", () => {
    expect(halfOpening("2026-11-12", DayHalf.AM)).toBe(dayjs("2026-11-12T09:00").toISOString());
    expect(halfOpening("2026-11-12", DayHalf.PM)).toBe(dayjs("2026-11-12T14:00").toISOString());
  });
});

describe("dayTimesheetMarker", () => {
  it("lets pending beat filled when a day has both", () => {
    expect(dayTimesheetMarker([
      { lifecycle: MeetingLifecycle.COMPLETED, pendingTimesheetNames: [] },
      { lifecycle: MeetingLifecycle.COMPLETED, pendingTimesheetNames: ["Alex"] },
    ])).toBe(TimesheetState.PENDING);
  });

  it("shows someone on the meeting their own state, not the team's", () => {
    const meetings = [{
      lifecycle: MeetingLifecycle.COMPLETED,
      pendingTimesheetNames: ["Alex"],
      attendees: [{ id: "me", name: "Sam", pendingTimesheet: false }, { id: "a", name: "Alex", pendingTimesheet: true }],
    }];
    expect(dayTimesheetMarker(meetings, "me")).toBe(TimesheetState.FILLED);
    expect(dayTimesheetMarker(meetings)).toBe(TimesheetState.PENDING);
  });

  it("is filled only when every held meeting is logged, and nothing for a day still to come", () => {
    expect(dayTimesheetMarker([{ lifecycle: MeetingLifecycle.COMPLETED, pendingTimesheetNames: [] }])).toBe(TimesheetState.FILLED);
    expect(dayTimesheetMarker([{ lifecycle: MeetingLifecycle.SCHEDULED, pendingTimesheetNames: undefined }])).toBeNull();
  });
});

describe("meetingStatusesOf", () => {
  const held = { lifecycle: MeetingLifecycle.COMPLETED, loggedMinutes: 30, pendingTimesheetNames: [] };
  const owed = { ...held, loggedMinutes: 0, pendingTimesheetNames: ["Alex"] };

  it("lists time and minutes together when both are owed", () => {
    expect(meetingStatusesOf({ ...owed, stage: MeetingStage.MOM_PENDING }))
      .toEqual([MeetingStatus.TIME_PENDING, MeetingStatus.MOM_PENDING]);
  });

  it("splits minutes and tasks into their own columns", () => {
    // MoM lines exist but aren't finalized: still pending.
    expect(meetingStatusesOf({ ...held, stage: MeetingStage.COMPLETED }))
      .toEqual([MeetingStatus.TIME_LOGGED, MeetingStatus.MOM_PENDING]);
    const final = { ...held, momFinalized: true };
    expect(meetingStatusesOf({ ...final, stage: MeetingStage.COMPLETED, tasksAssigned: 2 }))
      .toEqual([MeetingStatus.TIME_LOGGED, MeetingStatus.MOM_DONE, MeetingStatus.TASKS_ASSIGNED]);
    expect(meetingStatusesOf({ ...final, stage: MeetingStage.TASKS_PENDING, tasksPending: 1 }))
      .toEqual([MeetingStatus.TIME_LOGGED, MeetingStatus.MOM_DONE, MeetingStatus.TASKS_PENDING]);
    expect(meetingStatusesOf({ ...final, stage: MeetingStage.COMPLETED }))
      .toEqual([MeetingStatus.TIME_LOGGED, MeetingStatus.MOM_DONE]);
  });

  it("judges a site visit by its report, not its minutes", () => {
    const visit = { ...held, meetingType: "SITE_VISIT", stage: MeetingStage.MOM_PENDING };
    expect(meetingStatusesOf(visit)).toEqual([MeetingStatus.TIME_LOGGED, MeetingStatus.REPORT_PENDING]);
    expect(meetingStatusesOf({ ...visit, reportFiled: true })).toEqual([MeetingStatus.TIME_LOGGED, MeetingStatus.REPORT_FILED]);
  });

  it("counts a 0 h 0 m entry as logged", () => {
    expect(isAwaitingTime({ lifecycle: MeetingLifecycle.COMPLETED, loggedMinutes: 0, loggedBy: 1 })).toBe(false);
  });

  it("shows N/A in place of what the organizer marked not applicable", () => {
    expect(meetingStatusesOf({ ...owed, stage: MeetingStage.MOM_PENDING, logNotApplicable: true, momNotApplicable: true, taskNotApplicable: true }))
      .toEqual([MeetingStatus.NOT_APPLICABLE, MeetingStatus.NOT_APPLICABLE, MeetingStatus.NOT_APPLICABLE]);
  });

  it("asks an upcoming meeting only for its agenda, and a cancelled one for nothing", () => {
    expect(meetingStatusesOf({ lifecycle: MeetingLifecycle.SCHEDULED, stage: MeetingStage.AGENDA_NEEDED })).toEqual([MeetingStatus.AGENDA_PENDING]);
    expect(meetingStatusesOf({ ...owed, lifecycle: MeetingLifecycle.CANCELLED, stage: MeetingStage.MOM_PENDING })).toEqual([MeetingStatus.CANCELLED]);
  });
});

describe("timesheetStateOf", () => {
  it("does not guess for a cancelled meeting, or when an older server sends no pending list", () => {
    expect(timesheetStateOf({ lifecycle: MeetingLifecycle.CANCELLED, pendingTimesheetNames: [] })).toBeNull();
    expect(timesheetStateOf({ lifecycle: MeetingLifecycle.COMPLETED })).toBeNull();
  });
});

describe("toEditableMeeting", () => {
  it("reads the invited people from JSON, and from the comma list of older rows", () => {
    const row = { ...meeting("m", "2026-11-12T10:00", "2026-11-12T11:00"), title: "Review", isOnline: false };
    const editable = toEditableMeeting({ ...row, participants: '["a","b"]', externalParticipants: "c, d" });
    expect(editable).toMatchObject({ participantIds: ["a", "b"], externalParticipantIds: ["c", "d"] });
    expect(toEditableMeeting(row).participantIds).toEqual([]);
  });
});
