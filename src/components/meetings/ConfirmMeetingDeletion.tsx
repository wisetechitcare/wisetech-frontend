import { showDialog } from "@/app/modules/common/components/ui/dialogStore";
import { getMeetingDeletionImpact } from "@/services/employee";

export interface MeetingDeletionChoice {
  reason: string;
}

const FALLBACK_ARCHIVE_DAYS = 30;

interface BlockersProps {
  blockers: string[];
}

function Blockers({ blockers }: BlockersProps) {
  return (
    <div className="grid gap-3 text-sm">
      <p className="text-muted-foreground">It still holds work that would be lost with it:</p>
      <ul className="grid list-disc gap-1 ps-5">
        {blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}
      </ul>
      <p className="text-muted-foreground">Remove these from the meeting's timesheets, MoM and site report, then delete it.</p>
    </div>
  );
}

/**
 * A deleted meeting goes to the organizer's archive and can be restored for a while.
 * One that still holds timesheets, MoM or a site report can't be deleted; this says what to remove.
 * Null means nothing should be deleted.
 */
export async function confirmMeetingDeletion(meetingId: string): Promise<MeetingDeletionChoice | null> {
  // The server refuses a blocked delete on its own, so a failed lookup only loses the early explanation.
  const impact = await getMeetingDeletionImpact(meetingId).catch(() => null);

  if (impact?.blockers.length) {
    await showDialog({
      variant: "warning",
      title: `"${impact.meetingTitle}" can't be deleted yet`,
      messageNode: <Blockers blockers={impact.blockers} />,
      confirmLabel: "OK",
      showCancel: false,
    });
    return null;
  }

  const days = impact?.archiveDays ?? FALLBACK_ARCHIVE_DAYS;
  const result = await showDialog({
    variant: "delete",
    title: impact ? `Delete "${impact.meetingTitle}"?` : "Delete this meeting?",
    message: `It moves to the archive on All Meetings. You can restore it there for ${days} days, then it is removed for good.`,
    input: { placeholder: "Reason (optional)" },
    confirmLabel: "Delete",
    cancelLabel: "Keep it",
    danger: true,
  });
  return result.isConfirmed ? { reason: result.value ?? "" } : null;
}
