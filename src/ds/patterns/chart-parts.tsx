import * as React from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip";

import { toneColor, toneStyle } from "@/ds/lib/tone";
import { cn } from "@/ds/lib/utils";

/** One entry of a chart's legend or tooltip: a colour swatch, a name and, where it helps, the amount and its share. */
export interface ChartKeyItem {
  key: React.Key;
  label: React.ReactNode;
  color: string;
  value?: React.ReactNode;
  /** The part's share of the whole, from 0 to 1. */
  share?: number;
}

/**
 * The paint of slice or series `index`: its tone when it has one (a status, a hue or an admin's hex), else the five
 * chart colours in turn (`--ts-chart-1…5` in tokens.css).
 */
export function chartColor(index: number, tone?: string): string {
  return tone ? toneColor(tone) : `var(--ts-chart-${(index % 5) + 1})`;
}

export function formatChartValue(value: number): string {
  return value.toLocaleString();
}

interface ChartKeyRowProps {
  item: ChartKeyItem;
}

function ChartKeyRow({ item }: ChartKeyRowProps) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span
        aria-hidden
        style={toneStyle(item.color)}
        className="size-2.5 shrink-0 rounded-full bg-tone-strong"
      />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.value !== undefined && (
        <span className="tabular shrink-0 font-semibold">{item.value}</span>
      )}
      {item.share !== undefined && (
        <span className="tabular w-9 shrink-0 text-right text-muted-foreground">
          {Math.round(item.share * 100)}%
        </span>
      )}
    </span>
  );
}

interface ChartLegendProps {
  items: readonly ChartKeyItem[];
  className?: string;
}

/** Names every series or slice in text, so the chart's meaning never rests on colour alone. */
export function ChartLegend({ items, className }: ChartLegendProps) {
  return (
    <ul
      className={cn(
        "flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs",
        className,
      )}
    >
      {items.map((item) => (
        <li key={item.key} className="min-w-0">
          <ChartKeyRow item={item} />
        </li>
      ))}
    </ul>
  );
}

/** Where a focused mark is, in the chart's own pixels: TanStack's `ChartPoint` has these. */
export interface ChartAnchor {
  x: number;
  y: number;
}

interface ChartFocus<TPoint> {
  points: readonly TPoint[];
  open: boolean;
}

/** The points under the pointer or the arrow keys. The last ones stay while the tooltip closes, so it fades out whole. */
export function useChartFocus<TPoint extends ChartAnchor>() {
  const [focus, setFocus] = React.useState<ChartFocus<TPoint>>({
    points: [],
    open: false,
  });
  const onFocusGroupChange = React.useCallback(
    (points: readonly TPoint[]) =>
      setFocus((last) =>
        points.length > 0
          ? { points, open: true }
          : last.open
            ? { ...last, open: false }
            : last,
      ),
    [],
  );
  return { ...focus, onFocusGroupChange };
}

interface ChartTooltipProps {
  open: boolean;
  points: readonly ChartAnchor[];
  title?: React.ReactNode;
  items: readonly ChartKeyItem[];
}

/**
 * The hover and keyboard bubble: the shared Tooltip, held open above the focused point, in the popover's white (its
 * arrow too; tokens.css outlines the arrow) so the series colours read on it. TanStack draws the marks, so the trigger
 * is an empty marker at that point. Base UI keeps
 * a tooltip from screen readers, so the same text also goes to a polite status line. Render it inside a `relative`
 * box the same size as the chart.
 */
export function ChartTooltip({
  open,
  points,
  title,
  items,
}: ChartTooltipProps) {
  const left = points[0]?.x ?? 0;
  const top =
    points.length > 0 ? Math.min(...points.map((point) => point.y)) : 0;
  const content = items.length > 0 && (
    <div data-slot="chart-tooltip" className="grid min-w-32 gap-1">
      {title && <div className="font-medium">{title}</div>}
      {items.map((item) => (
        <ChartKeyRow key={item.key} item={item} />
      ))}
    </div>
  );
  return (
    <>
      {/* The pointer passes through the bubble: over the mark, it would end the chart's hover and close itself. */}
      <Tooltip open={open} disabled={!content} disableHoverablePopup>
        {/* 1px, not 0: Floating UI stops following an anchor without size when it moves. */}
        <TooltipTrigger
          render={
            <span
              aria-hidden
              className="pointer-events-none absolute size-px"
              style={{ left, top }}
            />
          }
        />
        <TooltipContent className="border bg-popover text-popover-foreground shadow-md *:data-side:bg-popover *:data-side:fill-popover">
          {content}
        </TooltipContent>
      </Tooltip>
      <div role="status" className="sr-only">
        {open && content}
      </div>
    </>
  );
}
