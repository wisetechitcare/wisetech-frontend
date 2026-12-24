import { useState } from "react";

import { AttendanceBadge } from "./AttendanceBadge";
import Button from "@/components/common/button/Button";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";

import type { AttendanceAppearance } from "./attendance-day";
import { CALENDAR_TONES, ToneGroup } from "@/app/pages/employee/attendance/personal/views/overview/calendar/appearance";
import type { LegendEntry, LegendKey } from "@/types/attendance/attendance-calendar";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";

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
  const [isUnusedShown, setIsUnusedShown] = useState<boolean>(false);

  const entries = LEGEND_KEYS.map((key) => ({
    key,
    count: legend.find((entry) => entry.key === key)?.count ?? 0,
  }));
  const used = entries.filter(({ key, count }) => count > 0 || picked.includes(key));
  const unusedCount = entries.length - used.length;
  const shown = isUnusedShown || used.length === 0 ? entries : used;
  const isFiltering = picked.length > 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1">
        <h3 data-slot="attendance-legend-title" className="heading-case m-0 text-xs font-bold text-muted-foreground">Legend</h3>
        <p data-slot="attendance-legend-hint" role="status" className="text-xs text-muted-foreground">
          {isFiltering && `${matchingDays} ${matchingDays === 1 ? "day" : "days"} highlighted`}
        </p>
        {isFiltering && (
          <Button variant={ButtonVariant.GHOST} size={ButtonSize.XS} onClick={() => onPickedChange([])} className="ms-auto">Clear filter</Button>
        )}
      </div>
      <ToggleGroup
        multiple
        spacing={1.5}
        aria-label="Highlight days by category"
        value={picked}
        onValueChange={(value) => onPickedChange(entries.map(({ key }) => key).filter((key) => value.includes(key)))}
        className="w-full flex-wrap max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:pb-1"
      >
        {shown.map(({ key, count }) => (
          <ToggleGroupItem
            key={key}
            value={key}
            disabled={count === 0 && !picked.includes(key)}
            className="h-auto min-w-0 p-0.5 aria-pressed:bg-transparent aria-pressed:outline-2 aria-pressed:outline-solid aria-pressed:outline-primary"
          >
            <AttendanceBadge entry={key} appearance={appearance}>
              <span className="font-bold tabular">{count}</span>
              <span className="sr-only">{count === 1 ? "day" : "days"}</span>
            </AttendanceBadge>
          </ToggleGroupItem>
        ))}
        {unusedCount > 0 && used.length > 0 && (
          <Button
            variant={ButtonVariant.GHOST}
            size={ButtonSize.XS}
            aria-expanded={isUnusedShown}
            onClick={() => setIsUnusedShown(!isUnusedShown)}
            className="h-auto rounded-full border border-dashed border-border px-2.5 py-1 text-xs leading-tight font-bold text-muted-foreground hover:border-muted-foreground hover:bg-transparent hover:text-foreground"
          >
            {isUnusedShown ? "Hide unused" : `+${unusedCount} unused`}
          </Button>
        )}
      </ToggleGroup>
    </div>
  );
}
