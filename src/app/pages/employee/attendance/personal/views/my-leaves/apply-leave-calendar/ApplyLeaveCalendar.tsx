import dayjs from "dayjs";
import { TriangleAlert } from "lucide-react";
import { useState } from "react";

import { LeaveDayCell } from "./LeaveDayCell";
import { LeaveLegend } from "./LeaveLegend";
import { CalendarMonthGrid } from "@/components/common/calendar/CalendarMonthGrid";
import { PeriodNavigator } from "@/ds/patterns/period-navigator";
import { SectionHeader } from "@/ds/patterns/section-header";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import { Card } from "@/ds/ui/card";
import { Toggle } from "@/ds/ui/toggle";

import { conflictsOf, daysLabel, isRange, type LeaveRules, type LeaveSelection, pickDate, unavailableReason } from "./leave-day";
import { resolveCalendarAppearance } from "@/app/pages/employee/attendance/personal/views/overview/calendar/appearance";
import type { AttendanceAppearance } from "@/app/pages/employee/attendance/personal/views/overview/employee-attendance-calendar/attendance-day";
import { LeaveTypes } from "@/constants/attendance";
import type { IsoDate } from "@/ds/lib/iso-date";
import { cn } from "@/lib/utils";
import { buildFiscalYearLabel, DATE_FORMATS, formatDate, toWireDate } from "@/utils/dateFormats";
import { resolveLeaveTypeColor, SANDWICH_DAY } from "@/utils/leaveTypeColors";

const DEFAULT_APPEARANCE = resolveCalendarAppearance(null);
const DEFAULT_UNPAID_COLOR = resolveLeaveTypeColor(LeaveTypes.UNPAID_LEAVE, null);
const DEFAULT_SANDWICH_COLOR = resolveLeaveTypeColor(SANDWICH_DAY, null);
const MONTH_FORMAT = "YYYY-MM";

/** January to March belong to the year that began last April. */
function fiscalYearHint(month: string) {
  const start = dayjs(`${month}-01`).subtract(3, "month");
  const end = start.add(1, "year");
  return `${buildFiscalYearLabel(start, end, end)} · Apr–Mar`;
}

export interface ApplyLeaveCalendarProps extends LeaveRules {
  /** `YYYY-MM` */
  month: string;
  onMonthChange: (month: string) => void;
  selection: LeaveSelection;
  /** Leave it out to review a saved request. */
  onSelectionChange?: (selection: LeaveSelection) => void;
  /** While reviewing, runs when a day from today on is clicked. Pass it only when the request can be edited. */
  onEditRequest?: () => void;
  /** What the selection costs, from the allocation. */
  chargeableDays?: number;
  /** `resolveLeaveTypeColor(LeaveTypes.UNPAID_LEAVE, customColors.leaveTypes)` */
  unpaidColor?: string;
  /** `resolveLeaveTypeColor(SANDWICH_DAY, customColors.leaveTypes)` */
  sandwichColor?: string;
  /** `resolveCalendarAppearance(customColors)` */
  appearance?: AttendanceAppearance;
}

/** It only presents: the allocation, the sandwich days and the balances are the caller's. */
export default function ApplyLeaveCalendar({
  month, onMonthChange, selection, onSelectionChange, onEditRequest, chargeableDays,
  unpaidColor = DEFAULT_UNPAID_COLOR, sandwichColor = DEFAULT_SANDWICH_COLOR, appearance = DEFAULT_APPEARANCE, ...givenRules
}: ApplyLeaveCalendarProps) {
  const [pointedDate, setPointedDate] = useState<IsoDate | null>(null);
  const [refusedDate, setRefusedDate] = useState<IsoDate | null>(null);

  const rules: LeaveRules = onSelectionChange ? givenRules : { ...givenRules, fiscalYearStart: null };
  const { today, dateOfJoining, leaveByDate } = rules;
  const { from, to } = selection;
  const firstDay = dayjs(`${month}-01`);
  const monthName = firstDay.format(DATE_FORMATS.MONTH_YEAR_LONG);
  const isPickingRange = !!onSelectionChange && !!from && !isRange(selection);
  const canExtendTo = isPickingRange && !!pointedDate && pointedDate !== from && !unavailableReason(pointedDate, rules);
  const preview = canExtendTo ? pickDate(selection, pointedDate) : null;

  const isClickable = (date: IsoDate) => onSelectionChange
    ? !unavailableReason(date, rules)
    : !!onEditRequest && date >= today && date >= (dateOfJoining ?? date);

  const handlePick = (date: IsoDate) => {
    if (!onSelectionChange) {
      if (isClickable(date)) onEditRequest?.();
      return;
    }
    setPointedDate(null);
    setRefusedDate(isClickable(date) ? null : date);
    if (isClickable(date)) onSelectionChange(pickDate(selection, date));
  };

  const handleQuickPick = (date: IsoDate) => {
    setPointedDate(null);
    setRefusedDate(null);
    onSelectionChange?.({ from: date, to: date });
    if (!date.startsWith(month)) onMonthChange(date.slice(0, month.length));
  };

  const quickPicks = [
    { label: "Today", date: today },
    { label: "Tomorrow", date: toWireDate(dayjs(today).add(1, "day")) },
  ];

  const describeSelection = () => {
    if (!from) return onSelectionChange ? "Pick a start date, then an end date." : "No dates selected.";
    const start = formatDate(from);
    if (isRange(selection)) return `${start} – ${formatDate(to)}`;
    return onSelectionChange ? `${start}. Pick another day for a range, or the same day to clear it.` : start;
  };

  const hasUnpaid = [...(leaveByDate?.values() ?? [])].some(({ isPaid }) => !isPaid);
  const conflicts = conflictsOf(selection, rules).map((date) => formatDate(date));
  const refusal = refusedDate && unavailableReason(refusedDate, rules);
  const problem = refusal
    ? `${formatDate(refusedDate)}: ${refusal}.`
    : conflicts.length > 0 && `This range overlaps a leave you already have (${conflicts.join(", ")}).`;

  return (
    <section data-slot="apply-leave-calendar" aria-label="Leave Dates" className="@container flex flex-col gap-4">
      <SectionHeader
        title="Leave Dates"
        description={fiscalYearHint(month)}
        action={
          <PeriodNavigator
            label={monthName}
            onPrevious={() => onMonthChange(firstDay.subtract(1, "month").format(MONTH_FORMAT))}
            onNext={() => onMonthChange(firstDay.add(1, "month").format(MONTH_FORMAT))}
            // While picking, "Today" is the quick pick below, which comes back to this month too.
            onToday={onSelectionChange || today.startsWith(month) ? undefined : () => onMonthChange(today.slice(0, month.length))}
            onPick={(date) => onMonthChange(date.slice(0, month.length))}
            pickValue={`${month}-01`}
            pickGranularity="month"
            labelClassName="min-w-40"
          />
        }
      />
      <Card variant="panel" hoverable={false} className="px-4 @md:px-6">
        {onSelectionChange && (
          <div role="group" aria-label="Quick pick" className="flex gap-2">
            {quickPicks.map(({ label, date }) => (
              <Toggle
                key={label}
                variant="outline"
                size="sm"
                pressed={from === date && !isRange(selection)}
                disabled={unavailableReason(date, rules) !== null}
                onPressedChange={() => handleQuickPick(date)}
              >
                {label}
              </Toggle>
            ))}
          </div>
        )}
        <CalendarMonthGrid
          month={month}
          today={today}
          selectedDate={from}
          label={`Leave dates for ${monthName}`}
          onMonthChange={onMonthChange}
          renderDay={(gridDay, buttonProps) => (
            <LeaveDayCell
              {...gridDay}
              rules={rules}
              selection={selection}
              preview={preview}
              appearance={appearance}
              unpaidColor={unpaidColor}
              sandwichColor={sandwichColor}
              isClickable={isClickable(gridDay.date)}
              buttonProps={buttonProps}
              onPick={handlePick}
              onPoint={(date) => isPickingRange && setPointedDate(date)}
            />
          )}
        />
        <div role="status" className="flex min-h-10 flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm @md:min-h-5">
          <span data-slot="leave-feedback" className={cn(problem ? "text-destructive" : "text-muted-foreground")}>
            {problem || describeSelection()}
          </span>
          {from && chargeableDays !== undefined && (
            <span data-slot="leave-chargeable-days" className="font-medium tabular">Chargeable: {daysLabel(chargeableDays)}</span>
          )}
        </div>
        <LeaveLegend
          hasUnpaid={hasUnpaid}
          hasSandwich={!!rules.sandwichDates?.size}
          appearance={appearance}
          unpaidColor={unpaidColor}
          sandwichColor={sandwichColor}
        />
        {!!rules.sandwichDates?.size && (
          <Alert variant="warning" role="note">
            <TriangleAlert aria-hidden />
            <AlertDescription>
              {daysLabel(rules.sandwichDates.size)} of weekend/holiday between your dates — excluded from salary (sandwich rule). Not added to
              your leave balance.
            </AlertDescription>
          </Alert>
        )}
      </Card>
    </section>
  );
}
