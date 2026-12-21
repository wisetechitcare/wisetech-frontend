import dayjs from "dayjs";
import type { CSSProperties } from "react";

import { IconBox } from "@/ds/patterns/icon-box";
import { Badge } from "@/ds/ui/badge";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";

import { useHourCycle } from "@/ds/hooks/use-hour-cycle";
import { toneStyle } from "@/ds/lib/tone";
import { CLOCK_FORMAT } from "@/lib/constants/common";
import type { MeetingLook } from "@/lib/constants/meetings/meeting-colors";
import { cn } from "@/lib/utils";
import { isCancelled, type MeetingRow } from "@/lib/utils/meetings/meeting-row";
import { kindOfExisting, MEETING_KIND_META } from "@/lib/utils/meetings/meeting-types";
import { formatDate } from "@/utils/dateFormats";

interface DayMarkProps {
  /** A saved icon, from the page's `markIcons`. */
  icon: string;
  color: string;
}

/** Decorative: name the mark beside it. */
export function DayMark({ icon, color }: DayMarkProps) {
  return <IconBox tone={color} size="sm" className="size-6 rounded-md" icon={<DynamicIcon name={icon} />} />;
}

interface MeetingLookBadgeProps {
  look: MeetingLook;
  label: string;
  isCancelled?: boolean;
}

/** A kind of meeting, or a cancelled one, as the calendar's legend and Meetings → Configure show it. */
export function MeetingLookBadge({ look, label, isCancelled: isStruck = false }: MeetingLookBadgeProps) {
  return (
    <Badge variant="custom" style={{ "--tone": look.color } as CSSProperties}>
      <DynamicIcon name={look.icon} aria-hidden />
      <span className={cn(isStruck && "line-through")}>{label}</span>
    </Badge>
  );
}

interface MeetingIconProps {
  meeting: MeetingRow;
  /** The meeting's look: `meetingLookOf`. */
  look: MeetingLook;
  /** In a tinted box, for a row of a list. */
  isBoxed?: boolean;
}

/** The meeting's category, or that it is cancelled. */
export function MeetingIcon({ meeting, look, isBoxed = false }: MeetingIconProps) {
  const label = isCancelled(meeting) ? "Cancelled" : MEETING_KIND_META[kindOfExisting(meeting)].label;
  const icon = <DynamicIcon name={look.icon} role="img" aria-label={label} className="size-4" />;
  if (!isBoxed) return icon;
  return (
    <>
      <IconBox icon={icon} tone={look.color} size="sm" />
      <span className="sr-only">{label}</span>
    </>
  );
}

interface MeetingWhenProps {
  meeting: MeetingRow;
}

export function MeetingWhen({ meeting }: MeetingWhenProps) {
  const clock = CLOCK_FORMAT[useHourCycle()];
  const start = dayjs(meeting.startDate);
  const end = dayjs(meeting.endDate);
  return start.isSame(end, "day")
    ? `${start.format(clock)} – ${end.format(clock)}`
    : `${formatDate(start)} ${start.format(clock)} – ${formatDate(end)} ${end.format(clock)}`;
}

interface MeetingStateBadgeProps {
  label: string;
  color: string;
}

/** The configured colour is only the dot, so the label stays readable whatever colour was picked. */
export function MeetingStateBadge({ label, color }: MeetingStateBadgeProps) {
  return <Badge variant="outline" dot style={toneStyle(color)} className="before:bg-tone-strong">{label}</Badge>;
}
