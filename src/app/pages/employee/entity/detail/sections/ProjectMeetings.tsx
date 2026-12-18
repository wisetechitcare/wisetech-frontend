import React, { useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { useSelector } from 'react-redux';

import MeetingDialog from '@/app/pages/employee/MeetingDialog';
import MeetingsList from '@/components/meetings/MeetingsList';
import NewTimeLogForm from '@/app/pages/employee/timesheet/employeetimesheet/component/NewTimeLogForm';
import MeetingRemindersDialog from '@/app/pages/employee/MeetingRemindersDialog';
import ProjectMomRegister from './ProjectMomRegister';
import ProjectSiteVisits from './ProjectSiteVisits';

import { RootState } from '@/redux/store';
import { type MeetingRow, MeetingsMode, toEditableMeeting } from '@/lib/utils/meetings/meeting-row';
import { useMeetingActions } from '@/hooks/meetings/use-meeting-actions';
import { hasPermission } from '@/utils/authAbac';
import { canSection } from '@/utils/can';
import { permissionConstToUseWithHasPermission, resourceNameMapWithCamelCase } from '@/constants/statistics';

interface ProjectTabProps {
    leadId: string;
    /** Only while the row is still a lead. */
    leadName?: string;
    contact?: never;
}

interface ContactTabProps {
    leadId?: never;
    leadName?: never;
    contact: { id: string; fullName: string; profilePhoto?: string | null };
}

/** A project's or a contact's meetings. A new one opens already tied to that project or contact. */
const ProjectMeetings: React.FC<ProjectTabProps | ContactTabProps> = ({ leadId, leadName, contact }) => {
    const currentEmployeeId = useSelector((s: RootState) => s.employee.currentEmployee.id);
    const [reloadToken, setReloadToken] = useState<number>(0);
    const [editing, setEditing] = useState<ReturnType<typeof toEditableMeeting> | null>(null);
    const [open, setOpen] = useState<boolean>(false);
    // The day a new meeting was picked on; null opens the form on now.
    const [createOn, setCreateOn] = useState<string | null>(null);
    // Project tab only; the contact tab keeps its actions.
    const canWrite = !leadId || canSection('projects', 'write');
    const canCreate = hasPermission(resourceNameMapWithCamelCase.meeting, permissionConstToUseWithHasPermission.create);
    const canDelete = hasPermission(resourceNameMapWithCamelCase.meeting, permissionConstToUseWithHasPermission.deleteOwn);
    // Keyed on the fields: the contact page builds a new object on every render.
    const { id: contactId, fullName, profilePhoto } = contact ?? {};
    const invitee = useMemo(
        () => (contactId ? { id: contactId, name: fullName || 'Contact', avatar: profilePhoto } : undefined),
        [contactId, fullName, profilePhoto],
    );
    const [logging, setLogging] = useState<MeetingRow | null>(null);
    const [reminding, setReminding] = useState<MeetingRow | null>(null);

    const reload = () => setReloadToken((n) => n + 1);
    const meetingActions = useMeetingActions({
        employeeId: currentEmployeeId,
        cancelMessage: 'It leaves the calendar, and stays on this project record as a cancelled meeting.',
        onChanged: reload,
    });

    return (
        <>
            <MeetingsList
                mode={contactId ? MeetingsMode.CONTACT : MeetingsMode.PROJECT}
                targetId={contactId ?? leadId!}
                reloadToken={reloadToken}
                viewerEmployeeId={currentEmployeeId}
                onCreate={canCreate ? (startIso) => { setEditing(null); setCreateOn(startIso ?? null); setOpen(true); } : undefined}
                onEdit={canWrite ? (m) => { setEditing(toEditableMeeting(m)); setCreateOn(null); setOpen(true); } : undefined}
                onCancel={canWrite ? meetingActions.cancel : undefined}
                onDelete={canDelete ? meetingActions.remove : undefined}
                onReschedule={canWrite ? meetingActions.reschedule : undefined}
                onLogTime={(m) => setLogging(m)}
                onRemind={(m) => setReminding(m)}
            />

            {leadId && <ProjectSiteVisits projectId={leadId} reloadToken={reloadToken} canEdit={canWrite} />}
            {leadId && <ProjectMomRegister projectId={leadId} reloadToken={reloadToken} canEdit={canWrite} />}

            {meetingActions.dialog}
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

            {/* The form reads its values once, on mount, so each meeting and day gets its own instance. */}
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
