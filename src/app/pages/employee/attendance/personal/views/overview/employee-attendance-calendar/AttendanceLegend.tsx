import { AttendanceBadge } from "./AttendanceBadge";
import { LegendFilter } from "@/components/common/calendar/LegendFilter";

import type { AttendanceAppearance } from "./attendance-day";
import { CALENDAR_TONES, ToneGroup } from "@/app/pages/employee/attendance/personal/views/overview/calendar/appearance";
import type { LegendEntry, LegendKey } from "@/types/attendance/attendance-calendar";

/** Not `LEGEND_TONES`, which leaves some marks out: the days carry no text, so every colour and dot is explained here. */
const LEGEND_KEYS = CALENDAR_TONES.filter(({ group }) => group !== ToneGroup.GRID).map(({ key }) => key as LegendKey);

interface AttendanceLegendProps {
  legend: LegendEntry[];
  appearance: AttendanceAppearance;
  picked: LegendKey[];
  matchingDays: number;
  onPickedChange: (picked: LegendKey[]) => void;
}

export function AttendanceLegend({ legend, appearance, picked, matchingDays, onPickedChange }: AttendanceLegendProps) {
  const entries = LEGEND_KEYS.map((key) => {
    const count = legend.find((entry) => entry.key === key)?.count ?? 0;
    return {
      value: key,
      isUnused: count === 0,
      content: (
        <AttendanceBadge entry={key} appearance={appearance}>
          <span className="font-bold tabular">{count}</span>
          <span className="sr-only">{count === 1 ? "day" : "days"}</span>
        </AttendanceBadge>
      ),
    };
  });

  return (
    <LegendFilter
      label="Highlight days by category"
      entries={entries}
      value={picked}
      onValueChange={onPickedChange}
      hint={`${matchingDays} ${matchingDays === 1 ? "day" : "days"} highlighted`}
    />
  );
}
