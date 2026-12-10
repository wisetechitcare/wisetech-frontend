import dayjs from 'dayjs';

/** The fields the meeting actions decide on — any meeting row carries them. */
export interface MeetingActionTarget {
    id: string;
    title: string;
    startDate: string;
    /** SCHEDULED | COMPLETED | CANCELLED, derived server-side. */
    lifecycle?: string;
    loggedMinutes?: number;
    /** The organizer. */
    employeeId?: string;
    /** Server-derived: organizer or a manager of the meeting's project. */
    canManage?: boolean;
    meetingType?: string | null;
    seriesId?: string | null;
}

/** The meeting records the ⋯ menu opens in place: agenda items, minutes, a site visit's report. */
export type MeetingRecordKind = 'agenda' | 'mom' | 'report';

export interface MeetingActionHandlers<T extends MeetingActionTarget> {
    onRemind?: (m: T) => void;
    onLogTime?: (m: T) => void;
    onEdit?: (m: T) => void;
    onCancel?: (payload: { id: string; cancelled: boolean; seriesId?: string | null }) => void;
    onDelete?: (id: string, seriesId?: string | null) => void;
    onRecords?: (m: T, kind: MeetingRecordKind) => void;
}

export type MeetingActionKey = 'detail' | 'agenda' | 'mom' | 'logTime' | 'remind' | 'edit' | 'cancel' | 'delete';

/** Matches the API refusal from `canManageMeeting`. */
export const MEETING_MANAGE_DENIED =
    'Only the meeting organizer or a manager of its project can change it.';

const NOT_ON_THIS_PAGE = "This action isn't available on this page.";

export const canManageMeetingRow = (m: MeetingActionTarget, viewerEmployeeId?: string): boolean => {
    if (typeof m.canManage === 'boolean') return m.canManage;
    if (!viewerEmployeeId) return false;
    return m.employeeId === viewerEmployeeId;
};

export const isSiteVisit = (m: MeetingActionTarget) => m.meetingType === 'SITE_VISIT';

/**
 * Why each action can't be taken right now; null means it can. Every action is always
 * listed, so a blocked one explains itself instead of disappearing.
 */
export const meetingActionBlocks = <T extends MeetingActionTarget>(
    m: T,
    viewerEmployeeId: string | undefined,
    h: MeetingActionHandlers<T>,
    now: number = Date.now(),
): Record<MeetingActionKey, string | null> => {
    const cancelled = m.lifecycle === 'CANCELLED';
    const ended = m.lifecycle === 'COMPLETED';
    const started = dayjs(m.startDate).valueOf() <= now;
    const manage = canManageMeetingRow(m, viewerEmployeeId);

    const edit = !h.onEdit ? "You don't have permission to edit meetings here."
        : cancelled ? 'Restore this meeting before changing it.'
        : !manage ? MEETING_MANAGE_DENIED
        : null;

    // Agenda, minutes and site report: the server decides who may write them (invitees with
    // Write on Meetings too), so only the cancelled check is made here — the dialog asks the rest.
    return {
        detail: cancelled ? 'A cancelled meeting has no agenda or minutes to open.' : null,
        agenda: !h.onRecords ? NOT_ON_THIS_PAGE
            : cancelled ? 'Restore this meeting before adding to its agenda.'
            : null,
        mom: !h.onRecords ? NOT_ON_THIS_PAGE
            : cancelled ? `Restore this meeting before writing its ${isSiteVisit(m) ? 'site report' : 'minutes'}.`
            : null,
        edit,
        logTime: !h.onLogTime ? NOT_ON_THIS_PAGE
            : cancelled ? "Time can't be logged against a cancelled meeting."
            : !ended ? 'You can log time once the meeting has ended.'
            : null,
        remind: !h.onRemind ? NOT_ON_THIS_PAGE
            : cancelled ? 'This meeting is cancelled.'
            : ended ? 'This meeting has already ended.'
            : started ? 'This meeting has already started.'
            : null,
        cancel: !h.onCancel ? "You don't have permission to cancel meetings here."
            : !manage ? MEETING_MANAGE_DENIED
            : !cancelled && (m.loggedMinutes ?? 0) > 0
                ? 'Time has been logged against this meeting, so it cannot be cancelled. Remove the timesheets first.'
            : null,
        // Organizer only — the server's delete refuses everyone else, managers included.
        delete: !h.onDelete ? "You don't have permission to delete meetings."
            : !viewerEmployeeId || m.employeeId !== viewerEmployeeId ? 'Only the meeting organizer can delete it.'
            : null,
    };
};
