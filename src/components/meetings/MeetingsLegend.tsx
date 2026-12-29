import type { ReactNode } from "react";

import { DayMark } from "./MeetingMarks";
import { AppearanceBadge } from "@/components/calendar/AppearanceBadge";
import { LegendFilter, type LegendFilterEntry } from "@/components/common/calendar/LegendFilter";

import { LegendMark } from "@/lib/constants/meetings/meeting-colors";
import type { MeetingAppearance } from "@/lib/utils/meetings/meeting-appearance";
import { isCancelled, type MeetingRow, splitHalves, TimesheetState, timesheetStateOf } from "@/lib/utils/meetings/meeting-row";
import { kindOfExisting, MEETING_KIND_META, MEETING_KINDS, type MeetingKind } from "@/lib/utils/meetings/meeting-types";

export type LegendPick = MeetingKind | LegendMark;

/** Whether a meeting carries a legend entry; the same rules the day marks are drawn by. */
const matchesPick = (meeting: MeetingRow, pick: LegendPick, viewerId?: string) => {
  switch (pick) {
    case LegendMark.CANCELLED:
      return isCancelled(meeting);
    case LegendMark.AM:
      return splitHalves([meeting]).am.length > 0;
    case LegendMark.PM:
      return splitHalves([meeting]).pm.length > 0;
    case LegendMark.TIMESHEETS_FILLED:
      return timesheetStateOf(meeting, viewerId) === TimesheetState.FILLED;
    case LegendMark.TIMESHEETS_PENDING:
      return timesheetStateOf(meeting, viewerId) === TimesheetState.PENDING;
    default:
      return kindOfExisting(meeting) === pick;
  }
};

/** Whether a meeting carries any legend entry the viewer picked, or nothing is picked. */
export const matchesLegend = (meeting: MeetingRow, picks: LegendPick[], viewerId?: string) =>
  picks.length === 0 || picks.some((pick) => matchesPick(meeting, pick, viewerId));

interface MeetingsLegendProps {
  value: LegendPick[];
  onValueChange: (picks: LegendPick[]) => void;
  appearance: MeetingAppearance;
  /** The meetings each entry counts: those of the period on screen. */
  meetings: MeetingRow[];
  viewerId?: string;
}

/** The calendar's key with each entry's count, and the filter: only the meetings of the picked entries show, or all when none is picked. */
export function MeetingsLegend({ value, onValueChange, appearance, meetings, viewerId }: MeetingsLegendProps) {
  const { halfColors, halfLabels, stateColors, markIcons, looks } = appearance;
  const counted = (pick: LegendPick, label: string) =>
    `${label} (${meetings.filter((meeting) => matchesPick(meeting, pick, viewerId)).length})`;
  const marked = (pick: LegendPick, mark: ReactNode, label: string) => ({
    value: pick,
    content: <span className="flex items-center gap-1.5 px-1.5 text-xs font-normal">{mark}{counted(pick, label)}</span>,
  });
  const entries: LegendFilterEntry<LegendPick>[] = [
    ...MEETING_KINDS.map((kind) => ({
      value: kind,
      content: <AppearanceBadge {...looks[kind]} label={counted(kind, MEETING_KIND_META[kind].label)} />,
    })),
    {
      value: LegendMark.CANCELLED,
      content: <AppearanceBadge {...looks[LegendMark.CANCELLED]} label={counted(LegendMark.CANCELLED, "Cancelled")} isStruck />,
    },
    marked(LegendMark.AM, <DayMark icon={markIcons.am} color={halfColors.am} />, `${halfLabels.am} meetings`),
    marked(LegendMark.PM, <DayMark icon={markIcons.pm} color={halfColors.pm} />, `${halfLabels.pm} meetings`),
    marked(LegendMark.TIMESHEETS_FILLED, <DayMark icon={markIcons.filled} color={stateColors.filled} />, "Timesheets filled"),
    marked(LegendMark.TIMESHEETS_PENDING, <DayMark icon={markIcons.pending} color={stateColors.pending} />, "Timesheets pending"),
  ];

  return <LegendFilter label="Show only" entries={entries} value={value} onValueChange={onValueChange} />;
}
