import { Badge } from "@/ds/ui/badge";

import type { UnpaidColors } from "./leave-day";
import {
  type AttendanceAppearance, legendPaintOf, paintStyle,
} from "@/app/pages/employee/attendance/personal/views/overview/employee-attendance-calendar/attendance-day";
import { DayStatus } from "@/types/attendance/attendance-calendar";
import { FillMode } from "@/app/pages/employee/attendance/personal/views/overview/calendar/dayTokens";

interface LeaveLegendProps extends UnpaidColors {
  hasUnpaid: boolean;
  hasSandwich: boolean;
  appearance: AttendanceAppearance;
}

const solid = (tone: string) => ({ variant: "custom" as const, style: paintStyle({ tone, fill: FillMode.SOLID }) });

/** Saturdays, Sundays and holidays look alike, so one entry names them all. */
export function LeaveLegend({ hasUnpaid, hasSandwich, appearance, unpaidColor, sandwichColor }: LeaveLegendProps) {
  const { colors, labels } = appearance;
  const entries = [
    { label: labels.today, look: { variant: "default" as const } },
    { label: "Charged", look: { variant: "tinted" as const } },
    { label: labels.team_off, look: solid(colors.team_off) },
    { label: labels.holiday, look: solid(legendPaintOf(DayStatus.WEEKLY_OFF, appearance).tone) },
    ...(hasUnpaid ? [{ label: "Unpaid leave", look: solid(unpaidColor) }] : []),
    ...(hasSandwich ? [{ label: "Sandwich · Unpaid", look: solid(sandwichColor) }] : []),
  ];

  return (
    <div className="flex flex-col gap-2">
      <h3 data-slot="leave-legend-title" className="heading-case text-sm">Legend</h3>
      <ul aria-label="Legend" className="flex flex-wrap gap-1.5">
        {entries.map(({ label, look }) => (
          <li key={label}>
            <Badge dot {...look}>{label}</Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}
