import type { ReactNode } from "react";

import { Badge } from "@/ds/ui/badge";

import { type AttendanceAppearance, legendPaintOf, paintStyle } from "./attendance-day";
import { FillMode, legendLabel } from "@/app/pages/employee/attendance/personal/views/overview/calendar/dayTokens";
import type { LegendKey } from "@/types/attendance/attendance-calendar";

interface AttendanceBadgeProps {
  entry: LegendKey;
  appearance: AttendanceAppearance;
  children?: ReactNode;
}

export function AttendanceBadge({ entry, appearance, children }: AttendanceBadgeProps) {
  const paint = legendPaintOf(entry, appearance);
  const label = legendLabel(entry, appearance.labels);

  if (paint.fill === FillMode.NONE && !paint.ring) return <Badge variant="neutral" dot>{label}{children}</Badge>;
  return <Badge variant="custom" dot style={paintStyle(paint)}>{label}{children}</Badge>;
}
