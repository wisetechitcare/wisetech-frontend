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

import {
  isRange,
  type LeaveRules,
  type LeaveSelection,
  pickDate,
  rangeLegendOf,
  unavailableReason,
} from "./leave-day";
import { resolveCalendarAppearance } from "@/app/pages/employee/attendance/personal/views/overview/calendar/appearance";
import type { AttendanceAppearance } from "@/app/pages/employee/attendance/personal/views/overview/employee-attendance-calendar/attendance-day";
import type { IsoDate } from "@/ds/lib/iso-date";
import {
  buildFiscalYearLabel,
  DATE_FORMATS,
  formatDate,
  toWireDate,
} from "@/utils/dateFormats";
import type { LeaveTypeColorConfig } from "@/utils/leaveTypeColors";

const DEFAULT_APPEARANCE = resolveCalendarAppearance(null);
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
  /** `customColors.leaveTypes`: each picked day takes its leave type's colour from Appearance Settings. */
  leaveTypeColors?: LeaveTypeColorConfig;
  /** `resolveCalendarAppearance(customColors)` */
  appearance?: AttendanceAppearance;
}

/** It only presents: the allocation, the sandwich days and the balances are the caller's. */
export default function ApplyLeaveCalendar({
  month,
  onMonthChange,
  selection,
  onSelectionChange,
  onEditRequest,
  leaveTypeColors = null,
  appearance = DEFAULT_APPEARANCE,
  ...givenRules
}: ApplyLeaveCalendarProps) {
  const [pointedDate, setPointedDate] = useState<IsoDate | null>(null);
  const [refusedDate, setRefusedDate] = useState<IsoDate | null>(null);

  const rules: LeaveRules = onSelectionChange
    ? givenRules
    : { ...givenRules, fiscalYearStart: null };
  const { today, dateOfJoining } = rules;
  const { from } = selection;
  const firstDay = dayjs(`${month}-01`);
  const monthName = firstDay.format(DATE_FORMATS.MONTH_YEAR_LONG);
  const isPickingRange = !!onSelectionChange && !!from && !isRange(selection);
  const canExtendTo =
    isPickingRange &&
    !!pointedDate &&
    pointedDate !== from &&
    !unavailableReason(pointedDate, rules);
  const preview = canExtendTo ? pickDate(selection, pointedDate) : null;

  const isClickable = (date: IsoDate) =>
    onSelectionChange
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

  const refusal = refusedDate && unavailableReason(refusedDate, rules);

  const quickPicks = [
    { label: "Today", date: today },
    { label: "Tomorrow", date: toWireDate(dayjs(today).add(1, "day")) },
  ];

  return (
    <section
      data-slot="apply-leave-calendar"
      aria-label="Leave Dates"
      className="@container flex flex-col gap-4"
    >
      {/* Not SectionHeader's action: that hugs its content, so on a phone the navigator could not fill its row. */}
      <div className="flex flex-wrap items-center gap-3">
        <SectionHeader
          className="min-w-0 flex-1 basis-48"
          title="Leave Dates"
          description={fiscalYearHint(month)}
        />
        <PeriodNavigator
          label={monthName}
          onPrevious={() =>
            onMonthChange(firstDay.subtract(1, "month").format(MONTH_FORMAT))
          }
          onNext={() =>
            onMonthChange(firstDay.add(1, "month").format(MONTH_FORMAT))
          }
          // While picking, "Today" is the quick pick below, which comes back to this month too.
          onToday={
            onSelectionChange || today.startsWith(month)
              ? undefined
              : () => onMonthChange(today.slice(0, month.length))
          }
          onPick={(date) => onMonthChange(date.slice(0, month.length))}
          pickValue={`${month}-01`}
          pickGranularity="month"
          labelClassName="min-w-40"
        />
      </div>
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
              leaveTypeColors={leaveTypeColors}
              selection={selection}
              preview={preview}
              appearance={appearance}
              isClickable={isClickable(gridDay.date)}
              buttonProps={buttonProps}
              onPick={handlePick}
              onPoint={(date) => isPickingRange && setPointedDate(date)}
            />
          )}
        />
        {refusal && (
          <Alert variant="danger" role="status">
            <AlertDescription>{`${formatDate(refusedDate)}: ${refusal}.`}</AlertDescription>
          </Alert>
        )}
        <LeaveLegend
          rangeEntries={rangeLegendOf(rules, leaveTypeColors)}
          appearance={appearance}
        />
        {!!rules.sandwichDates?.size && (
          <Alert variant="warning" role="note">
            <TriangleAlert aria-hidden />
            <AlertDescription>
              {`Sandwich rule · ${[...rules.sandwichDates]
                .sort()
                .map((date) => formatDate(date))
                .join(", ")}: a weekend or holiday `}
              between your leave days is unpaid (deducted from salary). It is
              not taken from your leave balance.
            </AlertDescription>
          </Alert>
        )}
      </Card>
    </section>
  );
}
