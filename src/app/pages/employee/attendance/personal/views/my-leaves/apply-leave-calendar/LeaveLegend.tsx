import { Badge } from "@/ds/ui/badge";

import { CHARGED_STYLE } from "./leave-day";
import {
  type AttendanceAppearance, legendPaintOf, paintStyle,
} from "@/app/pages/employee/attendance/personal/views/overview/employee-attendance-calendar/attendance-day";
import { cn } from "@/lib/utils";

interface LeaveLegendProps {
  hasSandwich: boolean;
  appearance: AttendanceAppearance;
  sandwichColor: string;
}

const solid = (tone: string) => ({ variant: "custom" as const, style: paintStyle({ tone, fill: "solid" }) });

/** The entries of the live leave calendar, in its order. Saturdays, Sundays and holidays look alike, so one entry names them all. */
export function LeaveLegend({ hasSandwich, appearance, sandwichColor }: LeaveLegendProps) {
  const { colors, labels } = appearance;
  const entries = [
    { label: labels.today, look: solid(colors.today) },
    { label: "Charged", look: { className: cn("text-primary", CHARGED_STYLE) } },
    { label: labels.team_off, look: solid(colors.team_off) },
    { label: labels.holiday, look: solid(legendPaintOf("weekly_off", appearance).tone) },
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
