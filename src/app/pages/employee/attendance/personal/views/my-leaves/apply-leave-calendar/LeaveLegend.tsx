import { Badge } from "@/ds/ui/badge";

import { type RangeLegendEntry, rangeToneStyle } from "./leave-day";
import {
  type AttendanceAppearance, legendPaintOf, paintStyle,
} from "@/app/pages/employee/attendance/personal/views/overview/employee-attendance-calendar/attendance-day";
import { FillMode } from "@/app/pages/employee/attendance/personal/views/overview/calendar/dayTokens";
import { DayStatus } from "@/types/attendance/attendance-calendar";

interface LeaveLegendProps {
  rangeEntries: RangeLegendEntry[];
  appearance: AttendanceAppearance;
}

const solid = (tone: string) => ({ variant: "custom" as const, style: paintStyle({ tone, fill: FillMode.SOLID }) });
const tinted = (tone: string) => ({ variant: "tinted" as const, style: rangeToneStyle(tone) });

/** Saturdays, Sundays and holidays look alike, so one entry names them all. */
export function LeaveLegend({ rangeEntries, appearance }: LeaveLegendProps) {
  const { colors, labels } = appearance;
  const entries = [
    { label: labels.today, look: { variant: "default" as const } },
    // A sandwich day is a solid circle, so its entry is solid too.
    ...rangeEntries.map(({ label, tone, isSandwich }) => ({ label, look: isSandwich ? solid(tone) : tinted(tone) })),
    { label: labels.team_off, look: solid(colors.team_off) },
    { label: labels.holiday, look: solid(legendPaintOf(DayStatus.WEEKLY_OFF, appearance).tone) },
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
