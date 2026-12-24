import { useState } from "react";

import Button from "@/components/common/button/Button";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";

import { type AttendanceAppearance, legendPaintOf, paintStyle } from "./attendance-day";
import { CALENDAR_TONES, ToneGroup } from "@/app/pages/employee/attendance/personal/views/overview/calendar/appearance";
import {
  FillMode, legendLabel, resolveLegendVisual, RingMode,
} from "@/app/pages/employee/attendance/personal/views/overview/calendar/dayTokens";
import { DayStatus, type LegendEntry, type LegendKey } from "@/types/attendance/attendance-calendar";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { toneStyle } from "@/ds/lib/tone";
import { cn } from "@/lib/utils";

/** Not `LEGEND_TONES`, which leaves some marks out: the days carry no text, so every colour and dot is explained here. */
const LEGEND_KEYS = CALENDAR_TONES.filter(({ group }) => group !== ToneGroup.GRID).map(({ key }) => key as LegendKey);

const SWATCH = "block size-2.5 shrink-0 rounded-full";

/** Mirrors the day's shape, not just its colour: a ring, a dashed ring, a dot under the numeral, or a fill. */
function LegendSwatch({ entry, appearance }: { entry: LegendKey; appearance: AttendanceAppearance }) {
  const paint = legendPaintOf(entry, appearance);
  const { dots } = resolveLegendVisual(entry);
  const style = paintStyle(paint);

  if (paint.ring) {
    return <i aria-hidden className={cn(SWATCH, "border-2 border-tone-strong", paint.ring === RingMode.DASHED && "border-dashed")} style={style} />;
  }
  if (dots.length > 0) {
    return (
      <span aria-hidden className="grid size-2.5 shrink-0 place-items-end justify-center">
        <i className="block size-1.5 rounded-full bg-tone-strong" style={style} />
      </span>
    );
  }
  return <i aria-hidden className={cn(SWATCH, "bg-tone-strong", paint.fill === FillMode.TINT && "bg-tone-strong/60")} style={style} />;
}

/** Modifiers sit on a present day, so their count takes the present colour, as the old legend did. */
const countToneOf = (entry: LegendKey, appearance: AttendanceAppearance) =>
  legendPaintOf(resolveLegendVisual(entry).dots.length > 0 ? DayStatus.PRESENT : entry, appearance).tone;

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
            style={toneStyle(countToneOf(key, appearance))}
            className={cn(
              "h-auto min-w-0 gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 hover:bg-card hover:border-tone-strong/40 disabled:opacity-30",
              "aria-pressed:border-tone-strong/50 aria-pressed:bg-tone-strong/10 aria-pressed:text-foreground aria-pressed:ring-1 aria-pressed:ring-tone-strong aria-pressed:hover:bg-tone-strong/10 aria-pressed:hover:text-foreground",
            )}
          >
            <LegendSwatch entry={key} appearance={appearance} />
            <span className="text-xs leading-tight font-bold text-foreground/80">{legendLabel(key, appearance.labels)}</span>
            <span className="text-xs leading-tight font-extrabold tabular text-(--tone-ink)">{count}</span>
            <span className="sr-only">{count === 1 ? "day" : "days"}</span>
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
