import dayjs from "dayjs";
import {
  Briefcase,
  Clock,
  type LucideIcon,
  MapPin,
  Timer,
  UserRound,
  Video,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { MeetingStateBadge } from "./MeetingMarks";
import { MeetingActionsMenu } from "@/app/modules/common/components/MeetingActionsMenu";
import { Badge } from "@/ds/ui/badge";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";
import { SmartAvatar } from "@/ds/ui/smart-avatar";

import type { MeetingActionHandlers } from "@/app/modules/common/components/meeting-actions";
import { mapsUrl } from "@/lib/utils/meetings/meeting-address";
import {
  meetingWhere,
  modeHasLink,
  modeHasPlace,
  modeOfExisting,
} from "@/lib/utils/meetings/meeting-modes";
import {
  kindOfExisting,
  MEETING_KIND_META,
} from "@/lib/utils/meetings/meeting-types";
import { useHourCycle } from "@/ds/hooks/use-hour-cycle";
import { CLOCK_FORMAT } from "@/lib/constants/common";
import {
  type LifecycleColors,
  MEETING_KIND_TONES,
} from "@/lib/constants/meetings/meeting-colors";
import { cn } from "@/lib/utils";
import {
  isAwaitingTime,
  isCancelled,
  isHeld,
  type MeetingAttendee,
  type MeetingRow,
  TimesheetState,
  timesheetStateOf,
} from "@/lib/utils/meetings/meeting-row";
import { formatDate } from "@/utils/dateFormats";

const LINK_CLASS =
  "font-medium text-primary underline-offset-2 hover:underline";

interface FactProps {
  icon: LucideIcon;
  children: ReactNode;
}

function Fact({ icon: Icon, children }: FactProps) {
  return (
    <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
      <Icon aria-hidden className="mt-px size-3.5 shrink-0" />
      <span className="line-clamp-2 min-w-0 wrap-break-word">{children}</span>
    </div>
  );
}

interface MeetingSectionProps {
  meeting: MeetingRow;
}

export function MeetingProject({ meeting }: MeetingSectionProps) {
  return (
    <>
      {meeting.projectId ? (
        <Link
          to={`/${meeting.isLead ? "leads" : "project"}/${meeting.projectId}`}
          className={LINK_CLASS}
        >
          {meeting.projectName}
        </Link>
      ) : (
        meeting.projectName
      )}
      {meeting.isLead && " (Lead)"}
    </>
  );
}

export function MeetingPlace({ meeting }: MeetingSectionProps) {
  const mode = modeOfExisting(meeting);
  const joinUrl = modeHasLink(mode) ? meeting.meetingLink : null;
  const placeUrl = modeHasPlace(mode) ? mapsUrl(meeting.location) : null;

  if (!joinUrl && !placeUrl) {
    return (
      <Fact icon={modeHasPlace(mode) ? MapPin : Video}>
        {meetingWhere(mode, meeting.location)}
      </Fact>
    );
  }
  return (
    <>
      {joinUrl && (
        <Fact icon={Video}>
          <a
            href={joinUrl}
            target="_blank"
            rel="noreferrer"
            className={LINK_CLASS}
          >
            Join online
          </a>
        </Fact>
      )}
      {placeUrl && (
        <Fact icon={MapPin}>
          <a
            href={placeUrl}
            target="_blank"
            rel="noreferrer"
            className={LINK_CLASS}
          >
            {meeting.location}
          </a>
        </Fact>
      )}
    </>
  );
}

interface PersonChipProps {
  person: MeetingAttendee;
  role?: string;
  owesTime?: boolean;
}

function PersonChip({ person, role, owesTime }: PersonChipProps) {
  return (
    <li
      data-slot="meeting-person"
      className="flex max-w-full items-center gap-1.5 rounded-full border py-0.5 ps-0.5 pe-2 text-xs"
    >
      <SmartAvatar
        name={person.name}
        src={person.avatar}
        size="xs"
        decorative
      />
      <span className="truncate font-medium">{person.name}</span>
      {role && <span className="shrink-0 text-muted-foreground">{role}</span>}
      {person.absent && (
        <span className="shrink-0 text-muted-foreground">Absent</span>
      )}
      {owesTime && !person.absent && (
        <Timer
          role="img"
          aria-label="Timesheet not logged yet"
          className="size-3.5 shrink-0 text-warning-foreground"
        />
      )}
    </li>
  );
}

function Participants({ meeting }: MeetingSectionProps) {
  const { attendees = [], externalAttendees = [] } = meeting;
  const showsPending = isHeld(meeting);
  const pendingCount = showsPending
    ? attendees.filter((a) => a.pendingTimesheet).length
    : 0;

  return (
    <div className="flex flex-col gap-1.5 border-t pt-2.5">
      <span className="text-xs font-medium text-muted-foreground">
        Participants
      </span>
      <ul data-slot="meeting-people" className="flex flex-wrap gap-1.5">
        {attendees.map((person) => (
          <PersonChip
            key={person.id}
            person={person}
            role={person.isOrganizer ? "Organizer" : undefined}
            owesTime={showsPending && person.pendingTimesheet}
          />
        ))}
        {externalAttendees.map((person) => (
          <PersonChip key={person.id} person={person} role="Client" />
        ))}
      </ul>
      {pendingCount > 0 && (
        <Fact icon={Timer}>Timesheets pending ({pendingCount})</Fact>
      )}
    </div>
  );
}

interface MeetingCardProps extends MeetingActionHandlers<MeetingRow> {
  meeting: MeetingRow;
  viewerEmployeeId?: string;
  stateColors: LifecycleColors;
  isHighlighted?: boolean;
}

export function MeetingCard({
  meeting,
  viewerEmployeeId,
  stateColors,
  isHighlighted = false,
  ...actions
}: MeetingCardProps) {
  const clock = CLOCK_FORMAT[useHourCycle()];
  const start = dayjs(meeting.startDate);
  const end = dayjs(meeting.endDate);
  const isCancelledMeeting = isCancelled(meeting);
  const kind = MEETING_KIND_META[kindOfExisting(meeting)];
  const hasRoster = !!(
    meeting.attendees?.length || meeting.externalAttendees?.length
  );
  // Only rows from an older server come without a roster; the roster itself marks who owes time.
  const timesheets = hasRoster ? null : timesheetStateOf(meeting);
  const when = start.isSame(end, "day")
    ? `${start.format(clock)} – ${end.format(clock)}`
    : `${formatDate(start)} ${start.format(clock)} – ${formatDate(end)} ${end.format(clock)}`;

  return (
    <article
      data-slot="meeting-card"
      aria-label={meeting.title}
      aria-current={isHighlighted || undefined}
      tabIndex={-1}
      className={cn(
        "flex scroll-my-20 flex-col gap-2 rounded-xl border bg-card p-3 text-sm outline-none",
        isHighlighted && "ring-2 ring-primary",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold tabular">
          <Clock aria-hidden className="size-3.5 shrink-0" />
          {when}
        </span>
        <MeetingActionsMenu
          meeting={meeting}
          viewerEmployeeId={viewerEmployeeId}
          {...actions}
        />
      </div>
      <p
        data-slot="meeting-title"
        className={cn(
          "font-semibold wrap-break-word",
          isCancelledMeeting && "text-muted-foreground line-through",
        )}
      >
        {meeting.title}
      </p>
      <div className="flex flex-wrap gap-1.5">
        <Badge variant={MEETING_KIND_TONES[kindOfExisting(meeting)]}>
          <DynamicIcon name={kind.icon} aria-hidden />
          {kind.label}
          {meeting.visitNo ? ` · No. ${meeting.visitNo}` : ""}
        </Badge>
        {meeting.seriesId && <Badge variant="outline">Repeats</Badge>}
        {isCancelledMeeting && (
          <MeetingStateBadge label="Cancelled" color={stateColors.cancelled} />
        )}
        {isAwaitingTime(meeting) && (
          <MeetingStateBadge
            label="Awaiting Timesheets"
            color={stateColors.awaiting}
          />
        )}
      </div>
      {isCancelledMeeting && meeting.cancelReason && (
        <span className="text-xs text-muted-foreground">
          Reason: {meeting.cancelReason}
        </span>
      )}
      {meeting.projectName && (
        <Fact icon={Briefcase}>
          <MeetingProject meeting={meeting} />
        </Fact>
      )}
      <MeetingPlace meeting={meeting} />
      {meeting.organizerName &&
        !meeting.attendees?.some((a) => a.isOrganizer) && (
          <Fact icon={UserRound}>{meeting.organizerName}</Fact>
        )}
      {timesheets && (
        <Fact icon={Timer}>
          {timesheets === TimesheetState.FILLED
            ? "All timesheets filled"
            : `Timesheet pending: ${meeting.pendingTimesheetNames?.join(", ")}`}
        </Fact>
      )}
      {hasRoster && <Participants meeting={meeting} />}
    </article>
  );
}
