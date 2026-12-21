import type { ReactNode } from "react";

import { DayMark, MeetingLookBadge } from "./MeetingMarks";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";

import { LegendMark } from "@/lib/constants/meetings/meeting-colors";
import { cn } from "@/lib/utils";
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

interface LegendEntry {
  value: LegendPick;
  label: string;
  content: ReactNode;
}

interface MeetingsLegendProps {
  value: LegendPick | null;
  onValueChange: (pick: LegendPick | null) => void;
  appearance: MeetingAppearance;
}

/** The calendar's key, and a quick filter: picking an entry shows only its meetings, picking it again shows all. */
export function MeetingsLegend({ value, onValueChange, appearance }: MeetingsLegendProps) {
  const { halfColors, halfLabels, stateColors, markIcons, looks } = appearance;
  const marked = (mark: ReactNode, label: string) => <>{mark}{label}</>;
  const entries: LegendEntry[] = [
    ...MEETING_KINDS.map((kind) => ({
      value: kind,
      label: MEETING_KIND_META[kind].label,
      content: <MeetingLookBadge look={looks[kind]} label={MEETING_KIND_META[kind].label} />,
    })),
    {
      value: LegendMark.CANCELLED,
      label: "Cancelled",
      content: <MeetingLookBadge look={looks[LegendMark.CANCELLED]} label="Cancelled" isCancelled />,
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

  return (
    <ToggleGroup
      data-slot="meetings-legend"
      aria-label="Show only"
      spacing={1}
      className="flex-wrap"
      value={value ? [value] : []}
      onValueChange={([next]) => onValueChange((next as LegendPick | undefined) ?? null)}
    >
      {entries.map((entry) => (
        <ToggleGroupItem
          key={entry.value}
          value={entry.value}
          aria-label={`Show only ${entry.label}`}
          data-slot="meetings-legend-item"
          className={cn(
            "h-auto gap-1.5 px-1.5 py-1 text-xs font-normal text-foreground",
            "aria-pressed:border-transparent aria-pressed:bg-muted aria-pressed:text-foreground aria-pressed:ring-2 aria-pressed:ring-primary",
            "aria-pressed:hover:bg-muted aria-pressed:hover:text-foreground",
            value && value !== entry.value && "opacity-50 hover:opacity-100",
          )}
        >
          {entry.content}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
