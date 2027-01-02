export const ATTENDANCE_STATUS = {
    PRESENT: 'Present',
    ABSENT: 'Absent',
    CHECK_IN_MISSING: 'Check in missing',
    CHECK_OUT_MISSING: 'Check out missing',
    WEEKEND: 'Weekend',
    LEAVE: 'Leave',
    LEAVE_TYPE: {
        ANNUAL_LEAVE: 'Annual Leave',
        MATERNAL_LEAVE: 'Maternal Leave',
        FLOATER_LEAVE: 'Floater Leave',
        CASUAL_LEAVE: 'Casual Leave',
        SICK_LEAVE: 'Sick Leave',
        UNPAID_LEAVE: 'Unpaid Leave',
    },
    WORKING_WEEKEND: 'Working on weekend',
    MARKED_PRESENT_VIA_REQUEST_RAISED: 'Marked Present Via Request Raised',
    RAISE_REQUEST: 'Present (Raise Request)',
    ADMIN_RAISE_REQUEST: 'Present (Admin Raised)',
    HOLIDAY: 'Holiday',
    ON_LEAVE: 'Leave',
    PENDING_APPROVAL: 'Pending approval'
}

export enum LeaveStatus {
    ApprovalPending = 0,
    Approved = 1,
    Rejected = 2,
    Revoked = 3,
    PendingHR = 4,
}

export const LEAVE_STATUS: { [key in LeaveStatus]: string } = {
    [LeaveStatus.ApprovalPending]: 'Approval Pending',
    [LeaveStatus.Approved]: 'Approved',
    [LeaveStatus.Rejected]: 'Rejected',
    [LeaveStatus.Revoked]: 'Revoked',
    [LeaveStatus.PendingHR]: 'Pending HR',
};

export enum LeaveTypes {
  SICK_LEAVE = "Sick Leaves",
  ANNUAL_LEAVE = "Annual Leaves",
  FLOATER_LEAVE = "Floater Leaves",
  UNPAID_LEAVE = "Unpaid Leaves",
  CASUAL_LEAVE = "Casual Leaves",
  MATERNAL_LEAVE = "Maternal Leaves",
}

export enum WorkingMethod {
    OFFICE = 0,
    ON_SITE = 1,
    REMOTE = 2,
}

/** What an On-site or Hybrid punch was for. The server accepts exactly these. */
export enum PunchPurposeType {
    PROJECT = 'PROJECT',
    LEAD = 'LEAD',
    OTHER = 'OTHER',
}

/** Remarks the server writes on a punch filed without a purpose; not something the employee said. */
export const PUNCH_PLACEHOLDER_REMARKS = [
    'On-site/Hybrid check-in — awaiting approval',
    'On-site/Hybrid check-out — awaiting approval',
];

export const PUNCH_PURPOSE_LABEL: { [key in PunchPurposeType]: string } = {
    [PunchPurposeType.PROJECT]: 'Project',
    [PunchPurposeType.LEAD]: 'Lead',
    [PunchPurposeType.OTHER]: 'Other',
};

export const WORKING_METHOD_STATUS: { [key in WorkingMethod]: string } = {
    [WorkingMethod.OFFICE]: 'Office',
    [WorkingMethod.ON_SITE]: 'On-site',
    [WorkingMethod.REMOTE]: 'Hybrid'
};

export const WORKING_METHOD_TYPE = {
    OFFICE: 'Office',
    ON_SITE: 'On-site',
    REMOTE: 'Hybrid',
}