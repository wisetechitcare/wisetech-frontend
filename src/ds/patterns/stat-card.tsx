import * as React from "react";
import { titleCaseChildren } from "@/ds/lib/text";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Badge } from "@/ds/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardLink,
  CardTitle,
} from "@/ds/ui/card";
import { cn } from "@/ds/lib/utils";
import type { Tone } from "@/ds/lib/tone";
import { IconBox } from "./icon-box";

/**
 * Card accent: drives the corner glow, icon tile and sparkline. Trend colour stays semantic
 * (good/bad), never the tone.
 *
 * This is the kit-wide `Tone`, not a list local to this file. The five status names (brand,
 * success, warning, info, danger) are the same ones a local record would spell out, plus the
 * hue tones and an admin-configured hex — and `toneStyle()` is what ten other components
 * already use, so a stat card cannot drift from a chip beside it.
 */
export type StatTone = Tone;

/** Smooth path through the points (Catmull-Rom → cubic Bézier) in a 100×32 box. */
function sparkPath(values: number[]) {
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const pts = values.map(
    (v, i) =>
      [(i / (values.length - 1)) * 100, 30 - ((v - min) / span) * 26] as const,
  );
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [
      pts[i - 1] ?? pts[i],
      pts[i],
      pts[i + 1],
      pts[i + 2] ?? pts[i + 1],
    ];
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
  }
  return d;
}

function Sparkline({ values }: { values: number[] }) {
  const id = React.useId();
  if (values.length < 2) return null;
  const line = sparkPath(values);
  return (
    <svg
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      className="h-10 w-24 shrink-0 overflow-visible text-tone-strong"
      aria-hidden
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.22" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L100,32 L0,32 Z`} fill={`url(#${id})`} />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/**
 * Three sizes, two layouts.
 *
 * `compact` (default) and `comfortable` are the same vertical tile at two densities: compact is a KPI
 * strip — 16px padding, a 2xl value and a plain hint on the line directly under it (never a separate
 * footer row), so four cards fit a phone two-up and a desktop row without dead space; comfortable is
 * the roomy original (24px padding, 3xl value, hint on its own footer row) for a hero number.
 *
 * `sm` is the other layout: one horizontal row (label and value left, icon right) for a dense grid of
 * small figures — the live kit's StatTile.
 *
 * `compact` and `sm` are both 16px-padding cards, so `data-size` on the Card cannot tell them apart;
 * `data-stat-size` on the same element names the stat size itself.
 */
export type StatCardSize = "compact" | "comfortable" | "sm";

/**
 * KPI tile on shadcn's Card: label, big tabular number, tinted icon, optional trend, hint and sparkline.
 * Status is never colour-only: the trend carries an arrow and text. `children` render between the
 * header and the footer (e.g. a thumbnail and actions).
 *
 * The glow, accent bar, hover lift and icon motion are NOT drawn here — they live in `Card`
 * (`variant="tile"`), so every tile in the kit matches this one. All of it is `motion-safe` and
 * transform-only.
 */
export function StatCard({
  label,
  value,
  icon,
  trend,
  hint,
  sparkline,
  tone = "brand",
  size = "compact",
  href,
  interactive,
  hoverable = true,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  label: React.ReactNode;
  value: React.ReactNode;
  icon?: React.ReactNode;
  /** e.g. { direction: "up", value: "12%", good: true } */
  trend?: { direction: "up" | "down"; value: string; good?: boolean };
  hint?: React.ReactNode;
  /** Recent values, oldest first; drawn as a small area chart. */
  sparkline?: number[];
  /** A status, a category hue, or an admin-configured hex colour. */
  tone?: StatTone | (string & {});
  size?: StatCardSize;
  /** The list behind the number (a KPI that filters the table below it). Makes the whole card a link. */
  href?: string;
  /**
   * Clickable states without an `href` — SPA filter tiles that navigate via `onClick`.
   * Defaults on when `href` is set.
   */
  interactive?: boolean;
  /** `false` keeps the tile's resting look but drops the hover lift, glow growth, accent bar and icon wiggle. */
  hoverable?: boolean;
}) {
  const TrendIcon = trend?.direction === "down" ? TrendingDown : TrendingUp;
  const compact = size === "compact";
  const hasSparkline = !!sparkline && sparkline.length > 1;
  // Compact puts a plain hint directly under the value; a footer row is only worth its height when it
  // carries a trend badge or a sparkline.
  const inlineHint = compact && hint && !trend && !hasSparkline;
  const hasFooter = trend || hasSparkline || (hint && !inlineHint);
  const labelText = href ? (
    <CardLink href={href}>{titleCaseChildren(label)}</CardLink>
  ) : (
    titleCaseChildren(label)
  );
  const isInteractive = interactive ?? !!href;

  // The horizontal tile is the benchmark at a smaller size, not a different design: same glow, accent
  // bar, lift, icon tile with pop and wiggle, same label style and number rise. Only what makes it
  // compact changes — one row, tighter padding, a smaller number.
  if (size === "sm") {
    return (
      <Card
        {...props}
        size="sm"
        tone={tone}
        interactive={isInteractive}
        hoverable={hoverable}
        data-stat-size={size}
        className={cn(
          "flex-row items-center gap-3 px-(--card-spacing)",
          className,
        )}
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="heading-case text-sm font-bold text-balance text-foreground">
            {labelText}
          </p>
          <p className="tabular text-2xl leading-tight font-bold motion-safe:animate-stat-rise">
            {value}
          </p>
        </div>
        {trend && (
          <Badge variant={trend.good ? "success" : "danger"}>
            <TrendIcon data-icon="inline-start" aria-hidden />
            {trend.value}
          </Badge>
        )}
        {icon && <IconBox icon={icon} tone={tone} size="lg" />}
      </Card>
    );
  }

  return (
    <Card
      {...props}
      variant="tile"
      tone={tone}
      interactive={isInteractive}
      hoverable={hoverable}
      size={compact ? "sm" : "default"}
      data-stat-size={size}
      className={cn("@container/stat", compact ? "gap-2" : "gap-4", className)}
    >
      {/* `!` because Card's own `has-data-[slot=card-action]:grid-cols-[1fr_auto]` outranks a plain class. */}
      <CardHeader
        className={cn(compact && "gap-1 @max-[210px]/stat:grid-cols-1!")}
      >
        <CardDescription
          className={cn("heading-case", compact && "truncate text-xs")}
        >
          {labelText}
        </CardDescription>
        {/* min-w-0: lets a long text value truncate instead of widening the card. */}
        <CardTitle
          className={cn(
            "tabular min-w-0 font-semibold motion-safe:animate-stat-rise",
            compact ? "flex flex-col gap-0.5 text-xl sm:text-2xl" : "text-3xl",
          )}
        >
          {/* Clipped with an ellipsis like `truncate`, but `overflow: clip` rather than `hidden`: only
              clip honours `overflow-clip-margin`, which lets a blurred (hidden) amount's soft edge fade
              out 12px past the box instead of being cut into a hard rectangle at the text's edge. */}
          <span className="min-w-0 overflow-clip text-ellipsis whitespace-nowrap [overflow-clip-margin:12px]">
            {value}
          </span>
          {inlineHint && (
            <span className="min-w-0 text-xs font-normal text-muted-foreground">
              {hint}
            </span>
          )}
        </CardTitle>
        {icon && (
          // A narrow compact card (two-up on a phone) gives the icon's width to the value: the icon is
          // decoration, and a figure cut off with an ellipsis is a wrong figure.
          <CardAction className={cn(compact && "@max-[210px]/stat:hidden")}>
            {/* Card's tile variant animates the icon (pop, hover scale, wiggle). */}
            <IconBox
              icon={icon}
              tone={tone}
              size={compact ? "default" : "lg"}
            />
          </CardAction>
        )}
      </CardHeader>
      {children && <CardContent>{children}</CardContent>}
      {hasFooter && (
        <CardFooter className="items-end justify-between gap-3 text-xs">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {trend && (
              <Badge variant={trend.good ? "success" : "danger"}>
                <TrendIcon data-icon="inline-start" aria-hidden />
                {trend.value}
              </Badge>
            )}
            {hint && !inlineHint && (
              <span className="text-muted-foreground">{hint}</span>
            )}
          </div>
          {sparkline && <Sparkline values={sparkline} />}
        </CardFooter>
      )}
    </Card>
  );
}
