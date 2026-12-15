import dayjs from "dayjs";
import { motion } from "motion/react";
import type { CSSProperties } from "react";

import { AttendanceDaySummary } from "./AttendanceDaySummary";
import type { DayButtonProps, GridDay } from "./AttendanceMonthGrid";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/ds/ui/hover-card";

import { type AttendanceAppearance, type DayPaint, dayMarks, describeDay, isBlankDay, paintOf, paintStyle } from "./attendance-day";
import type { FillMode } from "@app/pages/employee/attendance/personal/views/overview/calendar/dayTokens";
import type { CalendarDay } from "@app/pages/employee/attendance/personal/views/overview/calendar/types";
import { useHourCycle } from "@/ds/hooks/use-hour-cycle";
import { useReducedMotion } from "@/ds/lib/motion";
import { toneStyle } from "@/ds/lib/tone";
import { cn } from "@/lib/utils";

const PREVIEW_DELAY_MS = 300;
const BLINK = { opacity: [1, 0.1, 1] };
const BLINK_SECONDS = 1.4;

const FILL_CLASS: Record<FillMode, string | undefined> = {
  solid: "bg-tone-strong text-event-contrast",
  split: "bg-tone-strong text-event-contrast",
  tint: "border border-tone-strong/60 bg-tone-strong/10 text-tone-strong dark:border-(--tone-ink)/50 dark:bg-tone-strong/40 dark:text-(--tone-ink)",
  none: undefined,
};

const circleStyle = (paint: DayPaint) => ({
  ...paintStyle(paint),
  ...(paint.fill === "tint"
    ? { "--tone-ink": `oklch(from ${paint.tone} 0.8 0.11 h)` }
    : {
      // text-event-contrast alone picks black on a red like #E11D48, which is below 4.5:1. It stays for older browsers.
      ...(paint.fill !== "none" && { color: `contrast-color(${paint.tone})` }),
      "--fc-event-color": paint.tone,
      "--fc-event-contrast-color": "white",
    }),
}) as CSSProperties;

interface TodayRingProps {
  color: string;
  className?: string;
}

function TodayRing({ color, className }: TodayRingProps) {
  const isStill = useReducedMotion();
  return (
    <motion.span
      data-slot="attendance-today-ring"
      animate={isStill ? undefined : BLINK}
      transition={{ duration: BLINK_SECONDS, repeat: Infinity, ease: "easeInOut" }}
      style={toneStyle(color)}
      className={cn("absolute -inset-2 rounded-full border-4 border-tone-strong @md:-inset-2.5 @md:border-6", className)}
    />
  );
}

interface AttendanceDayCellProps extends GridDay {
  /** Missing for a day the server did not send. */
  day?: CalendarDay;
  appearance: AttendanceAppearance;
  isFilteredOut: boolean;
  isCorrectable: boolean;
  buttonProps: DayButtonProps;
  onOpen: (day: CalendarDay) => void;
}

export function AttendanceDayCell({
  date, isInMonth, isToday, isSelected, day, appearance, isFilteredOut, isCorrectable, buttonProps, onOpen,
}: AttendanceDayCellProps) {
  const hourCycle = useHourCycle();
  const recorded = day && isInMonth && !isFilteredOut && !isBlankDay(day) ? day : undefined;
  const isWorking = !!recorded?.modifiers.includes("in_progress");
  const paint = recorded && paintOf(recorded, appearance);

  return (
    <HoverCard>
      {/* The button stays mounted while a month loads, so a focused day keeps the focus. */}
      <HoverCardTrigger
        delay={PREVIEW_DELAY_MS}
        closeDelay={0}
        render={<button type="button" aria-disabled={!day || undefined} onClick={() => day && onOpen(day)} {...buttonProps} />}
        data-slot="attendance-day"
        className={cn(
          "flex w-full min-w-0 flex-col items-center gap-1.5 rounded-2xl pt-2 pb-1.5 outline-none",
          "transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
          day ? "cursor-pointer hover:bg-muted" : "cursor-default",
          isSelected && "bg-primary/10 hover:bg-primary/10",
        )}
      >
        <span className="sr-only">{day ? describeDay(day, appearance, hourCycle) : dayjs(date).format("D MMMM")}</span>
        <span
          aria-hidden
          style={isToday ? toneStyle(appearance.colors.today) : undefined}
          className={cn(
            "relative rounded-full",
            isToday && "outline-2 outline-offset-2 outline-tone-strong dark:outline-(--tone-ink)",
          )}
        >
          {isWorking && <TodayRing color={appearance.colors.in_progress} />}
          {isToday && !isWorking && <TodayRing color={appearance.colors.today} className="dark:border-(--tone-ink)" />}
          <span
            style={paint && circleStyle(paint)}
            className={cn(
              "grid size-9 place-items-center rounded-full text-sm tabular @md:size-10",
              paint ? "font-semibold" : "font-medium",
              paint && FILL_CLASS[paint.fill],
              (!isInMonth || isFilteredOut) && "text-muted-foreground",
            )}
          >
            {dayjs(date).date()}
          </span>
        </span>
        <span aria-hidden className="flex min-h-2 items-center justify-center gap-1">
          {recorded && dayMarks(recorded, appearance).map(({ key, color, size }) => (
            <span key={key} style={{ ...toneStyle(color), width: size, height: size }} className="shrink-0 rounded-full bg-tone-strong" />
          ))}
        </span>
      </HoverCardTrigger>
      {day && (
        <HoverCardContent side="top" className="flex flex-col gap-3">
          <p data-slot="attendance-preview-date" className="font-medium">{dayjs(date).format("ddd, D MMM YYYY")}</p>
          <AttendanceDaySummary day={day} appearance={appearance} />
          {isCorrectable && (
            <p data-slot="attendance-preview-hint" className="text-xs text-muted-foreground">Open the day to raise a request.</p>
          )}
        </HoverCardContent>
      )}
    </HoverCard>
  );
}
