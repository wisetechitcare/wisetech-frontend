import { ArrowLeft, CalendarDays } from "lucide-react";

import { MeetingCard } from "./MeetingCard";
import { MeetingIcon, MeetingWhen } from "./MeetingMarks";
import { DayMeetings, type DayMeetingsProps, HiddenMeetings } from "./MeetingsDayPanel";
import Button from "@/components/common/button/Button";
import { ScheduleMeetingButton } from "./ScheduleMeetingButton";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { ItemCard } from "@/ds/patterns/item-card";
import { ItemGroup } from "@/ds/ui/item";

import { ButtonVariant } from "@/components/common/button/button-variants";
import type { MeetingLooks } from "@/lib/constants/meetings/meeting-colors";
import { cn } from "@/lib/utils";
import { DayHalf, halfOpening, isCancelled, meetingCountLabel, meetingLookOf, type MeetingRow } from "@/lib/utils/meetings/meeting-row";
import { formatDateLong } from "@/utils/dateFormats";

const focusMeeting = (content: HTMLDivElement | null) => content?.querySelector<HTMLElement>("article")?.focus();
const focusRow = (row: HTMLDivElement | null) => row?.querySelector<HTMLElement>("button")?.focus();

interface MeetingRowsProps {
  meetings: MeetingRow[];
  looks: MeetingLooks;
  /** The meeting the viewer came back from. Its row takes the focus. */
  viewedId?: string;
  onOpen: (meetingId: string) => void;
}

function MeetingRows({ meetings, looks, viewedId, onOpen }: MeetingRowsProps) {
  return (
    <ItemGroup>
      {meetings.map((meeting) => (
        <div role="listitem" key={meeting.id} ref={meeting.id === viewedId ? focusRow : undefined}>
          <ItemCard
            avatar={<MeetingIcon meeting={meeting} look={meetingLookOf(meeting, looks)} isBoxed />}
            title={<span className={cn(isCancelled(meeting) && "text-muted-foreground line-through")}>{meeting.projectName || meeting.title}</span>}
            description={<><MeetingWhen meeting={meeting} />{meeting.projectName && ` · ${meeting.title}`}</>}
            onClick={() => onOpen(meeting.id)}
          />
        </div>
      ))}
    </ItemGroup>
  );
}

interface MeetingsDayDialogProps extends DayMeetingsProps {
  open: boolean;
  onClose: () => void;
  /** Lists the day again, also when `highlightedId` names one of its meetings. */
  isListOpen?: boolean;
  onOpenMeeting: (meetingId: string) => void;
  onBackToList: () => void;
}

/**
 * The picked day on a large screen: `highlightedId` alone, or a list to pick from. A single meeting needs no list.
 * Most actions open a dialog of their own, so this one closes first.
 */
export function MeetingsDayDialog({
  open, onClose, isListOpen = false, onOpenMeeting, onBackToList,
  onCreate, onRemind, onLogTime, onEdit, onCancel, onDelete, onRecords, onAttendance, ...dayProps
}: MeetingsDayDialogProps) {
  const { day, meetings, isShown, highlightedId, viewerEmployeeId, appearance } = dayProps;
  const shown = meetings.filter(isShown);
  const hasList = shown.length > 1;
  const opened = hasList ? shown.find((m) => !isListOpen && m.id === highlightedId) : shown[0];
  const canGoBack = hasList && !!opened;
  const closeThen = <Args extends unknown[]>(run?: (...args: Args) => void) =>
    run && ((...args: Args) => {
      onClose();
      run(...args);
    });
  const create = opened ? undefined : closeThen(onCreate);

  return (
    <FormDialog
      open={open}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={formatDateLong(day)}
      description={meetingCountLabel(meetings.length)}
      icon={<CalendarDays />}
      footer={canGoBack || create ? () => (
        <>
          {canGoBack && (
            <Button variant={ButtonVariant.OUTLINE} startIcon={<ArrowLeft aria-hidden />} onClick={onBackToList}>Back to list</Button>
          )}
          {create && (
            <ScheduleMeetingButton className="ms-auto" onClick={() => create(halfOpening(day, DayHalf.AM))} />
          )}
        </>
      ) : undefined}
    >
      {meetings.length === 0 ? (
        <DayMeetings {...dayProps} onCreate={create} />
      ) : (
        <div className="flex flex-col gap-3">
          {opened && (
            <div ref={focusMeeting}>
              <MeetingCard
                meeting={opened}
                viewerEmployeeId={viewerEmployeeId}
                appearance={appearance}
                onRemind={closeThen(onRemind)}
                onLogTime={closeThen(onLogTime)}
                onEdit={closeThen(onEdit)}
                onCancel={closeThen(onCancel)}
                onDelete={closeThen(onDelete)}
                onRecords={closeThen(onRecords)}
                onAttendance={closeThen(onAttendance)}
              />
            </div>
          )}
          {hasList && !opened && (
            <MeetingRows meetings={shown} looks={appearance.looks} viewedId={highlightedId} onOpen={onOpenMeeting} />
          )}
          <HiddenMeetings count={meetings.length - shown.length} />
        </div>
      )}
    </FormDialog>
  );
}
