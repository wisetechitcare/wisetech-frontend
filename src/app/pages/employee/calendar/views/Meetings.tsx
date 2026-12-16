import { useSeriesScope } from '@app/pages/employee/meetingSeriesScope';
import React, { useState } from 'react';
import { isAxiosError } from 'axios';
import { useSearchParams } from 'react-router-dom';
import { deleteMeeting, setMeetingAttendance, setMeetingCancelled, updateMeeting } from '@services/employee';
import { useSelector } from 'react-redux';
import { RootState } from '@redux/store';
import { hasPermission } from '@utils/authAbac';
import { permissionConstToUseWithHasPermission, resourceNameMapWithCamelCase } from '@constants/statistics';
import dayjs from 'dayjs';
import MeetingDialog from '../../MeetingDialog';
// The SAME form the timesheet uses. There were two, writing the same Timesheet row
// through different endpoints, so what logging an hour asked you depended on which
// screen you started from.
import NewTimeLogForm from '@app/pages/employee/timesheet/employeetimesheet/component/NewTimeLogForm';
import MeetingRemindersDialog from '../../MeetingRemindersDialog';
import MeetingsList, { toEditableMeeting } from '@app/modules/common/components/MeetingsList';
// The server states WHY it refused; repeating a guess here is how a validation failure ends up
// reported as a permission problem.
import { apiErrorMessage } from '@app/pages/employee/tasks/taskDomain';
import { errorConfirmation, successConfirmation } from '@utils/modal';
import { confirmDialog, showDialog } from '@app/modules/common/components/ui';
import { confirmMeetingDeletion } from '../../confirmMeetingDeletion';
import { toast } from '@/ds/ui/sonner';
import { ViewerAttendance, viewerAttendanceOf, type MeetingActionTarget } from '@app/modules/common/components/meeting-actions';

/**
 * The Calendar module's Meetings tab.
 *
 * The list itself is `MeetingsList` — the SAME component the project, contact and employee
 * pages render. This screen used to carry its own MaterialTable over the same rows, which
 * meant the month view had to be built here and again there, and the two would have drifted
 * the first time either was touched. What is left on this page is what is genuinely local to
 * it: who may create, who may delete, and the dialog.
 *
 * `mode="employee"` with the signed-in employee is what makes it personal — the API answers
 * with the meetings they organize OR are a participant on, and nothing else.
 */
const Meetings = () => {
  const [params] = useSearchParams();
  const currentEmployeeId = useSelector((state: RootState) => state.employee.currentEmployee.id);
  const [showMeetingForm, setShowMeetingForm] = useState(false);
  // Bumped after a create or a delete: the list owns its own fetch, and this is how a parent
  // that changed the data tells it to read again.
  const [reloadToken, setReloadToken] = useState(0);
  // The meeting being edited. null → the dialog opens on a blank new meeting.
  const [editing, setEditing] = useState<ReturnType<typeof toEditableMeeting> | null>(null);
  /**
   * The day a "new meeting" came from, if it came from one.
   *
   * The grid's day dialog knows the date the reader is looking at; the form did not, and opened
   * on today whichever day you had clicked. Carrying it here is what makes "the 10th is free →
   * book it" one step instead of two, and null keeps the header button on its old behaviour.
   */
  const [createOn, setCreateOn] = useState<string | null>(null);
  // The meeting whose time is being logged. null → the dialog is closed.
  const [logging, setLogging] = useState<any>(null);
  // Not gated on canCreate: a reminder is the reader's own, like logging their own time.
  const [reminding, setReminding] = useState<any>(null);

  const canCreate = hasPermission(resourceNameMapWithCamelCase.meeting, permissionConstToUseWithHasPermission.create);
  const canDelete = hasPermission(resourceNameMapWithCamelCase.meeting, permissionConstToUseWithHasPermission.deleteOwn);

  const seriesScope = useSeriesScope();

  const reload = () => setReloadToken((n) => n + 1);

  /**
   * Cancel is the normal thing; delete is the rare one.
   *
   * Cancelling keeps the row, so the project it was booked on still shows it was booked — the
   * reason is optional because making it mandatory just produces a field full of ".". Only the
   * organizer may do either, and the API refuses anyone else.
   */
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
      message: 'It leaves your calendar, and stays on the project record as a cancelled meeting.',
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
      console.error('Error cancelling meeting', error);
      errorConfirmation(apiErrorMessage(error, 'Could not cancel the meeting.'));
    }
  };

  /**
   * Drag-to-reschedule. The grid has already worked out the new start/end — day shifted, clock
   * untouched — so this only has to persist it.
   *
   * `notifyIds: []` deliberately: a drag is a quick correction, and mailing everyone on every
   * nudge is how people learn to ignore meeting mail. Open the meeting and save if the change
   * is worth announcing.
   */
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
        notifyIds: [],
      });
      successConfirmation(`Moved to ${dayjs(next.startDate).format('DD MMM')}`);
      reload();
    } catch (error) {
      console.error('Error rescheduling meeting', error);
      errorConfirmation(apiErrorMessage(error, 'Could not move the meeting.'));
    }
  };

  /**
   * The ⋯ menu's "Did you attend?" slider. Absent is recorded at once and the meeting stays on the
   * calendar; present opens the time log, since logging time is what records that you were there —
   * the log's own "Time log created" is the confirmation. Coming back from absent clears that answer
   * first, quietly. Feedback is a toast, not a dialog, so the day being read stays in front.
   */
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

  const handleDelete = async (meetingId: string, seriesId?: string | null) => {
    const scope = seriesId ? await seriesScope.ask({ title: 'Delete recurring event' }) : undefined;
    if (scope === null) return;
    const choice = await confirmMeetingDeletion(meetingId);
    if (!choice) return;
    try {
      await deleteMeeting(meetingId, currentEmployeeId, scope, choice);
      successConfirmation('Meeting deleted.');
      reload();
    } catch (error) {
      console.error('Error deleting meeting', error);
      errorConfirmation(apiErrorMessage(error, 'Failed to delete meeting'));
    }
  };

  return (
    <div className="px-lg-0 px-2 pt-4">
      <MeetingsList
        mode="employee"
        targetId={currentEmployeeId}
        reloadToken={reloadToken}
        // Set by a meeting clicked on the Calendar tab, so the grid opens on ITS month
        // rather than the current one. Absent for anyone who just opened the tab.
        focusDate={params.get('date') || undefined}
        viewerEmployeeId={currentEmployeeId}
        onCreate={canCreate ? (startIso) => { setEditing(null); setCreateOn(startIso ?? null); setShowMeetingForm(true); } : undefined}
        onEdit={(m) => { setEditing(toEditableMeeting(m)); setCreateOn(null); setShowMeetingForm(true); }}
        onReschedule={handleReschedule}
        onLogTime={(m) => setLogging(m)}
        onRemind={(m) => setReminding(m)}
        onAttendance={handleAttendance}
        onCancel={handleCancel}
        onDelete={canDelete ? handleDelete : undefined}
      />

      {/* The same dialog the calendar and the task form open — the third and last copy of
          this modal. */}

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

      <MeetingDialog
        // Remounted per meeting: the form prefills from `editing` on mount, and reusing one
        // instance across two different meetings would show the first one's values.
        // The picked day is part of the key too: the form reads its opening times ONCE, on
        // mount, so opening the 10th and then the 17th on a kept instance would show the 10th.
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
