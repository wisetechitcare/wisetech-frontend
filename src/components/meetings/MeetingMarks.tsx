import dayjs from "dayjs";
import { CircleX, ClockAlert, ClockCheck, Sun, Sunset } from "lucide-react";
import type { ReactNode } from "react";

import { IconBox } from "@/ds/patterns/icon-box";
import { Badge } from "@/ds/ui/badge";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";

import { useHourCycle } from "@/ds/hooks/use-hour-cycle";
import { toneStyle } from "@/ds/lib/tone";
import { CLOCK_FORMAT } from "@/lib/constants/common";
import { DayHalf, isCancelled, type MeetingRow, meetingToneOf, TimesheetState } from "@/lib/utils/meetings/meeting-row";
import { kindOfExisting, MEETING_KIND_META } from "@/lib/utils/meetings/meeting-types";
import { formatDate } from "@/utils/dateFormats";

const MARK_ICONS: Record<DayHalf | TimesheetState, ReactNode> = {
  [DayHalf.AM]: <Sun />,
  [DayHalf.PM]: <Sunset />,
  [TimesheetState.FILLED]: <ClockCheck />,
  [TimesheetState.PENDING]: <ClockAlert />,
};

interface DayMarkProps {
  mark: DayHalf | TimesheetState;
  color: string;
}

/** Decorative: name the mark beside it. */
export function DayMark({ mark, color }: DayMarkProps) {
  return <IconBox tone={color} size="sm" className="size-6 rounded-md" icon={MARK_ICONS[mark]} />;
}

interface MeetingIconProps {
  meeting: MeetingRow;
  /** In a tinted box, for a row of a list. */
  isBoxed?: boolean;
}

/** The meeting's category, or that it is cancelled. */
export function MeetingIcon({ meeting, isBoxed = false }: MeetingIconProps) {
  const kind = MEETING_KIND_META[kindOfExisting(meeting)];
  const label = isCancelled(meeting) ? "Cancelled" : kind.label;
  const icon = isCancelled(meeting)
    ? <CircleX role="img" aria-label={label} />
    : <DynamicIcon name={kind.icon} role="img" aria-label={label} className="size-4" />;
  if (!isBoxed) return icon;
  return (
    <>
      <IconBox icon={icon} tone={meetingToneOf(meeting)} size="sm" />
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
