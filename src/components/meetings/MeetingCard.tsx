import {
  Briefcase,
  Clock,
  type LucideIcon,
  MapPin,
  Timer,
  UserRound,
  Video,
} from "lucide-react";
import { type CSSProperties, type ReactNode, useState } from "react";
import { Link } from "react-router-dom";

import { MeetingIcon, MeetingStateBadge, MeetingWhen } from "./MeetingMarks";
import { MeetingActionsBar, MeetingActionsMenu } from "@/app/modules/common/components/MeetingActionsMenu";
import { useIsMobile } from "@/ds/hooks/use-mobile";
import Button from "@/components/common/button/Button";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { Badge } from "@/ds/ui/badge";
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
import { cn } from "@/lib/utils";
import type { MeetingAppearance } from "@/lib/utils/meetings/meeting-appearance";
import {
  isAwaitingTime,
  isCancelled,
  isHeld,
  type MeetingAttendee,
  meetingLookOf,
  type MeetingRow,
  TimesheetState,
  timesheetStateOf,
} from "@/lib/utils/meetings/meeting-row";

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

const ROSTER_LIMIT = 8;

function Participants({ meeting }: MeetingSectionProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const { attendees = [], externalAttendees = [] } = meeting;
  const showsPending = isHeld(meeting);
  const pendingCount = showsPending
    ? attendees.filter((a) => a.pendingTimesheet).length
    : 0;
  const people = [
    ...attendees.map((person) => (
      <PersonChip
        key={person.id}
        person={person}
        role={person.isOrganizer ? "Organizer" : undefined}
        owesTime={showsPending && person.pendingTimesheet}
      />
    )),
    ...externalAttendees.map((person) => (
      <PersonChip key={`client-${person.id}`} person={person} role="Client" />
    )),
  ];
  // One over the limit still shows in full: "+1 more" takes the room of the chip it hides.
  const isCollapsible = people.length > ROSTER_LIMIT + 1;

  return (
    <div className="flex flex-col gap-1.5 border-t pt-2.5">
      <span className="text-xs font-medium text-muted-foreground">
        Participants ({people.length})
      </span>
      <ul data-slot="meeting-people" className="flex flex-wrap items-center gap-1.5">
        {isCollapsible && !isExpanded ? people.slice(0, ROSTER_LIMIT) : people}
        {isCollapsible && (
          <li>
            <Button variant={ButtonVariant.LINK} size={ButtonSize.XS} type="button" aria-expanded={isExpanded} onClick={() => setIsExpanded((v) => !v)}>
              {isExpanded ? "Show less" : `+${people.length - ROSTER_LIMIT} more`}
            </Button>
          </li>
        )}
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
  appearance: MeetingAppearance;
  isHighlighted?: boolean;
}

export function MeetingCard({
  meeting,
  viewerEmployeeId,
  appearance,
  isHighlighted = false,
  ...actions
}: MeetingCardProps) {
  const isMobile = useIsMobile();
  const isCancelledMeeting = isCancelled(meeting);
  const { stateColors, looks } = appearance;
  const kind = MEETING_KIND_META[kindOfExisting(meeting)];
  const hasRoster = !!(
    meeting.attendees?.length || meeting.externalAttendees?.length
  );
  // Only rows from an older server come without a roster; the roster itself marks who owes time.
  const timesheets = hasRoster ? null : timesheetStateOf(meeting);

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
      <div data-slot="meeting-head" className="flex items-start gap-3">
        <MeetingIcon meeting={meeting} look={meetingLookOf(meeting, looks)} isBoxed />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <p
              data-slot="meeting-title"
              className={cn(
                "font-semibold wrap-break-word",
                isCancelledMeeting && "text-muted-foreground line-through",
              )}
            >
              {meeting.title}
            </p>
            <div className="flex shrink-0 items-center gap-1.5">
              <Badge variant="custom" style={{ "--tone": looks[kindOfExisting(meeting)].color } as CSSProperties}>
                {kind.label}
                {meeting.visitNo ? ` · No. ${meeting.visitNo}` : ""}
              </Badge>
              {isMobile && (
                <MeetingActionsMenu
                  meeting={meeting}
                  viewerEmployeeId={viewerEmployeeId}
                  {...actions}
                />
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="flex items-center gap-1.5 text-xs font-semibold tabular">
              <Clock aria-hidden className="size-3.5 shrink-0" />
              <MeetingWhen meeting={meeting} />
            </span>
            {meeting.projectName && (
              <Fact icon={Briefcase}>
                <MeetingProject meeting={meeting} />
              </Fact>
            )}
          </div>
          <MeetingPlace meeting={meeting} />
          {(meeting.seriesId || isCancelledMeeting || isAwaitingTime(meeting)) && (
            <div className="flex flex-wrap gap-1.5">
              {meeting.seriesId && <Badge variant="outline">Repeats</Badge>}
              {isCancelledMeeting && (
                <MeetingStateBadge label="Cancelled" color={stateColors.cancelled} />
              )}
              {isAwaitingTime(meeting) && (
                <MeetingStateBadge label="Awaiting Timesheets" color={stateColors.awaiting} />
              )}
            </div>
          )}
          {isCancelledMeeting && meeting.cancelReason && (
            <span className="text-xs text-muted-foreground">
              Reason: {meeting.cancelReason}
            </span>
          )}
        </div>
      </div>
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
      {!isMobile && (
        <MeetingActionsBar
          meeting={meeting}
          viewerEmployeeId={viewerEmployeeId}
          {...actions}
        />
      )}
    </article>
  );
}
