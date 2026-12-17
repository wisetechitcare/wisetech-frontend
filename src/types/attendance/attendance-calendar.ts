/** Exactly one per day, as the server resolved it. The browser never derives it again. */
export enum DayStatus {
  PRESENT = "present",
  ABSENT = "absent",
  LEAVE = "leave",
  HALF_DAY = "half_day",
  HOLIDAY = "holiday",
  WEEKLY_OFF = "weekly_off",
  NOT_EMPLOYED = "not_employed",
  FUTURE = "future",
  /** Today with no punch yet: not an absence until the day ends. */
  PENDING = "pending",
}

/** Any number per day, beside the status. */
export enum DayModifier {
  LATE_IN = "late_in",
  EARLY_IN = "early_in",
  EARLY_OUT = "early_out",
  LATE_OUT = "late_out",
  MISSING_CHECK_IN = "missing_check_in",
  MISSING_CHECK_OUT = "missing_check_out",
  REGULARIZED = "regularized",
  REQUEST_PENDING = "request_pending",
  REQUEST_REJECTED = "request_rejected",
  WORKED_ON_OFF_DAY = "worked_on_off_day",
  OVERTIME = "overtime",
  REMOTE = "remote",
  ON_SITE = "on_site",
  /** The late mark was waived because the night before ran long. */
  LATE_NIGHT_WAIVER = "late_night_waiver",
  /** Checked in today and not out yet. */
  IN_PROGRESS = "in_progress",
}

export enum ShiftSource {
  DAY_WISE_SHIFT = "day_wise_shift",
  COMPANY_DEFAULT = "company_default",
  OVERRIDE = "override",
}

export enum LeaveSession {
  FIRST_HALF = "first_half",
  SECOND_HALF = "second_half",
}

export enum DayRequestKind {
  CHECK_IN = "check_in",
  CHECK_OUT = "check_out",
  BOTH = "both",
}

export enum DayRequestStatus {
  PENDING = "pending",
  APPROVED = "approved",
  REJECTED = "rejected",
}

/** Why the server would refuse a correction. */
export enum CorrectionRefusal {
  NOT_EMPLOYED = "not_employed",
  FUTURE = "future",
  OUTSIDE_WINDOW = "outside_window",
  DAY_TYPE = "day_type",
}

export interface CalendarDay {
  /** `YYYY-MM-DD` in the employee's branch timezone. */
  date: string;
  status: DayStatus;
  modifiers: DayModifier[];
  /** False for the days of the months around it. */
  inMonth: boolean;

  actual: {
    checkIn: string | null;
    checkOut: string | null;
    minutesWorked: number | null;
  };
  /** The shift the day was judged against. */
  expected: {
    checkIn: string | null;
    checkOut: string | null;
    source: ShiftSource | null;
  };

  leave?: {
    type: string;
    fraction: 0.5 | 1;
    session: LeaveSession | null;
    leaveId: string;
  };
  holiday?: { name: string; observedIn: string | null };
  request?: {
    id: string;
    /** One request can carry both halves, which `kind` alone cannot say. */
    hasCheckIn: boolean;
    hasCheckOut: boolean;
    /** The requested times, `HH:mm`. */
    checkIn: string | null;
    checkOut: string | null;
    kind: DayRequestKind;
    status: DayRequestStatus;
    stage: string | null;
  };

  workMode: string | null;
  lateMark?: {
    isLate: boolean;
    rule: string;
    reason: string;
    lateMinutes: number;
    thresholdLabel: string;
  };
  canRaiseCorrection?: boolean;
  correctionRefusedReason?: CorrectionRefusal;
  /** First day the correction window accepts; absent when there is no limit. */
  correctionEarliestDate?: string;
}

export interface CalendarSummary {
  present: number;
  leave: number;
  absent: number;
  late: number;
  missingPunch: number;
  pending: number;
  workedOffDays: number;
  holidays: number;
  weeklyOffs: number;
  minutesWorked: number;
}

export type LegendKey = DayStatus | DayModifier;

export interface LegendEntry {
  key: LegendKey;
  label: string;
  count: number;
}

export interface AttendanceCalendarResponse {
  month: string;
  timezone: string;
  employeeId: string;
  days: CalendarDay[];
  summary: CalendarSummary;
  legend: LegendEntry[];
}
