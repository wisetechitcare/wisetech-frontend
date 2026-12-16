import dayjs from "dayjs";
import { CircleCheck, TreePalm, UserRoundX } from "lucide-react";
import { useMemo, useState } from "react";

import { AttendanceDayCell } from "./AttendanceDayCell";
import { AttendanceDayDialog } from "./AttendanceDayDialog";
import { AttendanceLegend } from "./AttendanceLegend";
import Button from "@/components/common/button/Button";
import { CalendarMonthGrid } from "@/components/common/calendar/CalendarMonthGrid";
import { EmptyState } from "@/ds/patterns/empty-state";
import { PeriodNavigator } from "@/ds/patterns/period-navigator";
import { SectionHeader } from "@/ds/patterns/section-header";
import { StatCard } from "@/ds/patterns/stat-card";
import { Card } from "@/ds/ui/card";
import { Spinner } from "@/ds/ui/spinner";

import { type AttendanceAppearance, hasTimeToCorrect, isBlankDay, matchesFilter } from "./attendance-day";
import { resolveCalendarAppearance } from "@/app/pages/employee/attendance/personal/views/overview/calendar/appearance";
import { legendLabel } from "@/app/pages/employee/attendance/personal/views/overview/calendar/dayTokens";
import {
  type AttendanceCalendarResponse, type CalendarDay, DayStatus, type LegendKey,
} from "@/types/attendance/attendance-calendar";
import { ButtonVariant } from "@/components/common/button/button-variants";
import type { IsoDate } from "@/ds/lib/iso-date";

const DEFAULT_APPEARANCE = resolveCalendarAppearance(null);
const MONTH_FORMAT = "YYYY-MM";
const TOTALS = [
  { key: DayStatus.PRESENT, icon: <CircleCheck /> },
  { key: DayStatus.LEAVE, icon: <TreePalm /> },
  { key: DayStatus.ABSENT, icon: <UserRoundX /> },
] as const;

export interface EmployeeAttendanceCalendarProps {
  /** `YYYY-MM` */
  month: string;
  onMonthChange: (month: string) => void;
  /** From `GET /attendance/calendar`. Keep the previous month here while the next one loads. */
  data?: AttendanceCalendarResponse;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  /** `resolveCalendarAppearance(customColors)` */
  appearance?: AttendanceAppearance;
  today?: IsoDate;
  onRaiseRequest?: (day: CalendarDay) => void;
  /** Pass it only to viewers who may. */
  onRaiseForEmployee?: (day: CalendarDay) => void;
}

/** It only presents: every status, late mark and permission is the server's. */
export default function EmployeeAttendanceCalendar({
  month, onMonthChange, data, isLoading = false, isError = false, onRetry, appearance = DEFAULT_APPEARANCE,
  today = dayjs().format("YYYY-MM-DD"), onRaiseRequest, onRaiseForEmployee,
}: EmployeeAttendanceCalendarProps) {
  const [picked, setPicked] = useState<LegendKey[]>([]);
  const [selectedDate, setSelectedDate] = useState<IsoDate | null>(null);
  const [isDayOpen, setIsDayOpen] = useState<boolean>(false);

  const byDate = useMemo(() => new Map(data?.days.map((day) => [day.date, day])), [data?.days]);
  const daysInMonth = data?.days.filter((day) => day.date.startsWith(month)) ?? [];
  const selectedDay = selectedDate ? byDate.get(selectedDate) : undefined;
  const firstDay = dayjs(`${month}-01`);
  const monthName = firstDay.format("MMMM YYYY");
  const isEmptyMonth = !!data && !isLoading && daysInMonth.every(isBlankDay);

  const openDay = (day: CalendarDay) => {
    setSelectedDate(day.date);
    setIsDayOpen(true);
  };

  const closeThen = (action?: (day: CalendarDay) => void) => action && ((day: CalendarDay) => {
    setIsDayOpen(false);
    action(day);
  });

  return (
    <section data-slot="employee-attendance-calendar" aria-label="Attendance Calendar" className="@container flex flex-col gap-4">
      <SectionHeader
        title="Attendance Calendar"
        action={
          <PeriodNavigator
            label={monthName}
            onPrevious={() => onMonthChange(firstDay.subtract(1, "month").format(MONTH_FORMAT))}
            onNext={() => onMonthChange(firstDay.add(1, "month").format(MONTH_FORMAT))}
            onToday={today.startsWith(month) ? undefined : () => onMonthChange(today.slice(0, month.length))}
            onPick={(date) => onMonthChange(date.slice(0, month.length))}
            pickValue={`${month}-01`}
            pickGranularity="month"
            labelClassName="min-w-40"
          />
        }
      />
      {isError ? (
        <EmptyState
          variant="error"
          title="Couldn't load the attendance"
          description={`${monthName} could not be loaded.`}
          action={onRetry && <Button variant={ButtonVariant.OUTLINE} onClick={onRetry}>Try again</Button>}
        />
      ) : (
        <>
          {data && (
            <div className="grid grid-cols-3 gap-3">
              {TOTALS.map(({ key, icon }) => (
                <StatCard
                  key={key}
                  label={legendLabel(key, appearance.labels)}
                  value={data.summary[key]}
                  icon={icon}
                  tone={appearance.colors[key]}
                  hoverable={false}
                />
              ))}
            </div>
          )}
          <Card variant="panel" hoverable={false} className="px-4 @md:px-6">
            <div className="relative">
              <CalendarMonthGrid
                month={month}
                today={today}
                selectedDate={selectedDate}
                label={`Attendance for ${monthName}`}
                isBusy={isLoading}
                onMonthChange={onMonthChange}
                renderDay={(gridDay, buttonProps) => {
                  const day = byDate.get(gridDay.date);
                  return (
                    <AttendanceDayCell
                      {...gridDay}
                      day={day}
                      appearance={appearance}
                      isFilteredOut={picked.length > 0 && !!day && !matchesFilter(day, picked)}
                      isCorrectable={!!onRaiseRequest && !!day && hasTimeToCorrect(day)}
                      buttonProps={buttonProps}
                      onOpen={openDay}
                    />
                  );
                }}
              />
              {isLoading && (
                <div className="pointer-events-none absolute inset-0 grid place-items-center">
                  <Spinner aria-label={`Loading ${monthName}`} className="size-8 text-primary" />
                </div>
              )}
            </div>
            {isEmptyMonth && (
              <p data-slot="attendance-empty" className="text-sm text-muted-foreground">Nothing recorded in {monthName}.</p>
            )}
            {!!data?.legend.length && (
              <AttendanceLegend
                legend={data.legend}
                appearance={appearance}
                picked={picked}
                matchingDays={daysInMonth.filter((day) => matchesFilter(day, picked)).length}
                onPickedChange={setPicked}
              />
            )}
          </Card>
        </>
      )}
      {selectedDay && (
        <AttendanceDayDialog
          day={selectedDay}
          appearance={appearance}
          isOpen={isDayOpen}
          onClose={() => setIsDayOpen(false)}
          onRaiseRequest={closeThen(onRaiseRequest)}
          onRaiseForEmployee={closeThen(onRaiseForEmployee)}
        />
      )}
    </section>
  );
}
