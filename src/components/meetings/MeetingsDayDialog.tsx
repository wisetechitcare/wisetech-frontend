import { CalendarDays, Plus } from "lucide-react";

import { DayMeetings, type DayMeetingsProps } from "./MeetingsDayPanel";
import Button from "@/components/common/button/Button";
import { FormDialog, FormDialogActions } from "@/ds/patterns/form-dialog";

import { DayHalf, halfOpening, meetingCountLabel } from "@/lib/utils/meetings/meeting-row";
import { formatDateLong } from "@/utils/dateFormats";

const focusPickedMeeting = (content: HTMLDivElement | null) =>
  content?.querySelector<HTMLElement>('[aria-current="true"]')?.focus();

interface MeetingsDayDialogProps extends DayMeetingsProps {
  open: boolean;
  onClose: () => void;
}

/** The picked day on a large screen. Most actions open a dialog of their own, so this one closes first. */
export function MeetingsDayDialog({
  open, onClose, onCreate, onRemind, onLogTime, onEdit, onCancel, onDelete, onRecords, onAttendance, ...dayProps
}: MeetingsDayDialogProps) {
  const { day, meetings } = dayProps;
  const closeThen = <Args extends unknown[]>(run?: (...args: Args) => void) =>
    run && ((...args: Args) => {
      onClose();
      run(...args);
    });
  const create = closeThen(onCreate);

  return (
    <FormDialog
      open={open}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={formatDateLong(day)}
      description={meetingCountLabel(meetings.length)}
      icon={<CalendarDays />}
      footer={(close) => (
        <FormDialogActions cancelLabel="Close" onCancel={close}>
          {create && (
            <Button startIcon={<Plus aria-hidden />} onClick={() => create(halfOpening(day, DayHalf.AM))}>New meeting</Button>
          )}
        </FormDialogActions>
      )}
    >
      <div ref={focusPickedMeeting}>
        <DayMeetings
          {...dayProps}
          onCreate={create}
          onRemind={closeThen(onRemind)}
          onLogTime={closeThen(onLogTime)}
          onEdit={closeThen(onEdit)}
          onCancel={closeThen(onCancel)}
          onDelete={closeThen(onDelete)}
          onRecords={closeThen(onRecords)}
          onAttendance={closeThen(onAttendance)}
        />
      </div>
    </FormDialog>
  );
}
