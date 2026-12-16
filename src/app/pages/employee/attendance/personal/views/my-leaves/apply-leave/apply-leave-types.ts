import type { ReactNode } from "react";

import type { LeaveResult } from "@/app/pages/employee/attendance/personal/views/my-leaves/useApplyLeave";
import type { HalfDaySession } from "@/models/employee";

export enum LeaveDialogMode {
  APPLY = "apply",
  VIEW = "view",
  EDIT = "edit",
}

export interface ExistingLeaveSegment {
  id?: string;
  leaveType: string;
  days: number;
  isPaid: boolean;
  dateFrom?: string | null;
  dateTo?: string | null;
  isHalfDay?: boolean;
  halfDaySession?: HalfDaySession | null;
  status?: number; // 0 pending, 1 approved, 2 rejected
}

export interface ExistingLeaveView {
  id?: string; // a LeaveTracker segment id
  requestGroupId?: string;
  dateFrom: string;
  dateTo: string;
  reason?: string | null;
  isHalfDay?: boolean;
  halfDaySession?: HalfDaySession | null;
  status?: number; // 0 pending, 1 approved, 2 rejected; only pending is editable
  canDelete?: boolean;
  segments?: ExistingLeaveSegment[];
}

export interface ApplyLeaveProps {
  onClose: () => void;
  mode?: LeaveDialogMode;
  existing?: ExistingLeaveView;
  onEdit?: () => void;
  onDeleteSegment?: (segmentId: string) => void;
  /** Preselected day, `YYYY-MM-DD`. */
  initialDate?: string;
  /** Set when an admin applies for someone else. */
  target?: LeaveTarget;
  /** Shown in the footer in view mode, e.g. Approve and Reject. */
  reviewActions?: ReactNode;
  /** In view mode, shows the request's real approval chain instead of a preview. */
  approvalInstanceId?: string;
}

export interface LeaveTarget {
  employeeId: string;
  branchId?: string;
  dateOfJoining?: string | Date | null;
  workingAndOffDays?: string | Record<string, string> | null;
}

export interface CompactProps {
  compact?: boolean;
}

export interface SessionButtonsProps {
  value: HalfDaySession | null;
  onPick: (session: HalfDaySession) => void;
  lockPM?: boolean;
}

export interface BoundaryHalfProps {
  label: string;
  value: HalfDaySession | null;
  onChange: (session: HalfDaySession | null) => void;
  lockPM?: boolean;
}

export interface CardHeadProps {
  icon: ReactNode;
  title: string;
  tint: string;
  right?: ReactNode;
}

export interface AttachmentsProps {
  idSuffix: string;
}

export interface BlockingAlertsProps {
  spaced?: boolean;
}

export interface SuccessProps {
  sheet?: boolean;
  result: LeaveResult;
}
