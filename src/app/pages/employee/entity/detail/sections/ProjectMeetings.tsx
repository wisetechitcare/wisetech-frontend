import { useSeriesScope } from '@app/pages/employee/meetingSeriesScope';
import React, { useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { RootState } from '@redux/store';
import MeetingsList, { toEditableMeeting } from '@app/modules/common/components/MeetingsList';
import MeetingDialog from '@app/pages/employee/MeetingDialog';
// The SAME form the timesheet uses. There were two, writing the same Timesheet row
// through different endpoints, so what logging an hour asked you depended on which
// screen you started from.
import NewTimeLogForm from '@app/pages/employee/timesheet/employeetimesheet/component/NewTimeLogForm';
import MeetingRemindersDialog from '@app/pages/employee/MeetingRemindersDialog';
import ProjectMomRegister from './ProjectMomRegister';
import ProjectSiteVisits from './ProjectSiteVisits';
import { deleteMeeting, setMeetingCancelled, updateMeeting } from '@services/employee';
import { errorConfirmation, successConfirmation } from '@utils/modal';
import { confirmDialog, showDialog } from '@app/modules/common/components/ui';
import { apiErrorMessage } from '@app/pages/employee/tasks/taskDomain';
import { hasPermission } from '@utils/authAbac';
import { canSection } from '@utils/can';
import { permissionConstToUseWithHasPermission, resourceNameMapWithCamelCase } from '@constants/statistics';

type Props =
    /** `leadName` only when the row is still a lead — see MeetingFormBody's prop of that name. */
    | { leadId: string; leadName?: string; contact?: never }
    | { leadId?: never; leadName?: never; contact: { id: string; fullName: string; profilePhoto?: string | null } };

/**
 * A project's — or a contact's — Meetings tab.
 *
 * The list is the same `MeetingsList` the calendar renders; this supplies the ACTIONS, which
 * the project tab previously had none of. Editing, cancelling and dragging worked on the
 * calendar's copy and silently did nothing here, so what a meeting could do depended on which
 * screen you happened to be looking at it from. The contact tab had the same gap, so it reuses
 * this rather than growing a third copy of the wiring.
 *
 * The API decides who may actually change a meeting — organizer, or a manager of its project —
 * so offering the actions here is not a widening of permission, only of reach. A refusal comes
 * back in the server's own words. Creating is gated like the calendar's, on the meeting
 * create permission.
 *
 * A new meeting opens already tied to where it was booked from: the project (locked), or the
 * contact as an external participant — so it shows up on this tab once saved.
 */
const ProjectMeetings: React.FC<Props> = ({ leadId, leadName, contact }) => {
    const currentEmployeeId = useSelector((s: RootState) => s.employee.currentEmployee.id);
    const [reloadToken, setReloadToken] = useState(0);
    const [editing, setEditing] = useState<ReturnType<typeof toEditableMeeting> | null>(null);
    const [open, setOpen] = useState(false);
    // The day the day-dialog's "Book AM/PM" came from; null → the form opens on now.
    const [createOn, setCreateOn] = useState<string | null>(null);
    // Project tab only; the contact tab keeps its actions.
    const canWrite = !leadId || canSection('projects', 'write');
    const canCreate = hasPermission(resourceNameMapWithCamelCase.meeting, permissionConstToUseWithHasPermission.create);
    const canDelete = hasPermission(resourceNameMapWithCamelCase.meeting, permissionConstToUseWithHasPermission.deleteOwn);
    // Keyed on the fields, not the object: the contact page builds a fresh one every render.
    const { id: contactId, fullName, profilePhoto } = contact ?? {};
    const invitee = useMemo(
        () => (contactId ? { id: contactId, name: fullName || 'Contact', avatar: profilePhoto } : undefined),
        [contactId, fullName, profilePhoto],
    );
    const [logging, setLogging] = useState<any>(null);
    const [reminding, setReminding] = useState<any>(null);

    const seriesScope = useSeriesScope();

    const reload = () => setReloadToken((n) => n + 1);

    const handleCancel = async ({ id, cancelled, seriesId }: { id: string; cancelled: boolean; seriesId?: string | null }) => {
        // A repeating meeting: which occurrences (Google-style).
        const scope = seriesId
            ? await seriesScope.ask({ title: cancelled ? 'Cancel recurring event' : 'Restore recurring event' })
            : undefined;
        if (scope === null) return;
        if (!cancelled) {
            await setMeetingCancelled(id, currentEmployeeId, false, undefined, scope)
                .then(() => { successConfirmation('Meeting restored'); reload(); })
                .catch((error) => errorConfirmation(apiErrorMessage(error, 'Could not restore the meeting.')));
            return;
        }
        const result = await showDialog({
            variant: 'warning',
            title: 'Cancel this meeting?',
            message: 'It leaves the calendar, and stays on this project record as a cancelled meeting.',
            input: { placeholder: 'Reason (optional)' },
            confirmLabel: 'Cancel meeting',
            cancelLabel: 'Keep it',
        });
        if (!result.isConfirmed) return;
        try {
            await setMeetingCancelled(id, currentEmployeeId, true, result.value || undefined, scope);
            successConfirmation('Meeting cancelled');
            reload();
        } catch (error) {
            errorConfirmation(apiErrorMessage(error, 'Could not cancel the meeting.'));
        }
    };

    /** The grid has already worked out the new start/end — day moved, clock untouched. */
    const handleReschedule = async (m: any, next: { startDate: string; endDate: string }) => {
        try {
            await updateMeeting(m.id, currentEmployeeId, {
                title: m.title,
                description: m.description || '',
                startDate: next.startDate,
                endDate: next.endDate,
                // The MODE, not just the boolean. A drag re-sends the whole row, and
                // `isOnline` alone reads as an explicit "this is an online meeting" — which
                // would quietly turn a HYBRID meeting into an online one for the crime of
                // being moved half an hour. Both halves of "where" go along untouched; the
                // server blanks whichever the mode does not own.
                meetingMode: m.meetingMode,
                isOnline: m.isOnline,
                meetingLink: m.meetingLink || undefined,
                location: m.location || undefined,
                participants: m.participants || undefined,
                externalParticipants: m.externalParticipants || undefined,
                projectId: m.projectId || undefined,
                // A drag is a quick correction; mailing everyone on every nudge is how people
                // learn to ignore meeting mail.
                notifyIds: [],
            });
            successConfirmation(`Moved to ${dayjs(next.startDate).format('DD MMM')}`);
            reload();
        } catch (error) {
            errorConfirmation(apiErrorMessage(error, 'Could not move the meeting.'));
        }
    };

    // Delete sits beside Cancel/Restore, so a cancelled meeting can be removed for good.
    const handleDelete = async (meetingId: string, seriesId?: string | null) => {
        const scope = seriesId ? await seriesScope.ask({ title: 'Delete recurring event' }) : undefined;
        if (scope === null) return;
        const confirmed = await confirmDialog({
            title: 'Delete this meeting?',
            text: 'It is removed for good. A deleted site visit no longer counts towards the visit numbers.',
            confirmText: 'Delete',
            danger: true,
        });
        if (!confirmed) return;
        try {
            await deleteMeeting(meetingId, currentEmployeeId, scope);
            successConfirmation('Meeting deleted.');
            reload();
        } catch (error) {
            errorConfirmation(apiErrorMessage(error, 'Could not delete the meeting.'));
        }
    };

    return (
        <>
            <MeetingsList
                mode={contactId ? 'contact' : 'project'}
                targetId={contactId ?? leadId!}
                reloadToken={reloadToken}
                viewerEmployeeId={currentEmployeeId}
                onCreate={canCreate ? (startIso) => { setEditing(null); setCreateOn(startIso ?? null); setOpen(true); } : undefined}
                onEdit={canWrite ? (m) => { setEditing(toEditableMeeting(m)); setCreateOn(null); setOpen(true); } : undefined}
                onCancel={canWrite ? handleCancel : undefined}
                onDelete={canDelete ? handleDelete : undefined}
                onReschedule={canWrite ? handleReschedule : undefined}
                onLogTime={(m) => setLogging(m)}
                onRemind={(m) => setReminding(m)}
            />

            {/* Project tab only — a contact's meetings span projects, so a per-project MoM count means nothing there. */}
            {/* Project tab only, like the MoM register below. Hides itself when the project has no site visits. */}
            {leadId && <ProjectSiteVisits projectId={leadId} reloadToken={reloadToken} canEdit={canWrite} />}
            {leadId && <ProjectMomRegister projectId={leadId} reloadToken={reloadToken} canEdit={canWrite} />}


            {seriesScope.dialog}
            <NewTimeLogForm
                key={logging?.id ?? 'none'}
                show={!!logging}
                prefilledMeetingId={logging?.id}
                onClose={() => { setLogging(null); reload(); }}
            />

            <MeetingRemindersDialog
                open={!!reminding}
                meeting={reminding}
                employeeId={currentEmployeeId}
                onClose={() => setReminding(null)}
            />

            {/* Keyed on the meeting so opening a second one refills rather than showing the
                first one's values — the form prefills on mount. The picked day is in the key
                too: the form reads its opening times once, on mount. */}
            <MeetingDialog
                key={editing?.id ?? `new:${createOn ?? 'now'}`}
                open={open}
                editing={editing}
                onClose={() => setOpen(false)}
                onSaved={() => { setOpen(false); reload(); }}
                selectedDateTimeInfo={{ startStr: createOn ?? dayjs().toISOString() }}
                defaultProjectId={leadId}
                lockProject={!!leadId}
                leadName={leadName}
                defaultExternalParticipant={invitee}
            />
        </>
    );
};

export default ProjectMeetings;
