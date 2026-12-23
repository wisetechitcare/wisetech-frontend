import { type ReactNode, useRef, useState } from "react";
import { flushSync } from "react-dom";

import Button from "@/components/common/button/Button";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { cn } from "@/lib/utils";

export interface LegendFilterEntry<T extends string> {
  value: T;
  /** Its text names the entry for screen readers: a Badge, or a mark with its label. */
  content: ReactNode;
  /** Nothing on screen has it: folded behind "N unused". */
  isUnused?: boolean;
}

interface LegendFilterProps<T extends string> {
  /** What picking does, for screen readers: "Highlight days by category". */
  label: string;
  entries: LegendFilterEntry<T>[];
  value: T[];
  onValueChange: (picks: T[]) => void;
  /** What the picks match, shown while something is picked: "9 days highlighted". */
  hint?: string;
}

/** A calendar's key that also filters: pick any number of entries, or clear them all. The page applies the picks. */
export function LegendFilter<T extends string>({ label, entries, value, onValueChange, hint }: LegendFilterProps<T>) {
  const legendRef = useRef<HTMLDivElement>(null);
  const [isUnusedShown, setIsUnusedShown] = useState<boolean>(false);

  const used = entries.filter((entry) => !entry.isUnused || value.includes(entry.value));
  const unusedCount = entries.length - used.length;
  const shown = isUnusedShown || used.length === 0 ? entries : used;

  const clear = () => {
    flushSync(() => onValueChange([]));
    // The pressed button is gone, so the first entry takes the focus.
    legendRef.current?.querySelector<HTMLElement>("[aria-pressed]")?.focus();
  };

  return (
    <div ref={legendRef} data-slot="legend-filter" className="flex flex-col gap-2">
      <div className="flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1">
        <h3 data-slot="legend-filter-title" className="heading-case text-sm">Legend</h3>
        <p data-slot="legend-filter-hint" role="status" className="text-xs text-muted-foreground">{value.length > 0 && hint}</p>
        {value.length > 0 && (
          <Button variant={ButtonVariant.GHOST} size={ButtonSize.XS} onClick={clear}>Clear filter</Button>
        )}
        {unusedCount > 0 && used.length > 0 && (
          <Button
            variant={ButtonVariant.GHOST}
            size={ButtonSize.XS}
            aria-expanded={isUnusedShown}
            onClick={() => setIsUnusedShown(!isUnusedShown)}
            className="ms-auto"
          >
            {isUnusedShown ? "Hide unused" : `${unusedCount} unused`}
          </Button>
        )}
      </div>
      <ToggleGroup
        multiple
        spacing={1}
        aria-label={label}
        value={value}
        onValueChange={(picks) => onValueChange(picks as T[])}
        className="-mx-0.5 flex-wrap"
      >
        {shown.map((entry) => (
          <ToggleGroupItem
            key={entry.value}
            value={entry.value}
            disabled={entry.isUnused && !value.includes(entry.value)}
            className={cn(
              "h-auto min-w-0 p-0.5 aria-pressed:bg-transparent aria-pressed:text-foreground aria-pressed:outline-2 aria-pressed:outline-solid aria-pressed:outline-primary",
              "aria-pressed:hover:bg-transparent aria-pressed:hover:text-foreground aria-pressed:[&_.text-muted-foreground]:text-muted-foreground",
            )}
          >
            {entry.content}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
