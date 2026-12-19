import { confirmMeetingDeletion } from "@/components/meetings/ConfirmMeetingDeletion";
import { useSeriesScope } from "@/components/meetings/SeriesScope";

import type { MeetingActionHandlers } from "@/app/modules/common/components/meeting-actions";
import { showDialog } from "@/app/modules/common/components/ui/dialogStore";
import type { MeetingRow } from "@/lib/utils/meetings/meeting-row";
import { deleteMeeting, setMeetingCancelled, updateMeeting } from "@/services/employee";
import { apiErrorMessage } from "@/utils/apiError";
import { formatDateLong } from "@/utils/dateFormats";
import { errorConfirmation, successConfirmation } from "@/utils/modal";

interface ApiResponse {
  hasError?: boolean;
}

interface MeetingActionsOptions {
  /** The signed-in employee. The server decides what they may change. */
  employeeId: string;
  /** Says what happens to a meeting that is cancelled from this screen. */
  cancelMessage: string;
  /** Runs after a change was saved. */
  onChanged: () => void;
}

/** Cancel, move and delete a meeting. Render `dialog` once: it asks which events of a series an action reaches. */
export function useMeetingActions({ employeeId, cancelMessage, onChanged }: MeetingActionsOptions) {
  const seriesScope = useSeriesScope();

  const save = async (request: () => Promise<ApiResponse | undefined>, savedMessage: string, failedMessage: string) => {
    let message = failedMessage;
    let isError = true;
    try {
      const response = await request();
      if (!response?.hasError) {
        isError = false;
        message = savedMessage;
      }
    } catch (error) {
      message = apiErrorMessage(error, failedMessage);
    } finally {
      if (isError) {
        errorConfirmation(message);
      } else {
        successConfirmation(message);
        onChanged();
      }
    }
  };

  const cancel: MeetingActionHandlers<MeetingRow>["onCancel"] = async ({ id, cancelled, seriesId }) => {
    const scope = seriesId
      ? await seriesScope.ask({ title: cancelled ? "Cancel recurring event" : "Restore recurring event" })
      : undefined;
    if (scope === null) return;
    if (!cancelled) {
      await save(
        () => setMeetingCancelled(id, employeeId, false, undefined, scope), "Meeting restored", "Could not restore the meeting.",
      );
      return;
    }
    const answer = await showDialog({
      variant: "warning",
      title: "Cancel this meeting?",
      message: cancelMessage,
      input: { placeholder: "Reason (optional)" },
      confirmLabel: "Cancel meeting",
      cancelLabel: "Keep it",
    });
    if (!answer.isConfirmed) return;
    await save(
      () => setMeetingCancelled(id, employeeId, true, answer.value || undefined, scope),
      "Meeting cancelled", "Could not cancel the meeting.",
    );
  };

  const reschedule = (meeting: MeetingRow, { startDate, endDate }: Pick<MeetingRow, "startDate" | "endDate">) =>
    save(
      () => updateMeeting(meeting.id, employeeId, {
        title: meeting.title,
        description: meeting.description || "",
        startDate,
        endDate,
        // `isOnline` alone would turn a hybrid meeting into an online one.
        meetingMode: meeting.meetingMode,
        isOnline: meeting.isOnline,
        meetingLink: meeting.meetingLink || undefined,
        location: meeting.location || undefined,
        participants: meeting.participants || undefined,
        externalParticipants: meeting.externalParticipants || undefined,
        projectId: meeting.projectId || undefined,
        // A drag is a quick correction, so nobody is emailed.
        notifyIds: [],
      }),
      `Moved to ${formatDateLong(startDate)}`, "Could not move the meeting.",
    );

  const remove: MeetingActionHandlers<MeetingRow>["onDelete"] = async (meetingId, seriesId) => {
    const scope = seriesId ? await seriesScope.ask({ title: "Delete recurring event" }) : undefined;
    if (scope === null) return;
    const choice = await confirmMeetingDeletion(meetingId);
    if (!choice) return;
    await save(
      () => deleteMeeting(meetingId, employeeId, scope, choice),
      "Meeting deleted. Restore it from the archive on All Meetings.", "Could not delete the meeting.",
    );
  };

  return { cancel, reschedule, remove, dialog: seriesScope.dialog };
}
