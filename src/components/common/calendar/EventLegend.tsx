import type { ReactNode } from "react";

import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";

import { cn } from "@/lib/utils";

export interface EventLegendEntry<T extends string> {
  value: T;
  label: string;
  content: ReactNode;
}

interface EventLegendProps<T extends string> {
  entries: EventLegendEntry<T>[];
  value: T | null;
  onValueChange: (pick: T | null) => void;
}

/** An event calendar's key, and a quick filter: picking an entry shows only its events, picking it again shows all. */
export function EventLegend<T extends string>({ entries, value, onValueChange }: EventLegendProps<T>) {
  return (
    <ToggleGroup
      data-slot="event-legend"
      aria-label="Show only"
      spacing={1}
      className="flex-wrap"
      value={value ? [value] : []}
      onValueChange={([next]) => onValueChange((next as T | undefined) ?? null)}
    >
      {entries.map((entry) => (
        <ToggleGroupItem
          key={entry.value}
          value={entry.value}
          aria-label={`Show only ${entry.label}`}
          data-slot="event-legend-item"
          className={cn(
            "h-auto gap-1.5 px-1.5 py-1 text-xs font-normal text-foreground",
            "aria-pressed:border-transparent aria-pressed:bg-muted aria-pressed:text-foreground aria-pressed:ring-2 aria-pressed:ring-primary",
            "aria-pressed:hover:bg-muted aria-pressed:hover:text-foreground",
            value && value !== entry.value && "opacity-50 hover:opacity-100",
          )}
        >
          {entry.content}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
