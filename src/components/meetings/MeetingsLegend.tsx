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
}

/** The calendar's key, and a quick filter: picking an entry shows only its meetings, picking it again shows all. */
export function MeetingsLegend({ value, onValueChange, appearance }: MeetingsLegendProps) {
  const { halfColors, halfLabels, stateColors, markIcons, looks } = appearance;
  const marked = (mark: ReactNode, label: string) => <>{mark}{label}</>;
  const entries: EventLegendEntry<LegendPick>[] = [
    ...MEETING_KINDS.map((kind) => ({
      value: kind,
      label: MEETING_KIND_META[kind].label,
      content: <AppearanceBadge {...looks[kind]} label={MEETING_KIND_META[kind].label} />,
    })),
    {
      value: LegendMark.CANCELLED,
      label: "Cancelled",
      content: <AppearanceBadge {...looks[LegendMark.CANCELLED]} label="Cancelled" isStruck />,
    },
    {
      value: LegendMark.AM,
      label: `${halfLabels.am} meetings`,
      content: marked(<DayMark icon={markIcons.am} color={halfColors.am} />, `${halfLabels.am} meetings`),
    },
    {
      value: LegendMark.PM,
      label: `${halfLabels.pm} meetings`,
      content: marked(<DayMark icon={markIcons.pm} color={halfColors.pm} />, `${halfLabels.pm} meetings`),
    },
    {
      value: LegendMark.TIMESHEETS_FILLED,
      label: "Timesheets filled",
      content: marked(<DayMark icon={markIcons.filled} color={stateColors.filled} />, "Timesheets filled"),
    },
    {
      value: LegendMark.TIMESHEETS_PENDING,
      label: "Timesheets pending",
      content: marked(<DayMark icon={markIcons.pending} color={stateColors.pending} />, "Timesheets pending"),
    },
  ];

  return <EventLegend entries={entries} value={value} onValueChange={onValueChange} />;
}
