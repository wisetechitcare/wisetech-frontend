import type { ReactNode } from "react";

import { Badge } from "@/ds/ui/badge";

import { type AttendanceAppearance, legendPaintOf, paintStyle } from "./attendance-day";
import {
  FillMode, legendLabel, resolveLegendVisual, RingMode,
} from "@/app/pages/employee/attendance/personal/views/overview/calendar/dayTokens";
import type { LegendKey } from "@/types/attendance/attendance-calendar";

interface AttendanceBadgeProps {
  entry: LegendKey;
  appearance: AttendanceAppearance;
  children?: ReactNode;
}

/** The dot takes the shape the day has on the calendar. */
function dotShapeOf(entry: LegendKey, ring?: RingMode) {
  if (ring === RingMode.DASHED) return "dashed";
  if (ring === RingMode.SOLID) return "ring";
  return resolveLegendVisual(entry).dots.length > 0 ? "small" : true;
}

export function AttendanceBadge({ entry, appearance, children }: AttendanceBadgeProps) {
  const paint = legendPaintOf(entry, appearance);
  const label = legendLabel(entry, appearance.labels);
  const dot = dotShapeOf(entry, paint.ring);

  if (paint.fill === FillMode.NONE && !paint.ring) return <Badge variant="neutral" dot={dot}>{label}{children}</Badge>;
  return <Badge variant="custom" dot={dot} style={paintStyle(paint)}>{label}{children}</Badge>;
}
