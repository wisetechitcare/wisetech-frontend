import { useState } from "react";
import dayjs from "dayjs";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, ExternalLink, MapPin, PencilLine, Video } from "lucide-react";
import { Badge } from "@/ds/ui/badge";
import { Button } from "@/ds/ui/button";
import { Skeleton } from "@/ds/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ds/ui/dialog";
import { DescriptionList, type DescriptionRow } from "@/ds/patterns/description-list";
import { EmptyState } from "@/ds/patterns/empty-state";
import { toEditableMeeting } from "@/lib/utils/meetings/meeting-row";
import { getMeetingDetail } from "@services/meetingAgendaMom";
import { useEventBus } from "@hooks/useEventBus";
import { EVENT_KEYS } from "@constants/eventKeys";
import { formatDate } from "@utils/dateFormats";
import { getTimeTokens } from "@utils/timeFormat";
import { apiErrorMessage } from "@utils/apiError";
import MeetingDialog from "./MeetingDialog";
import { MEETING_MODE_META, modeOfExisting } from "@/lib/utils/meetings/meeting-modes";

interface MeetingViewModalProps {
  show?: boolean;
  onClose?: () => void;
  meetingId?: string;
}

/** "2026.12.03 · 5:41 PM – 6:41 PM", or both dates when it runs past midnight. */
const whenLine = (start: string, end: string) => {
  const t = getTimeTokens().TIME;
  const s = dayjs(start);
  const e = dayjs(end);
  return s.isSame(e, "day")
    ? `${formatDate(start)} · ${s.format(t)} – ${e.format(t)}`
    : `${formatDate(start)} ${s.format(t)} – ${formatDate(end)} ${e.format(t)}`;
};

/** A value with a Copy button beside it — the full text, wrapping, never cut short. */
function CopyValue({ text, icon }: { text: string; icon: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard refused (insecure origin): the text is still selectable */
    }
  };
  return (
    <span className="flex items-start gap-2">
      <span aria-hidden className="mt-0.5 shrink-0 text-muted-foreground [&_svg]:size-4">{icon}</span>
      <span className="min-w-0 flex-1 break-words">{text}</span>
      <Button size="xs" variant="ghost" onClick={() => void copy()} aria-label={copied ? "Copied" : "Copy"}>
        {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
        {copied ? "Copied" : "Copy"}
      </Button>
    </span>
  );
}

/**
 * A meeting at a glance — opened from the dashboard's Upcoming Activities. One request (the meeting's detail) gives
 * everything shown: names, never ids; the full location and link; what kind of meeting it is. Edit opens the same
 * form every other screen uses, for whoever may manage the meeting.
 */
const MeetingViewModal = ({ show, onClose, meetingId }: MeetingViewModalProps) => {
  const [editing, setEditing] = useState(false);
  const detail = useQuery({
    queryKey: ["meeting-detail", meetingId],
    queryFn: () => getMeetingDetail(meetingId!),
    enabled: !!show && !!meetingId,
  });
  useEventBus(EVENT_KEYS.meetingUpdated, () => { if (show) void detail.refetch(); });

  const meeting = detail.data?.data?.meeting;
  const canEdit = !!detail.data?.data?.permissions?.canManage;
  const mode = modeOfExisting(meeting);
  const siteVisit = meeting?.meetingType === "SITE_VISIT";
  const link = meeting?.meetingLink?.trim() || "";
  const place = meeting?.location?.trim() || "";
  const openPlace = () => window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`, "_blank", "noopener");
  const openLink = () => window.open(link, "_blank", "noopener");

  const rows: DescriptionRow[] = meeting ? [
    {
      label: "Project",
      wide: true,
      value: meeting.projectId ? [meeting.projectNumber, meeting.projectName].filter(Boolean).join(" — ") : "",
    },
    { label: "Purpose", value: meeting.purposeLabel ?? "" },
    { label: "Organizer", value: meeting.organizerName ?? "" },
    { label: "Team", wide: true, value: (meeting.participantNames ?? []).join(", ") },
    ...((meeting.externalParticipantNames ?? []).length
      ? [{ label: "Contacts", wide: true, value: meeting.externalParticipantNames.join(", ") }]
      : []),
    ...(link ? [{ label: "Meeting link", wide: true, value: <CopyValue text={link} icon={<Video />} /> }] : []),
    ...(place ? [{ label: "Location", wide: true, value: <CopyValue text={place} icon={<MapPin />} /> }] : []),
    ...(meeting.description?.trim() ? [{ label: "Notes", wide: true, value: <span className="whitespace-pre-line">{meeting.description}</span> }] : []),
  ] : [];

  return (
    <>
      <Dialog open={!!show && !editing} onOpenChange={(open) => { if (!open) onClose?.(); }}>
        {/* Full width on a phone, a comfortable reading width on a desktop; only the details scroll. */}
        <DialogContent className="flex max-h-[90dvh] max-w-[calc(100%-1rem)] flex-col gap-4 overflow-hidden p-4 sm:max-w-xl sm:p-6">
          <DialogHeader className="shrink-0 pr-10">
            <DialogTitle className="break-words">{meeting?.title ?? "Meeting"}</DialogTitle>
            {meeting && <DialogDescription>{whenLine(meeting.startDate, meeting.endDate)}</DialogDescription>}
            {meeting && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Badge variant={siteVisit ? "amber" : "blue"}>
                  {siteVisit ? `Site Visit${meeting.visitNo ? ` · No. ${meeting.visitNo}` : ""}` : "Meeting"}
                </Badge>
                <Badge variant="outline">{MEETING_MODE_META[mode].label}</Badge>
              </div>
            )}
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {detail.isLoading ? (
              <div className="grid gap-3"><Skeleton className="h-5 w-2/3" /><Skeleton className="h-5 w-1/2" /><Skeleton className="h-16 w-full" /></div>
            ) : detail.isError ? (
              <EmptyState title="Could not load the meeting" description={apiErrorMessage(detail.error)} />
            ) : (
              <DescriptionList rows={rows} />
            )}
          </div>

          {meeting && (
            <DialogFooter className="shrink-0">
              {canEdit && (
                <Button variant="outline" onClick={() => setEditing(true)}>
                  <PencilLine data-icon="inline-start" /> Edit
                </Button>
              )}
              {link ? (
                <Button onClick={openLink}><ExternalLink data-icon="inline-start" /> Join</Button>
              ) : place ? (
                <Button onClick={openPlace}><MapPin data-icon="inline-start" /> View on map</Button>
              ) : null}
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {/* The same form the calendar, the agenda and every project page open. */}
      <MeetingDialog
        open={editing}
        onClose={() => setEditing(false)}
        onSaved={() => { setEditing(false); void detail.refetch(); }}
        editing={meeting ? toEditableMeeting(meeting) : null}
      />
    </>
  );
};

export default MeetingViewModal;
