import dayjs from "dayjs";
import { motion } from "motion/react";
import type { CSSProperties } from "react";

import { AttendanceDaySummary } from "./AttendanceDaySummary";
import { CalendarDayButton } from "@/components/common/calendar/CalendarDayButton";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/ds/ui/hover-card";

import {
  type AttendanceAppearance,
  type DayPaint,
  dayMarks,
  describeDay,
  isBlankDay,
  paintOf,
  paintStyle,
} from "./attendance-day";
import { FillMode, RingMode } from "@/app/pages/employee/attendance/personal/views/overview/calendar/dayTokens";
import {
  type CalendarDay,
  DayModifier,
} from "@/types/attendance/attendance-calendar";
import type {
  DayButtonProps,
  GridDay,
} from "@/components/common/calendar/CalendarMonthGrid";
import {
  DAY_OFF_CIRCLE,
  DAY_OFF_TEXT,
  dayOffStyle,
} from "@/components/common/calendar/day-off-style";
import { useHourCycle } from "@/ds/hooks/use-hour-cycle";
import { useReducedMotion } from "@/ds/lib/motion";
import { toneStyle } from "@/ds/lib/tone";
import { cn } from "@/lib/utils";
import { formatDateLong } from "@/utils/dateFormats";

const PREVIEW_DELAY_MS = 300;
const PULSE = { transform: ["scale(1)", "scale(1.4)"], opacity: [1, 0] };
const PULSE_SECONDS = 1.6;

const FILL_CLASS: Record<FillMode, string | undefined> = {
  solid: "bg-tone-strong text-event-contrast",
  split: "bg-tone-strong text-event-contrast",
  tint: cn(DAY_OFF_CIRCLE, DAY_OFF_TEXT),
  none: undefined,
};

const RING_CLASS: Record<RingMode, string | undefined> = {
  solid: "border-2 border-tone-strong",
  dashed: "border-2 border-dashed border-tone-strong",
  none: undefined,
};

const circleStyle = (paint: DayPaint) =>
  ({
    ...paintStyle(paint),
    ...(paint.fill === FillMode.TINT
      ? dayOffStyle(paint.tone)
      : {
          // text-event-contrast alone picks black on a red like #E11D48, which is below 4.5:1. It stays for older browsers.
          ...(paint.fill !== FillMode.NONE && {
            color: `contrast-color(${paint.tone})`,
          }),
          "--fc-event-color": paint.tone,
          "--fc-event-contrast-color": "white",
        }),
  }) as CSSProperties;

interface TodayPulseProps {
  color: string;
  className?: string;
}

/** Starts as a ring around the day, then spreads and fades. Under reduced motion the ring stands still. */
function TodayPulse({ color, className }: TodayPulseProps) {
  const isStill = useReducedMotion();
  return (
    <motion.span
      data-slot="attendance-today-pulse"
      animate={isStill ? undefined : PULSE}
      transition={{
        duration: PULSE_SECONDS,
        repeat: Infinity,
        ease: "easeOut",
      }}
      style={toneStyle(color)}
      className={cn(
        "absolute -inset-1 rounded-full border-2 border-tone-strong",
        className,
      )}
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
  date,
  isInMonth,
  isToday,
  isSelected,
  day,
  appearance,
  isFilteredOut,
  isCorrectable,
  buttonProps,
  onOpen,
}: AttendanceDayCellProps) {
  const hourCycle = useHourCycle();
  const recorded =
    day && isInMonth && !isFilteredOut && !isBlankDay(day) ? day : undefined;
  const isWorking = !!recorded?.modifiers.includes(DayModifier.IN_PROGRESS);
  const paint = recorded && paintOf(recorded, appearance);
  const marks = recorded ? dayMarks(recorded, appearance) : [];

  return (
    <HoverCard>
      {/* The button stays mounted while a month loads, so a focused day keeps the focus. */}
      <HoverCardTrigger
        delay={PREVIEW_DELAY_MS}
        closeDelay={0}
        render={
          <CalendarDayButton
            aria-disabled={!day || undefined}
            onClick={() => day && onOpen(day)}
            {...buttonProps}
          />
        }
        data-slot="attendance-day"
        className={cn(
          day
            ? "cursor-pointer"
            : "cursor-default hover:bg-transparent dark:hover:bg-transparent",
          isSelected &&
            "bg-primary/10 hover:bg-primary/10 dark:hover:bg-primary/10",
        )}
      >
        <span className="sr-only">
          {day
            ? describeDay(day, appearance, hourCycle)
            : dayjs(date).format("D MMMM")}
        </span>
        <span aria-hidden className="relative rounded-full">
          {isWorking && <TodayPulse color={appearance.colors.in_progress} />}
          {isToday && !isWorking && (
            <TodayPulse
              color={appearance.colors.today}
              className="dark:border-(--tone-ink)"
            />
          )}
          <span
            style={paint && circleStyle(paint)}
            className={cn(
              "relative grid size-9 place-items-center rounded-full text-sm tabular @md:size-10",
              paint ? "font-semibold" : "font-medium",
              paint && FILL_CLASS[paint.fill],
              paint?.ring && RING_CLASS[paint.ring],
              (!isInMonth || isFilteredOut) && "text-muted-foreground",
            )}
          >
            <span className={cn("leading-none", marks.length > 0 && "-translate-y-0.5")}>
              {dayjs(date).date()}
            </span>
            {marks.length > 0 && (
              <span className="pointer-events-none absolute bottom-1 left-1/2 flex -translate-x-1/2 items-end gap-0.5">
                {marks.map(({ key, color, size }) => (
                  <span
                    key={key}
                    style={{ ...toneStyle(color), width: size, height: size }}
                    className="shrink-0 rounded-full bg-tone-strong"
                  />
                ))}
              </span>
            )}
          </span>
        </span>
        {/* Keeps the row height the marks used to take below the circle. */}
        <span aria-hidden className="min-h-2" />
      </HoverCardTrigger>
      {day && (
        <HoverCardContent side="top" className="flex flex-col gap-3">
          <p data-slot="attendance-preview-date" className="font-medium">
            {formatDateLong(date)}
          </p>
          <AttendanceDaySummary day={day} appearance={appearance} />
          {isCorrectable && (
            <p
              data-slot="attendance-preview-hint"
              className="text-xs text-muted-foreground"
            >
              Open the day to raise a request.
            </p>
          )}
        </HoverCardContent>
      )}
    </HoverCard>
  );
}
