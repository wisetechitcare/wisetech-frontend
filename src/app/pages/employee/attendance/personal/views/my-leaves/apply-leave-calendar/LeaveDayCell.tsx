import dayjs from "dayjs";

import { CalendarDayButton } from "@/components/common/calendar/CalendarDayButton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip";

import {
  conflictsOf, describeLeaveDay, isWithin, type LeaveRules, type LeaveSelection, offDayKind, offDayTone, unavailableReason,
  type UnpaidColors, unpaidDayTone,
} from "./leave-day";
import { StructuralDayKind } from "@/app/modules/common/components/ui/tw/calendarDayTones";
import type { AttendanceAppearance } from "@/app/pages/employee/attendance/personal/views/overview/employee-attendance-calendar/attendance-day";
import type { DayButtonProps, GridDay } from "@/components/common/calendar/CalendarMonthGrid";
import { DAY_OFF_CIRCLE, DAY_OFF_TEXT, dayOffStyle } from "@/components/common/calendar/day-off-style";
import type { IsoDate } from "@/ds/lib/iso-date";
import { toneStyle } from "@/ds/lib/tone";
import { cn } from "@/lib/utils";
import { formatDate, formatDateLong } from "@/utils/dateFormats";

const SUNDAY = 0;
const MONDAY = 1;

interface LeaveDayCellProps extends GridDay, UnpaidColors {
  rules: LeaveRules;
  selection: LeaveSelection;
  /** The range a click on the pointed day would make. */
  preview: LeaveSelection | null;
  appearance: AttendanceAppearance;
  isClickable: boolean;
  buttonProps: DayButtonProps;
  onPick: (date: IsoDate) => void;
  onPoint: (date: IsoDate | null) => void;
}

export function LeaveDayCell({
  date, isInMonth, isToday, rules, selection, preview, appearance, unpaidColor, sandwichColor, isClickable, buttonProps, onPick,
  onPoint,
}: LeaveDayCellProps) {
  const weekday = dayjs(date).day();
  const isUnavailable = unavailableReason(date, rules) !== null;
  const isBlocked = !!rules.blockedDates?.has(date);
  const words = describeLeaveDay(date, rules, selection, appearance);

  const range = preview ?? selection;
  const isInRange = isWithin(date, range);
  const isStart = date === range.from;
  const isEnd = date === (range.to ?? range.from);
  // As in the Date Picker: the band starts and stops behind the two end circles, and a circle with no day beside it in its week has none.
  const hasBand = isInRange && !(isStart && (isEnd || weekday === SUNDAY)) && !(isEnd && weekday === MONDAY);
  const isInvalid = conflictsOf(range, rules).length > 0;
  const rangeLook = isInvalid ? "border-destructive bg-destructive/10 dark:bg-destructive/20" : "border-primary bg-primary/20";

  const isRangeEnd = isInRange && (isStart || isEnd);
  const teamOffTone = appearance.colors.team_off;
  const isFilledToday = isToday && !isBlocked;
  const unpaidTone = isInRange ? unpaidDayTone(date, rules, { unpaidColor, sandwichColor }) : null;

  const isShown = isInMonth || isInRange;
  const offTone = isShown && !isFilledToday && !unpaidTone ? offDayTone(date, rules, appearance) : null;
  const isCharged = isInRange && !isInvalid && !isFilledToday && !unpaidTone && !offTone;
  const hasTeamOffDot = isInMonth && !isInRange && offDayKind(date, rules) === StructuralDayKind.TEAM_OFF;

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
              rangeLook,
              isStart ? "left-1/2" : "left-0",
              !isStart && weekday === MONDAY && "rounded-l-full",
              isEnd && "right-1/2",
              !isEnd && (weekday === SUNDAY ? "right-0 rounded-r-full" : "right-0 @md:-right-1"),
            )}
          />
        )}
        <span className="sr-only">{`${formatDateLong(date)}, ${words}`}</span>
        {/* The card colour keeps the band from showing through a light end circle. */}
        <span aria-hidden className={cn("relative rounded-full", isRangeEnd && "bg-card")}>
          <span
            data-slot="leave-day-circle"
            data-range-end={isRangeEnd ? "" : undefined}
            style={unpaidTone
              ? { ...toneStyle(unpaidTone), color: isFilledToday ? undefined : `contrast-color(${unpaidTone})` }
              : offTone ? dayOffStyle(offTone) : undefined}
            className={cn(
              "grid size-9 place-items-center rounded-full text-sm font-medium tabular @md:size-10",
              offTone && cn("font-semibold", DAY_OFF_TEXT),
              offTone && !isInRange && DAY_OFF_CIRCLE,
              !isShown && "text-muted-foreground",
              isBlocked && "line-through",
              isBlocked && (isInRange ? "text-destructive" : "bg-muted text-muted-foreground"),
              isUnavailable && !isBlocked && "opacity-40",
              isCharged && "font-semibold text-primary",
              unpaidTone && "bg-tone-strong font-semibold text-white",
              isRangeEnd && (unpaidTone ? cn("ring-2", isInvalid ? "ring-destructive" : "ring-primary") : cn("border", rangeLook)),
              // Today keeps the brand colour; once it is picked, a ring shows what it is booked as.
              isFilledToday && "bg-primary font-semibold text-primary-foreground",
              isFilledToday && isInRange && cn("ring-4", isInvalid ? "ring-destructive/20" : unpaidTone ? "ring-tone-strong" : "ring-primary/20"),
            )}
          >
            {dayjs(date).date()}
          </span>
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
