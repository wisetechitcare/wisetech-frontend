import { CircleX } from "lucide-react";
import type { ReactNode } from "react";

import { DayMark } from "./MeetingMarks";
import { Badge } from "@/ds/ui/badge";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";

import {
  CANCELLED_TONE,
  type HalfColors,
  type HalfLabels,
  type LifecycleColors,
  MEETING_KIND_TONES,
} from "@/lib/constants/meetings/meeting-colors";
import { cn } from "@/lib/utils";
import { DayHalf, isCancelled, type MeetingRow, splitHalves, TimesheetState, timesheetStateOf } from "@/lib/utils/meetings/meeting-row";
import { kindOfExisting, MEETING_KIND_META, MEETING_KINDS, type MeetingKind } from "@/lib/utils/meetings/meeting-types";

export enum LegendMark {
  CANCELLED = "CANCELLED",
  AM = "AM",
  PM = "PM",
  TIMESHEETS_FILLED = "TIMESHEETS_FILLED",
  TIMESHEETS_PENDING = "TIMESHEETS_PENDING",
}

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
  halfColors: HalfColors;
  halfLabels: HalfLabels;
  stateColors: LifecycleColors;
}

/** The calendar's key, and a quick filter: picking an entry shows only its meetings, picking it again shows all. */
export function MeetingsLegend({ value, onValueChange, halfColors, halfLabels, stateColors }: MeetingsLegendProps) {
  const marked = (mark: ReactNode, label: string) => <>{mark}{label}</>;
  const entries: LegendEntry[] = [
    ...MEETING_KINDS.map((kind) => ({
      value: kind,
      label: MEETING_KIND_META[kind].label,
      content: (
        <Badge variant={MEETING_KIND_TONES[kind]}>
          <DynamicIcon name={MEETING_KIND_META[kind].icon} aria-hidden />
          {MEETING_KIND_META[kind].label}
        </Badge>
      ),
    })),
    {
      value: LegendMark.CANCELLED,
      label: "Cancelled",
      content: (
        <Badge variant={CANCELLED_TONE}>
          <CircleX aria-hidden />
          <span className="line-through">Cancelled</span>
        </Badge>
      ),
    },
    {
      value: LegendMark.AM,
      label: `${halfLabels.am} meetings`,
      content: marked(<DayMark mark={DayHalf.AM} color={halfColors.am} />, `${halfLabels.am} meetings`),
    },
    {
      value: LegendMark.PM,
      label: `${halfLabels.pm} meetings`,
      content: marked(<DayMark mark={DayHalf.PM} color={halfColors.pm} />, `${halfLabels.pm} meetings`),
    },
    {
      value: LegendMark.TIMESHEETS_FILLED,
      label: "Timesheets filled",
      content: marked(<DayMark mark={TimesheetState.FILLED} color={stateColors.filled} />, "Timesheets filled"),
    },
    {
      value: LegendMark.TIMESHEETS_PENDING,
      label: "Timesheets pending",
      content: marked(<DayMark mark={TimesheetState.PENDING} color={stateColors.pending} />, "Timesheets pending"),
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
