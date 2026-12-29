import { PunchPurposeType } from "@constants/attendance";

export interface IAttendance {
  id: string | undefined;
  employeeId: string | undefined;
  formattedDate: string | undefined;
  date: string;
  day: string;
  checkIn: string;
  checkOut: string;
  status: string;
  duration: string;
  workingMethod?: string;
  checkInLocation?: string;
  checkoutWorkingMethod?: string;
  checkoutWokringMethod?: string;
  checkOutLocation?: string;
  attendanceRequests?: IAttendanceRequests;
  isWeekendOrHoliday?: boolean;
}

export interface IReimbursementsUpdate {
  amount?: string;
  description?: string;
  document?: string;
  employeeId?: string;
  expenseDate?: string;
  fromLocation?: string;
  toLocation?: string;
  id?: string;
  reimbursementTypeId?: string;
  reimbursementType?: {
    id?: string,
    type?: string,
  };
  employee?: {
    employeeCode?: string,
    users?: {
      firstName?: string,
      lastName?: string,
    }
  }
  status?: string | number;
  clientTypeId?: string;
  clientCompanyId?: string;
  projectId?: string;
}

export interface IEmployeesAttendance {
  latitude?: number;
  longitude?: number;
  id: string;
  code: string;
  name: string;
  avatar?: string | null;
  checkIn: string;
  checkOut: string;
  status: string;
  /** Display form, e.g. "8h 27m" or "-NA-". */
  duration: string;
  /** Numeric twin of `duration` in minutes (0 when the day has no complete pair).
   *  Sum this for period totals — never parse `duration` back into a number. */
  durationMinutes?: number;
  workingMethod: string;
  location: string;
  day: string;
  employeeId?: string;
  isWeekendOrHoliday?: boolean;
  checkOutLatitude?: number;
  checkOutLongitude?: number;
  checkOutLocation?: string;
  checkInLocation?: string;
  date?: string;
  leaveType?: string;
  checkoutWorkingMethod?: string;
  /** What the punch was for, worded by the server; null when no one stated one. */
  purposeSummary?: string | null;
  purposeType?: PunchPurposeType | null;
  purposeLabel?: string | null;
}

export interface WorkingMethod {
  id?: string,
  type: string,
  companyId?: string
}

export interface Attendance {
  id: string,
  employeeId: string,
  checkIn: string,
  checkOut: string,
  latitude: number,
  longitude: number,
  remarks: string | null,
  /** What the punch was for, worded by the server on the admin boards; null when no one stated one. */
  purposeSummary?: string | null,
  leaveTrackedId: string | null,
  checkInLocation: string,
  checkOutLocation?: string,
  checkOutLatitude?: number,
  checkOutLongitude?: number,
  workingMethodId?: string,
  workingMethod: WorkingMethod,
  checkoutWorkingMethodId?:string,
  checkoutWorkingMethod?:WorkingMethod
}

export interface AttendanceRecords {
  totalWorkingTimeMinutes: number,
  totalExtraWorkingDays: number,
  leaveDays: number,
  lateDays: number,
}

export interface LeaveOptions {
  leaveType: string;
  canApprove: string
}

export interface Leaves {
  id: string,
  dateFrom: string,
  dateTo: string,
  employeeId: string,
  leaveTypeId: string,
  reason: string | null,
  status: number,
  leaveOptions: LeaveOptions
}

export interface DynamicFieldConfig {
  name: string;
  value: number;
  type: 'percentage' | 'number';
  isActive?: boolean;
  earned?: number;
}

export interface IGrossPayDeductions {
  employeeId: string,
  month: number,
  year: number,
  advancedLoan?: number,
  deductionsOthers?: number,
  foodExpenses?: number,
  grossPayOthers?: number,
  retention?: number,
  grossPayConfigJson?: Record<string, DynamicFieldConfig>,
  deductionsConfigJson?: Record<string, DynamicFieldConfig>
}

export interface IGrossPayConfiguration {
  employeeId: string;
  month: number;
  year: number;
  configuration: Record<string, DynamicFieldConfig>;
}

export interface IGrossPayConfigurationResponse {
  id: string;
  employeeId: string;
  month: number;
  year: number;
  configurationJson: Record<string, DynamicFieldConfig>;
  createdBy?: string;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IGrossPayConfigurationHistoryResponse {
  configurations: IGrossPayConfigurationResponse[];
  totalCount: number;
}

export interface IValidationResult {
  isValid: boolean;
  error?: string;
}

export interface IDeductionConfiguration {
  employeeId: string;
  month: number;
  year: number;
  configuration: Record<string, DynamicFieldConfig>;
}

export interface IDeductionConfigurationResponse {
  id: string;
  employeeId: string;
  month: number;
  year: number;
  configurationJson: Record<string, DynamicFieldConfig>;
  createdBy?: string;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IDeductionConfigurationHistoryResponse {
  configurations: IDeductionConfigurationResponse[];
  totalCount: number;
}

export interface IPayment {
  id: string,
  employeeId: string,
  amountPaid: number,
  month: number,
  year: number,
  companyId: string,
  createdAt: string,
  paidAt: string,
  paymentMethod?: 'CASH' | 'BANK_TRANSFER' | 'CHEQUE' | 'UPI',
  transactionId?: string,
  remarks?: string,
}

export interface CustomLeaves {
  dateFrom?: string;
  dateTo?: any;
  id: string,
  date: string,
  employeeId: string,
  leaveTypeId: string,
  reason: string | null,
  status: number,
  isHalfDay?: boolean,
  halfDaySession?: string | null,
  leaveOptions: LeaveOptions
}

export interface ITodayAttendance {
  id: string;
  name: string;
  date: string;
  day: string;
  checkIn: string;
  checkOut: string;
  duration: string;
  status: string;
  work: string;
  location: string;
}

export interface IWeeklyAttendance {
  id: string;
  name: string;
  mon: string;
  tue: string;
  wed: string;
  thu: string;
  fri: string;
  sat: string;
  sun: string;
  total: number;
  present: number;
  late: number;
  extra: number;
}

export interface ILeaves {
  id?: string;
  date: string;
  day: string;
  dateFrom?: string;
  dateTo?: string;
  type: string;
  remark: string | null;
  reason?: string | null;
  status: string;
  statusNumber?: number;
  leaveTypeId?: string;
  employeeId?: string;
  isHalfDay?: boolean;
  halfDaySession?: string | null;
  createdAt?: string;
  updatedAt?: string;
  approvedByName?: string;
  rejectedByName?: string;
  hasApprovalInstance?: boolean;
}

/** What an On-site or Hybrid punch says it was for; the label is the server's, never sent. */
export interface PunchPurposeFields {
  purposeType?: PunchPurposeType;
  purposeLeadId?: string;
  /** The optional note, or the explanation when the purpose is Other. */
  remarks?: string;
}

/** What the server reports a day's punch was for, so the check-out starts from it. */
export interface SavedPunchPurpose {
  purposeType: PunchPurposeType;
  purposeLeadId: string | null;
  purposeLabel: string | null;
  note: string | null;
}

/** One project or lead the signed-in person may name as the purpose of a punch. */
export interface PunchPurposeOption {
  id: string;
  label: string;
  status: string | null;
}

export interface ICheckInPayload extends PunchPurposeFields {
  employeeId: string;
  latitude: number;
  longitude: number;
  checkIn: Date;
  verificationId?: string;
  workingMethodId?: string;
  checkInLocation?: string;
  /** Device-reported accuracy in metres. The server caps how much of it the fence believes. */
  accuracyMeters?: number;
}

export interface ICheckOutPayload extends PunchPurposeFields {
  attendanceId: string | undefined;
  latitude: number;
  longitude: number;
  checkOut: Date;
  checkOutLocation?: string;
  verificationId?: string;
}

export interface IValidateTokenInOut {
  id: string;
  token: string;
}

/** A leave attachment. Stored private in S3 (key); `url` is a short-lived presigned link. */
export interface LeaveDocument {
  key?: string;
  url?: string;
  name: string;
  size?: number;
  contentType?: string;
}

export enum HalfDaySession {
  AM = 'AM',
  PM = 'PM',
}

export interface ILeaveRequest {
  employeeId: string;
  /** Optional when autoAllocate is true — the engine picks the type(s). */
  leaveTypeId?: string;
  dateFrom: string;
  dateTo: string;
  reason?: string;
  status: number;
  isHalfDay?: boolean;
  halfDaySession?: HalfDaySession;
  /** Half days at the ends of a range. On an edit, null clears the stored one. */
  firstDayHalf?: HalfDaySession | null;
  lastDayHalf?: HalfDaySession | null;
  /** When true, the backend splits the range across paid balances by priority, then Unpaid. */
  autoAllocate?: boolean;
  /** Uploaded attachment metadata to persist on the leave row. */
  documents?: LeaveDocument[];
}

export interface IReimbursements {
  id: number;
  ID?: string;
  name?: string;
  date: string;
  day: string;
  note: string;
  type: string;
  amount: number;
  status: string;
}
export interface IReimbursementsCreate {
  reimbursementTypeId: string,
  expenseDate: string,
  fromLocation?: string,
  toLocation?: string,
  connectionType?: string,
  connectedPerson?: string,
  amount: number | undefined,
  document?: string,
  description: string,
}

export interface IReimbursementTypeFetch {
  id: string,
  type: string,
  icon?: string,
  isActive?: boolean,
  amountLimit?: number | null,
}
export interface IReimbursementTypeCreate {
  type: string,
  icon?: string,
  amountLimit?: number | null,
}

export interface IReimbursementsFetch {
  amount?: string;
  description?: string;
  document?: string;
  employeeId?: string;
  expenseDate?: string;
  fromLocation?: string;
  toLocation?: string;
  id?: string;
  reimbursementTypeId?: string;
  reimbursementType?: {
    id?: string,
    type?: string,
  };
  employee?: {
    employeeCode?: string,
    users?: {
      firstName?: string,
      lastName?: string,
    }
  }
  status: string | number;
  paymentStatus?: string;
  isExceedingLimit?: boolean;
  hasApprovalInstance?: boolean;
  clientTypeId?: string;
  clientCompanyId?: string;
  projectId?: string;
  day?: string;
  type?: string;
  name?: string;
  ID?: string;
  /**
   * What the API actually returns. The model previously declared only `rejectionReason`, which the
   * server has never sent — so every rejected row rendered "N/A" for its reason and the type
   * system agreed with the bug (P1-3). Both spellings are carried because readers exist for each.
   */
  rejectReason?: string | null;
  rejectionReason?: string | null;
  /** Lead-as-master: the submitted `projectId` is resolved to a lead server-side (P1-5). */
  leadId?: string | null;
  lead?: { id?: string; title?: string | null } | null;
  project?: { id?: string; title?: string | null } | null;
  projectTitle?: string | null;
  /** Set by the mappers so a table can render a date while still sorting the real one (P1-7). */
  expenseDateLabel?: string;
  /** The batch this line belongs to — the three-date model (Phase 3). */
  batchId?: string | null;
  batch?: {
    id?: string;
    submissionId?: string;
    submittedAt?: string | null;
    status?: number;
    approvedAt?: string | null;
  } | null;
  submittedAt?: string | null;
  approvedAt?: string | null;
  rejectedAt?: string | null;
}

export interface IReimbursementEmployeeLimit {
  id: string;
  employeeCode?: string;
  name: string;
  reimbursementLimitPerRequest: string | number | null;
}

export enum ReimbursementStatus {
  Pending = "Pending",
  Approved = "Approved",
  Rejected = "Rejected",
}

export interface IReimbursementPayment {
  id: string;
  employeeId: string;
  totalAmount: number;
  totalRequests: number;
  amountPaid: number;
  paymentDate: string;
  paymentMethod: string;
  transactionId?: string;
  remarks?: string;
  status: string;
  processedBy?: string;
  processor?: {
    employeeCode?: string;
    users?: { firstName?: string; lastName?: string };
  };
  createdAt: string;
  updatedAt: string;
  reimbursements?: IReimbursementsFetch[];
}

export interface AttendanceRequest {
  id?: string,
  employeeId: string,
  checkIn?: string,
  checkInLocation?: string,
  checkOut?: string,
  checkOutLocation?: string,
  companyId: string,
  latitude: number,
  longitude: number,
  status: number,
  workingMethodId: string,
  remarks?: string,
  isAdminRaised?: boolean
}

export interface IAttendanceRequests {
  id?: string,
  date: string,
  day: string,
  formattedDate: string,
  checkIn: string,
  checkOut: string,
  rawCheckIn?: string,
  rawCheckOut?: string,
  /** The request's own stored instants and status — see transformAttendanceRequest. */
  requestCheckIn?: string | null,
  requestCheckOut?: string | null,
  requestStatus?: number | null,
  workingMethod: string,
  workingMethodId: string,
  remarks: string,
  /** What an On-site/Hybrid punch was for; absent on requests from before purposes were structured. */
  purposeType?: PunchPurposeType | null,
  purposeLabel?: string | null,
  purposeLeadId?: string | null,
  /** Work mode of the check-out, when it differs from the check-in's. */
  checkoutWorkingMethod?: string | null,
  checkInLocation?: string | null,
  checkOutLocation?: string | null,
  checkOutLatitude?: number | null,
  checkOutLongitude?: number | null,
  /** Filed by a live app punch under Site & Hybrid approval, not as a correction. */
  isPunchApproval?: boolean,
  employeeId: string,
  employeeCode?: string,
  employeeName?: string,
  status: number,
  latitude?: number,
  longitude?: number
  approvedById?: string,
  rejectedById?: string,
  approvedOrRejectedDate?: string,
  hasApprovalInstance?: boolean,
  isAdminRaised?: boolean,
  /** Employee id of the admin who raised this request (only for admin-raised). */
  raisedById?: string | null,
  /** The employee's own branch timezone (IANA), used to correctly parse admin-edited wall-clock times to UTC. */
  employeeTimezone?: string | null,
}

export interface ApprovedAttendanceRequest {
  id?: string,
  requestId?: string,
  employeeId: string,
  checkIn: string,
  checkOut?: string,
  latitude: number,
  longitude: number,
  remarks: string,
  workingMethodId: string
}

export interface Factor {
  factor: string;
  calculatedFrom: string;
  maxValue: number;
  employeesValue: number;
  weightage: number;
  unit: string;
  score: number;
}

export interface KpiModule {
  moduleName: string;
  factors: Factor[];
  totalScore: number;
  maxPossibleScore: number;
  rank: number;
  remark: string;
}
export interface KpiResponse {
  hasError: boolean;
  message: string;
  statusCode: number;
  modules: KpiModule[];
  yourPoints: number;
}

export interface KpiStat {
  label: string;
  employeesValue: number;
  maxValue: number;
  unit?: string;
}

export interface KpiStatsResult {
  workingDays: KpiStat;
  totalWorkingHour: KpiStat;
  extraDays: KpiStat;
  overTime: KpiStat;
  onTimeAttendanceDays: KpiStat;
  lateAttendanceDays: KpiStat;
  totalLateHours: KpiStat;
  editRequestRaised: KpiStat;
  attendanceStreak: KpiStat;
  absentDays: KpiStat;
  totalPaidLeavesTaken: KpiStat;
  totalUnpaidLeavesTaken: KpiStat;
}

export interface IEmployeeLevel {
  id?: string;
  name: string;
  order: number;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ICreateEmployeeLevel {
  name: string;
  order: number;
  isActive?: boolean;
}

export interface IUpdateEmployeeLevel {
  id: string;
  name?: string;
  order?: number;
  isActive?: boolean;
}


