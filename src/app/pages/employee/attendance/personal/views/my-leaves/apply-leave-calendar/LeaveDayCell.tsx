import dayjs from "dayjs";

import { CalendarDayButton } from "@/components/common/calendar/CalendarDayButton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip";

import {
  conflictsOf, describeLeaveDay, isWithin, type LeaveRules, type LeaveSelection, offDayKind, offDayTone, unavailableReason,
} from "./leave-day";
import type { AttendanceAppearance } from "@/app/pages/employee/attendance/personal/views/overview/employee-attendance-calendar/attendance-day";
import type { DayButtonProps, GridDay } from "@/components/common/calendar/CalendarMonthGrid";
import { DAY_OFF_CIRCLE, DAY_OFF_TEXT, dayOffStyle } from "@/components/common/calendar/day-off-style";
import type { IsoDate } from "@/ds/lib/iso-date";
import { toneStyle } from "@/ds/lib/tone";
import { cn } from "@/lib/utils";
import { formatDate, formatDateLong } from "@/utils/dateFormats";

const SUNDAY = 0;
const MONDAY = 1;

interface LeaveDayCellProps extends GridDay {
  rules: LeaveRules;
  selection: LeaveSelection;
  /** The range a click on the pointed day would make. */
  preview: LeaveSelection | null;
  appearance: AttendanceAppearance;
  sandwichColor: string;
  isClickable: boolean;
  buttonProps: DayButtonProps;
  onPick: (date: IsoDate) => void;
  onPoint: (date: IsoDate | null) => void;
}

export function LeaveDayCell({
  date, isInMonth, isToday, rules, selection, preview, appearance, sandwichColor, isClickable, buttonProps, onPick, onPoint,
}: LeaveDayCellProps) {
  const weekday = dayjs(date).day();
  const isUnavailable = unavailableReason(date, rules) !== null;
  const isBlocked = !!rules.blockedDates?.has(date);
  const words = describeLeaveDay(date, rules, selection, appearance);

  const range = preview ?? selection;
  const isInRange = isWithin(date, range);
  const isStart = date === range.from;
  const isEnd = date === (range.to ?? range.from);
  // As in the Date Picker: the band starts and stops behind the two filled circles, and a circle with no day beside it in its week has none.
  const hasBand = isInRange && !(isStart && (isEnd || weekday === SUNDAY)) && !(isEnd && weekday === MONDAY);
  const isInvalid = conflictsOf(range, rules).length > 0;

  const isRangeEnd = isInRange && (isStart || isEnd);
  const isFilledToday = isToday && !isRangeEnd && !isBlocked;
  const { today: todayTone, team_off: teamOffTone } = appearance.colors;

  const isShown = isInMonth || isInRange;
  const offTone = isShown && !isRangeEnd && !isFilledToday ? offDayTone(date, rules, appearance, sandwichColor) : null;
  const hasTeamOffDot = isInMonth && !isInRange && offDayKind(date, rules) === "team_off";

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <CalendarDayButton
            {...buttonProps}
            aria-disabled={!isClickable || undefined}
            aria-pressed={isWithin(date, selection) || undefined}
            onClick={() => onPick(date)}
            onFocus={() => {
              buttonProps.onFocus();
              onPoint(date);
            }}
            onBlur={() => onPoint(null)}
            onMouseEnter={() => onPoint(date)}
            onMouseLeave={() => onPoint(null)}
          />
        }
        data-slot="leave-day"
        className={cn(
          isClickable ? "cursor-pointer" : "cursor-default",
          (!isClickable || isInRange) && "hover:bg-transparent dark:hover:bg-transparent",
          isUnavailable && "cursor-not-allowed",
        )}
      >
        {hasBand && (
          <span
            aria-hidden
            data-slot="leave-range"
            data-invalid={isInvalid ? "" : undefined}
            className={cn(
              "absolute top-2 h-9 border-y @md:h-10",
              isInvalid ? "border-destructive bg-destructive/10 dark:bg-destructive/20" : "border-primary bg-primary/20",
              isStart ? "left-1/2" : "left-0",
              !isStart && weekday === MONDAY && "rounded-l-full",
              isEnd && "right-1/2",
              !isEnd && (weekday === SUNDAY ? "right-0 rounded-r-full" : "right-0 @md:-right-1"),
            )}
          />
        )}
        <span className="sr-only">{`${formatDateLong(date)}, ${words}`}</span>
        <span
          aria-hidden
          data-slot="leave-day-circle"
          data-range-end={isRangeEnd ? "" : undefined}
          style={isFilledToday ? { ...toneStyle(todayTone), color: `contrast-color(${todayTone})` } : offTone ? dayOffStyle(offTone) : undefined}
          className={cn(
            "relative grid size-9 place-items-center rounded-full text-sm font-medium tabular @md:size-10",
            offTone && cn("font-semibold", DAY_OFF_TEXT),
            offTone && !isInRange && DAY_OFF_CIRCLE,
            !isShown && "text-muted-foreground",
            isBlocked && "line-through",
            isBlocked && (isInRange ? "text-destructive" : "bg-muted text-muted-foreground"),
            isUnavailable && !isBlocked && "opacity-40",
            isFilledToday && "bg-tone-strong font-semibold text-white",
            isRangeEnd && "bg-primary font-semibold text-primary-foreground",
          )}
        >
          {dayjs(date).date()}
        </span>
        <span aria-hidden className={cn("relative flex min-h-2 items-center justify-center", isUnavailable && "opacity-40")}>
          {hasTeamOffDot && <span data-slot="leave-day-mark" style={toneStyle(teamOffTone)} className="size-2 rounded-full bg-tone-strong" />}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        {hasTeamOffDot && <span aria-hidden style={toneStyle(teamOffTone)} className="size-2 shrink-0 rounded-full bg-tone-strong" />}
        {`${formatDate(date)} · ${words}`}
      </TooltipContent>
    </Tooltip>
  );
}
