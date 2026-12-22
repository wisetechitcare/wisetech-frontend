import type { ReactNode } from "react";

import { DayMark } from "./MeetingMarks";
import { AppearanceBadge } from "@/components/calendar/AppearanceBadge";
import { EventLegend, type EventLegendEntry } from "@/components/common/calendar/EventLegend";

import { LegendMark } from "@/lib/constants/meetings/meeting-colors";
import type { MeetingAppearance } from "@/lib/utils/meetings/meeting-appearance";
import { isCancelled, type MeetingRow, splitHalves, TimesheetState, timesheetStateOf } from "@/lib/utils/meetings/meeting-row";
import { kindOfExisting, MEETING_KIND_META, MEETING_KINDS, type MeetingKind } from "@/lib/utils/meetings/meeting-types";

export type LegendPick = MeetingKind | LegendMark;

/** Whether a meeting carries the legend entry the viewer picked; the same rules the day marks are drawn by. */
export const matchesLegend = (meeting: MeetingRow, pick: LegendPick | null, viewerId?: string) => {
  switch (pick) {
    case null:
      return true;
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

interface MeetingsLegendProps {
  value: LegendPick | null;
  onValueChange: (pick: LegendPick | null) => void;
  appearance: MeetingAppearance;
  /** The meetings each entry counts: those of the period on screen. */
  meetings: MeetingRow[];
  viewerId?: string;
}

/** The calendar's key with each entry's count, and the filter: picking an entry shows only its meetings, picking it again shows all. */
export function MeetingsLegend({ value, onValueChange, appearance, meetings, viewerId }: MeetingsLegendProps) {
  const { halfColors, halfLabels, stateColors, markIcons, looks } = appearance;
  const counted = (pick: LegendPick, label: string) =>
    `${label} (${meetings.filter((meeting) => matchesLegend(meeting, pick, viewerId)).length})`;
  const marked = (pick: LegendPick, mark: ReactNode, label: string) => {
    const text = counted(pick, label);
    return { value: pick, label: text, content: <>{mark}{text}</> };
  };
  const cancelled = counted(LegendMark.CANCELLED, "Cancelled");
  const entries: EventLegendEntry<LegendPick>[] = [
    ...MEETING_KINDS.map((kind) => {
      const label = counted(kind, MEETING_KIND_META[kind].label);
      return { value: kind, label, content: <AppearanceBadge {...looks[kind]} label={label} /> };
    }),
    {
      value: LegendMark.CANCELLED,
      label: cancelled,
      content: <AppearanceBadge {...looks[LegendMark.CANCELLED]} label={cancelled} isStruck />,
    },
    marked(LegendMark.AM, <DayMark icon={markIcons.am} color={halfColors.am} />, `${halfLabels.am} meetings`),
    marked(LegendMark.PM, <DayMark icon={markIcons.pm} color={halfColors.pm} />, `${halfLabels.pm} meetings`),
    marked(LegendMark.TIMESHEETS_FILLED, <DayMark icon={markIcons.filled} color={stateColors.filled} />, "Timesheets filled"),
    marked(LegendMark.TIMESHEETS_PENDING, <DayMark icon={markIcons.pending} color={stateColors.pending} />, "Timesheets pending"),
  ];

  return <EventLegend entries={entries} value={value} onValueChange={onValueChange} />;
}
