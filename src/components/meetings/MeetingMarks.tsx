import { ClockAlert, ClockCheck, Sun, Sunset } from "lucide-react";
import type { ReactNode } from "react";

import { IconBox } from "@/ds/patterns/icon-box";
import { Badge } from "@/ds/ui/badge";

import { toneStyle } from "@/ds/lib/tone";
import { DayHalf, TimesheetState } from "@/lib/utils/meetings/meeting-row";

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

interface MeetingStateBadgeProps {
  label: string;
  color: string;
}

/** The configured colour is only the dot, so the label stays readable whatever colour was picked. */
export function MeetingStateBadge({ label, color }: MeetingStateBadgeProps) {
  return <Badge variant="outline" dot style={toneStyle(color)} className="before:bg-tone-strong">{label}</Badge>;
}
