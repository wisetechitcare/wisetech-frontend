import dayjs from "dayjs";

import { CalendarDayButton } from "@/components/common/calendar/CalendarDayButton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip";

import {
  carriedTone, CHARGED_TONE, conflictsOf, describeLeaveDay, INVALID_TONE, isWithin, type LeaveRules, type LeaveSelection, offDayKind, offDayTone,
  RANGE_TEXT, rangeDayTone, rangeToneStyle, unavailableReason, Weekday,
} from "./leave-day";
import { StructuralDayKind } from "@/app/modules/common/components/ui/tw/calendarDayTones";
import type { AttendanceAppearance } from "@/app/pages/employee/attendance/personal/views/overview/employee-attendance-calendar/attendance-day";
import type { DayButtonProps, GridDay } from "@/components/common/calendar/CalendarMonthGrid";
import { DAY_OFF_CIRCLE, DAY_OFF_TEXT, dayOffStyle } from "@/components/common/calendar/day-off-style";
import type { IsoDate } from "@/ds/lib/iso-date";
import { toneStyle } from "@/ds/lib/tone";
import { cn } from "@/lib/utils";
import { formatDate, formatDateLong } from "@/utils/dateFormats";
import type { LeaveTypeColorConfig } from "@/utils/leaveTypeColors";

interface LeaveDayCellProps extends GridDay {
  rules: LeaveRules;
  leaveTypeColors: LeaveTypeColorConfig;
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
  date, isInMonth, isToday, rules, leaveTypeColors, selection, preview, appearance, isClickable, buttonProps, onPick, onPoint,
}: LeaveDayCellProps) {
  const weekday = dayjs(date).day();
  const isUnavailable = unavailableReason(date, rules) !== null;
  const isBlocked = !!rules.blockedDates?.has(date);
  const words = describeLeaveDay(date, rules, selection, appearance);

  const range = preview ?? selection;
  const isInRange = isWithin(date, range);
  const isStart = date === range.from;
  const isEnd = date === (range.to ?? range.from);
  // The range is one unbroken ribbon: each day in its legend entry's colour, rounded only at the range's and the week's ends.
  const opensRow = isStart || weekday === Weekday.MONDAY;
  const closesRow = isEnd || weekday === Weekday.SUNDAY;
  const isInvalid = conflictsOf(range, rules).length > 0;
  const isShown = isInMonth || isInRange;
  const isFilledToday = isToday && !isBlocked;
  const isSandwich = isInRange && !!rules.sandwichDates?.has(date);
  const offTone = isShown && !isFilledToday && !isSandwich ? offDayTone(date, rules, appearance) : null;
  // While hovering, the days are not booked yet: they carry on in the picked day's colour until the end is clicked.
  const unbookedTone = (preview && selection.from && rangeDayTone(selection.from, rules, leaveTypeColors)) || CHARGED_TONE;
  const tone = !isInRange
    ? null
    : isInvalid
      ? INVALID_TONE
      : rangeDayTone(date, rules, leaveTypeColors, unbookedTone) ??
        carriedTone(date, range, rules, leaveTypeColors, unbookedTone) ??
        offTone;

  const isRangeEnd = isInRange && (isStart || isEnd);
  const teamOffTone = appearance.colors.team_off;
  // The start and the end are filled with their colour; a day still without a leave type keeps a ring, or it would look like Today.
  const isFilledEnd = isRangeEnd && !isFilledToday && tone !== CHARGED_TONE;
  const isSandwichDisc = isSandwich && !isInvalid && !isFilledToday;
  const isSolid = isFilledEnd || isSandwichDisc;
  const isOpaque = isSolid || isFilledToday;
  const isBooked = isInRange && !offTone && !isFilledToday && !isBlocked && !isSolid;
  // A day off keeps its own colours, unless it ends the range: then it takes the range's.
  const circleStyle = offTone && !isRangeEnd
    ? dayOffStyle(offTone)
    : tone ? { ...rangeToneStyle(tone), ...(isSolid && { color: `contrast-color(${tone})` }) } : undefined;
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
        {isInRange && tone && (
          <span
            aria-hidden
            data-slot="leave-range"
            data-invalid={isInvalid ? "" : undefined}
            style={rangeToneStyle(tone)}
            className={cn(
              "absolute top-2 h-9 bg-tone-strong/20 @md:h-10",
              // A week's end is the band's own rounded end, lined up with the circle: a filled circle covers it instead.
              opensRow ? cn("left-1/2", !isOpaque && "-ml-4.5 rounded-l-full @md:-ml-5") : "left-0",
              closesRow ? cn("right-1/2", !isOpaque && "-mr-4.5 rounded-r-full @md:-mr-5") : "right-0 @md:-right-1",
            )}
          />
        )}
        <span className="sr-only">{`${formatDateLong(date)}, ${words}`}</span>
        <span aria-hidden className="relative rounded-full">
          <span
            data-slot="leave-day-circle"
            data-range-end={isRangeEnd ? "" : undefined}
            style={circleStyle}
            className={cn(
              "grid size-9 place-items-center rounded-full text-sm font-medium tabular @md:size-10",
              offTone && !isRangeEnd && cn("font-semibold", DAY_OFF_TEXT),
              offTone && !isInRange && DAY_OFF_CIRCLE,
              !isShown && "text-muted-foreground",
              isBlocked && "line-through",
              isBlocked && (isInRange ? "text-destructive" : "bg-muted text-muted-foreground"),
              isUnavailable && !isBlocked && "opacity-40",
              isBooked && cn("font-semibold", RANGE_TEXT),
              isSolid && "bg-tone-strong font-semibold",
              isRangeEnd && !isSolid && "border-2 border-tone-strong",
              // Today keeps the brand colour; once it is picked, a ring shows what it is booked as.
              isFilledToday && "bg-primary font-semibold text-primary-foreground",
              isFilledToday && isInRange && "ring-4 ring-tone-strong/40",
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
