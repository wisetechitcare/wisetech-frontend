import { type KeyboardEvent, type ReactNode, type Ref, useEffect, useMemo, useRef, useState } from "react";

import { dayAfterKey, monthWeeks, WEEKDAYS } from "./calendar-month";
import type { IsoDate } from "@/ds/lib/iso-date";

export interface GridDay {
  date: IsoDate;
  isInMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
}

export interface DayButtonProps {
  ref?: Ref<HTMLButtonElement>;
  tabIndex: number;
  "aria-current"?: "date";
  onFocus: () => void;
}

interface CalendarMonthGridProps {
  /** `YYYY-MM` */
  month: string;
  today: IsoDate;
  selectedDate: IsoDate | null;
  label: string;
  isBusy?: boolean;
  onMonthChange: (month: string) => void;
  /** Draws the day as a `CalendarDayButton` that takes `buttonProps`. */
  renderDay: (day: GridDay, buttonProps: DayButtonProps) => ReactNode;
}

/**
 * The base of every calendar whose days have a state (attendance, leave). Events go on `EventCalendar`.
 * The older `MonthGrid` stays only for the live attendance panel: its days sit in no rows (fails axe), its cells have a fixed
 * height, and Page Up / Down loses the focus.
 */
export function CalendarMonthGrid({
  month, today, selectedDate, label, isBusy, onMonthChange, renderDay,
}: CalendarMonthGridProps) {
  const [focusedDate, setFocusedDate] = useState<IsoDate | null>(null);
  const isMovingFocus = useRef<boolean>(false);
  const tabStopRef = useRef<HTMLButtonElement>(null);
  const weeks = useMemo(() => monthWeeks(month), [month]);
  const dates = weeks.flat();
  const tabStop = [focusedDate, today].find((date) => date && dates.includes(date)) ?? `${month}-01`;

  useEffect(() => {
    // After a key, the day to focus is on screen only once the new month has been drawn.
    if (!isMovingFocus.current || tabStop !== focusedDate) return;
    isMovingFocus.current = false;
    tabStopRef.current?.focus();
  }, [focusedDate, tabStop]);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = dayAfterKey(tabStop, event.key, event.shiftKey);
    if (!next) return;
    event.preventDefault();
    isMovingFocus.current = true;
    setFocusedDate(next);
    if (!next.startsWith(month)) onMonthChange(next.slice(0, month.length));
  };

  return (
    <div
      role="grid"
      aria-label={label}
      aria-busy={isBusy || undefined}
      onKeyDown={handleKeyDown}
      className="-mx-2 flex flex-col gap-1 @md:mx-0"
    >
      <div role="rowgroup">
        <div role="row" className="grid grid-cols-7 @md:gap-1">
          {WEEKDAYS.map((weekday) => (
            <div
              key={weekday}
              role="columnheader"
              aria-label={weekday}
              className="pb-1 text-center text-xs text-muted-foreground"
            >
              {weekday.slice(0, 3)}
            </div>
          ))}
        </div>
      </div>
      <div role="rowgroup" className="flex flex-col gap-1">
        {weeks.map((week) => (
          <div key={week[0]} role="row" className="grid grid-cols-7 @md:gap-1">
            {week.map((date) => {
              const day = { date, isInMonth: date.startsWith(month), isToday: date === today, isSelected: date === selectedDate };
              return (
                <div key={date} role="gridcell" aria-selected={day.isSelected} className="flex min-w-0">
                  {renderDay(day, {
                    ref: date === tabStop ? tabStopRef : undefined,
                    tabIndex: date === tabStop ? 0 : -1,
                    "aria-current": day.isToday ? "date" : undefined,
                    onFocus: () => setFocusedDate(date),
                  })}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
