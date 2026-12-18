import { Archive, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";

import Button from "@/components/common/button/Button";
import { EmptyState } from "@/ds/patterns/empty-state";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { ItemCard } from "@/ds/patterns/item-card";
import { ItemGroup } from "@/ds/ui/item";
import { Progress } from "@/ds/ui/progress";
import { toast } from "@/ds/ui/sonner";
import { Spinner } from "@/ds/ui/spinner";

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { cn } from "@/lib/utils";
import { daysLeftLabel, restoreWindowOf } from "@/lib/utils/meetings/meeting-archive";
import { type ArchivedMeeting, getArchivedMeetings, restoreArchivedMeeting } from "@/services/employee";
import { apiErrorMessage } from "@/utils/apiError";
import { formatDate, formatTime } from "@/utils/dateFormats";

interface RestoreWindowMeterProps {
  meeting: ArchivedMeeting;
}

/** How long the meeting can still be restored: a bar that empties, amber in its last days. */
function RestoreWindowMeter({ meeting }: RestoreWindowMeterProps) {
  const { daysLeft, remaining, isUrgent } = restoreWindowOf(meeting.archivedAt, meeting.purgeOn);
  return (
    <div className="flex w-32 flex-col items-end gap-1">
      <span className={cn("text-xs font-medium tabular-nums", isUrgent ? "text-warning-foreground" : "text-muted-foreground")}>
        {daysLeftLabel(daysLeft)}
      </span>
      <Progress
        value={Math.round(remaining * 100)}
        aria-label={`${daysLeftLabel(daysLeft)} to restore ${meeting.title}`}
        className="w-full"
        trackClassName="h-1.5"
        indicatorClassName={isUrgent ? "bg-warning" : "bg-muted-foreground/50"}
      />
    </div>
  );
}

interface ArchivedMeetingDetailsProps {
  meeting: ArchivedMeeting;
}

function ArchivedMeetingDetails({ meeting }: ArchivedMeetingDetailsProps) {
  return (
    <span className="flex flex-col gap-0.5">
      <span>{formatDate(meeting.startDate)}, {formatTime(meeting.startDate)} – {formatTime(meeting.endDate)}</span>
      <span>
        Deleted {formatDate(meeting.archivedAt)}
        {meeting.archiveReason && <> because &ldquo;{meeting.archiveReason}&rdquo;</>}
      </span>
    </span>
  );
}

interface ArchiveListProps {
  onRestored: () => void;
}

function ArchiveList({ onRestored }: ArchiveListProps) {
  const [meetings, setMeetings] = useState<ArchivedMeeting[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState<number>(0);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  useEffect(() => {
    let isStale = false;
    const load = async () => {
      let message = "Could not load the archive.";
      let isError = true;
      try {
        const response = await getArchivedMeetings();
        if (!response?.hasError) {
          isError = false;
          if (!isStale) setMeetings(response?.data ?? []);
        }
      } catch (error) {
        message = apiErrorMessage(error, message);
      } finally {
        if (!isStale) {
          setLoadError(isError ? message : null);
          setIsLoading(false);
        }
      }
    };
    setIsLoading(true);
    void load();
    return () => {
      isStale = true;
    };
  }, [retryCount]);

  const restore = async (meeting: ArchivedMeeting) => {
    setRestoringId(meeting.id);
    let message = "Could not restore the meeting.";
    let isError = true;
    try {
      const response = await restoreArchivedMeeting(meeting.id);
      message = response?.message || message;
      if (!response?.hasError) {
        isError = false;
        setMeetings((list) => list.filter((m) => m.id !== meeting.id));
        onRestored();
      }
    } catch (error) {
      message = apiErrorMessage(error, message);
    } finally {
      if (isError) toast.error(message);
      else toast.success(`"${meeting.title}" is back on the calendar.`);
      setRestoringId(null);
    }
  };

  if (isLoading) return <div className="flex justify-center py-10"><Spinner className="size-8 text-primary" /></div>;
  if (loadError) {
    return (
      <EmptyState
        variant="error"
        title="Couldn't load the archive"
        description={loadError}
        action={<Button variant={ButtonVariant.OUTLINE} onClick={() => setRetryCount((count) => count + 1)}>Try again</Button>}
      />
    );
  }
  if (!meetings.length) {
    return (
      <EmptyState
        icon={<Archive />}
        title="The archive is empty"
        description="Meetings you delete come here first, so you can restore one deleted by mistake."
      />
    );
  }

  return (
    <ItemGroup role="list">
      {meetings.map((meeting) => (
        <div role="listitem" key={meeting.id}>
          <ItemCard
            title={meeting.title}
            description={<ArchivedMeetingDetails meeting={meeting} />}
            trailing={<RestoreWindowMeter meeting={meeting} />}
            actions={
              <Button
                variant={ButtonVariant.OUTLINE}
                size={ButtonSize.SM}
                startIcon={<RotateCcw aria-hidden />}
                loading={restoringId === meeting.id}
                disabled={!!restoringId && restoringId !== meeting.id}
                aria-label={`Restore ${meeting.title}`}
                onClick={() => restore(meeting)}
              >
                Restore
              </Button>
            }
          />
        </div>
      ))}
    </ItemGroup>
  );
}

interface MeetingsArchiveButtonProps {
  /** Runs after a meeting came back, so the list behind the dialog shows it again. */
  onRestored: () => void;
}

/** The organizer's deleted meetings, each restorable until the purge job removes it. */
export function MeetingsArchiveButton({ onRestored }: MeetingsArchiveButtonProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);

  return (
    <>
      <Button variant={ButtonVariant.OUTLINE} startIcon={<Archive aria-hidden />} onClick={() => setIsOpen(true)}>
        Archive
      </Button>
      <FormDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title="Archive"
        description="Deleted meetings you can still restore. Each one is removed for good when its time runs out."
        icon={<Archive />}
      >
        {isOpen && <ArchiveList onRestored={onRestored} />}
      </FormDialog>
    </>
  );
}
