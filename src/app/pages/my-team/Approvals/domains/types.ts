/**
 * Approval-domain contract.
 *
 * The approval queue is generic: it renders rows and defers every domain-specific decision to the
 * domain registered for that `workflowType`. A domain declares its own CANONICAL detail component
 * — the same one the rest of the app already uses for that record (leave → ApplyLeave,
 * reimbursement → BatchDetailModal) — so the queue never grows a second, divergent viewer.
 *
 * Adding a new workflow type = add one entry to `registry.ts`. Nothing else changes.
 */
import type { ComponentType } from 'react';
import type { SemanticTone } from '@app/theme/tokens';

/** One leave segment within a multi-segment (sandwich) group request. */
export interface ApprovalLeaveSegment {
    id?: string;
    leaveType?: string | null;
    isPaid?: boolean;
    days?: number;
    dateFrom?: string | null;
    dateTo?: string | null;
    /** 0 = pending · 1 = approved · 2 = rejected (per-segment bifurcation). */
    status?: number;
}

/**
 * The flat, union-of-all-domains payload from `approvalService.fetchRequestDetails`. Every field is
 * optional because one backend function serves five request models; a domain reads only its own.
 */
export interface ApprovalRequestDetails {
    subType?: string | null;
    dateFrom?: string | null;
    dateTo?: string | null;
    reason?: string | null;
    description?: string | null;
    isHalfDay?: boolean | null;
    halfDaySession?: string | null;
    totalAmount?: number | string | null;
    totalRequests?: number | null;
    checkIn?: string | null;
    checkOut?: string | null;
    checkInLocation?: string | null;
    checkOutLocation?: string | null;
    checkInCoords?: { lat: number; lng: number } | null;
    checkOutCoords?: { lat: number; lng: number } | null;
    submittedAt?: string | null;
    segments?: ApprovalLeaveSegment[] | null;
    totalDays?: number | null;
    paidDays?: number | null;
    unpaidDays?: number | null;
    // Reimbursement batch specifics
    submissionId?: string | null;
    pendingCount?: number | null;
    queriedCount?: number | null;
    approvedCount?: number | null;
    rejectedCount?: number | null;
    resubmittedCount?: number | null;
}

export interface ApprovalInstance {
    id: string;
    workflowType: string;
    requestId: string;
    requestModel: string;
    currentLevel: number;
    totalLevels: number;
    status: string;
    createdAt: string;
    employee: {
        id: string;
        branchId?: string;
        dateOfJoining?: string | Date | null;
        /** Profile photo URL. */
        avatar?: string | null;
        users: { firstName: string; lastName: string };
    };
}

export interface ApprovalStep {
    id: string;
    instanceId: string;
    level: number;
    status: string;
    delegatedFrom?: string | null;
    requestDetails?: ApprovalRequestDetails | null;
    /**
     * When THIS approver acted on the step — null while it is still pending. The Resolved lane
     * reads it to date the decision, which is the only clock that means anything once a request
     * is closed. Already returned by `getAllInstancesForApprover` (the step query selects no
     * subset, so every scalar comes back); it was simply never typed.
     */
    actedAt?: string | null;
    instance: ApprovalInstance;
    /**
     * Whose move it is now — the employee while a question is out, otherwise the approver at the
     * instance's current level. Computed server-side from the same rule that picks the tab.
     */
    waitingOn?: { role: 'EMPLOYEE' | 'APPROVER'; name: string | null } | null;
    /**
     * This is a request YOU submitted, listed under "Waiting on others" because it is sitting with
     * an approver. You hold no step on it, so it carries no decision — the card reads it out
     * rather than asking anything of you.
     */
    submittedByMe?: boolean;
}

/**
 * A queue row.
 *
 * It used to carry `_splitStatus`/`_splitCount`/`_splitAmount` — a mixed reimbursement batch was
 * split into a fake "approved" row and a fake "rejected" row, because the queue had no way to say
 * a batch was partly both. The server reports `processingStatus` now, so one approval is one row.
 */
export type DisplayStep = ApprovalStep & { _uid: string };

export interface ApprovalDetailProps {
    step: DisplayStep;
    /** Close the detail view. */
    onClose: () => void;
    /** Re-load the queue — call after any mutation (edit/decision) so the row reflects reality. */
    onDone: () => void;
    /**
     * The viewer holds `approvals.approve.team`, so they may edit this request on behalf of the
     * requester. The backend is the real gate (isAdminOrHR bypasses requireSelf + the
     * hasApproverActed lifecycle gate); this only decides whether to OFFER the affordance.
     */
    canEdit: boolean;
    /**
     * True when the viewer can decide THIS step right now (pending tab + holds the permission).
     * When true the Detail should surface Approve/Reject in-modal so review + decision happen in
     * one place. `onApprove`/`onReject` reuse the queue's own handlers — no parallel decision path.
     */
    canDecide?: boolean;
    onApprove?: () => void;
    onReject?: () => void;
}

export interface ApprovalDomain {
    /** Matches `instance.workflowType`. */
    key: string;
    /** Human label for the Type chip / tab. */
    label: string;
    /** Semantic tone for the Type chip — resolved via `tonePair()`. */
    tone: SemanticTone;
    /** KTIcon name for the domain. */
    icon: string;
    /**
     * The domain's canonical detail view, opened on row click. Omit to fall back to the row's
     * expandable panel (approval progress + audit) with no modal.
     */
    Detail?: ComponentType<ApprovalDetailProps>;
    /** Domain-specific extra columns (e.g. reimbursement's Total Requests / Total Amount). */
    hasBatchColumns?: boolean;
}
