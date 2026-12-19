import React, { useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import { useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import dayjs from 'dayjs';

import MeetingDialog from '@/app/pages/employee/MeetingDialog';
import NewTimeLogForm from '@/app/pages/employee/timesheet/employeetimesheet/component/NewTimeLogForm';
import MeetingRemindersDialog from '@/app/pages/employee/MeetingRemindersDialog';
import MeetingsList from '@/components/meetings/MeetingsList';
import { MeetingsArchiveButton } from '@/components/meetings/MeetingsArchive';

import { useMeetingActions } from '@/hooks/meetings/use-meeting-actions';
import { setMeetingAttendance } from '@/services/employee';
import { RootState } from '@/redux/store';
import { hasPermission } from '@/utils/authAbac';
import { permissionConstToUseWithHasPermission, resourceNameMapWithCamelCase } from '@/constants/statistics';
import { toast } from '@/ds/ui/sonner';
import { MeetingLinkParam } from '@/lib/constants/meetings/meeting-link';
import { type MeetingRow, MeetingsLayout, MeetingsMode, toEditableMeeting } from '@/lib/utils/meetings/meeting-row';
import { ViewerAttendance, viewerAttendanceOf, type MeetingActionTarget } from '@/app/modules/common/components/meeting-actions';

interface MeetingsProps {
  /** Shows only the calendar or only the table, without the switch. */
  fixedLayout?: MeetingsLayout;
  className?: string;
}

/** The signed-in employee's own meetings: the ones they organize or attend. */
const Meetings = ({ fixedLayout, className = 'px-lg-0 px-2 pt-4' }: MeetingsProps) => {
  const [params, setParams] = useSearchParams();
  const [focusDate] = useState<string | undefined>(params.get(MeetingLinkParam.DATE) || undefined);
  const [focusMeetingId] = useState<string | undefined>(params.get(MeetingLinkParam.MEETING) || undefined);
  const currentEmployeeId = useSelector((state: RootState) => state.employee.currentEmployee.id);
  const [showMeetingForm, setShowMeetingForm] = useState<boolean>(false);
  const [reloadToken, setReloadToken] = useState<number>(0);
  const [editing, setEditing] = useState<ReturnType<typeof toEditableMeeting> | null>(null);
  // The day a new meeting was picked on; null opens the form on now.
  const [createOn, setCreateOn] = useState<string | null>(null);
  const [logging, setLogging] = useState<MeetingActionTarget | null>(null);
  // A reminder is the reader's own, so it needs no permission.
  const [reminding, setReminding] = useState<MeetingRow | null>(null);

  // Left in the URL, the link would open its meeting again on every refresh and tab change.
  useEffect(() => {
    if (!params.has(MeetingLinkParam.DATE)) return;
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      Object.values(MeetingLinkParam).forEach((name) => next.delete(name));
      return next;
    }, { replace: true });
  }, [params, setParams]);

  const canCreate = hasPermission(resourceNameMapWithCamelCase.meeting, permissionConstToUseWithHasPermission.create);
  const canDelete = hasPermission(resourceNameMapWithCamelCase.meeting, permissionConstToUseWithHasPermission.deleteOwn);

  const reload = () => setReloadToken((n) => n + 1);
  const meetingActions = useMeetingActions({
    employeeId: currentEmployeeId,
    cancelMessage: 'It leaves your calendar, and stays on the project record as a cancelled meeting.',
    onChanged: reload,
  });

  // Present opens the time log, which is what records attendance. Absent is saved at once.
  const handleAttendance = async (m: MeetingActionTarget, attended: boolean) => {
    if (attended && viewerAttendanceOf(m, currentEmployeeId) !== ViewerAttendance.ABSENT) {
      setLogging(m);
      return;
    }
    let message = attended ? 'Could not mark you present.' : 'Could not mark you absent.';
    let isError = true;
    try {
      const response = await setMeetingAttendance(m.id, currentEmployeeId, attended, currentEmployeeId);
      if (response && !response.hasError) {
        isError = false;
        message = 'Marked absent';
        if (attended) setLogging(m);
      }
    } catch (error) {
      if (isAxiosError(error)) {
        message = error.response?.data?.message || message;
      }
    } finally {
      if (isError) {
        toast.error(message);
      } else if (!attended) {
        toast.success(message);
      }
      reload();
    }
  };

  return (
    <div className={className}>
      <MeetingsList
        fixedLayout={fixedLayout}
        headerExtra={fixedLayout === MeetingsLayout.TABLE && <MeetingsArchiveButton onRestored={reload} />}
        mode={MeetingsMode.EMPLOYEE}
        targetId={currentEmployeeId}
        reloadToken={reloadToken}
        focusDate={focusDate}
        focusMeetingId={focusMeetingId}
        viewerEmployeeId={currentEmployeeId}
        onCreate={canCreate ? (startIso) => { setEditing(null); setCreateOn(startIso ?? null); setShowMeetingForm(true); } : undefined}
        onEdit={(m) => { setEditing(toEditableMeeting(m)); setCreateOn(null); setShowMeetingForm(true); }}
        onReschedule={meetingActions.reschedule}
        onLogTime={(m) => setLogging(m)}
        onRemind={(m) => setReminding(m)}
        onAttendance={handleAttendance}
        onCancel={meetingActions.cancel}
        onDelete={canDelete ? meetingActions.remove : undefined}
      />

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

      <MeetingDialog
        // The form reads its values once, on mount, so each meeting and day gets its own instance.
        key={editing?.id ?? `new:${createOn ?? 'today'}`}
        open={showMeetingForm}
        editing={editing}
        onClose={() => setShowMeetingForm(false)}
        onSaved={reload}
        selectedDateTimeInfo={{ startStr: createOn ?? dayjs().toISOString() }}
      />
    </div>
  );
};

export default Meetings;
