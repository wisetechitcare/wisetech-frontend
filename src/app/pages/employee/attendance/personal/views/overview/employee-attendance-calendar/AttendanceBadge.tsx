import type { ReactNode } from "react";

import { Badge } from "@/ds/ui/badge";

import { type AttendanceAppearance, legendPaintOf, paintStyle } from "./attendance-day";
import { legendLabel } from "@app/pages/employee/attendance/personal/views/overview/calendar/dayTokens";
import type { LegendKey } from "@app/pages/employee/attendance/personal/views/overview/calendar/types";

interface AttendanceBadgeProps {
  entry: LegendKey;
  appearance: AttendanceAppearance;
  children?: ReactNode;
}

export function AttendanceBadge({ entry, appearance, children }: AttendanceBadgeProps) {
  const paint = legendPaintOf(entry, appearance);
  const label = legendLabel(entry, appearance.labels);

  if (paint.fill === "none") return <Badge variant="neutral" dot>{label}{children}</Badge>;
  return <Badge variant="custom" dot style={paintStyle(paint)}>{label}{children}</Badge>;
}
