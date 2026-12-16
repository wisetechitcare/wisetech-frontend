import { AttendanceBadge } from "./AttendanceBadge";
import { DescriptionList, type DescriptionRow } from "@/ds/patterns/description-list";

import { type AttendanceAppearance, formatClock, hasTimesToShow, lateText, leaveText } from "./attendance-day";
import { type CalendarDay, DayRequestStatus } from "@/types/attendance/attendance-calendar";
import { useHourCycle } from "@/ds/hooks/use-hour-cycle";
import { formatVerdictMinutes } from "@/utils/attendanceVerdicts";

const REQUEST_KIND_LABEL: Record<NonNullable<CalendarDay["request"]>["kind"], string> = {
  both: "Check-in & check-out",
  check_in: "Check-in",
  check_out: "Check-out",
};

export interface AttendanceDaySummaryProps {
  day: CalendarDay;
  appearance: AttendanceAppearance;
}

export function AttendanceDaySummary({ day, appearance }: AttendanceDaySummaryProps) {
  const hourCycle = useHourCycle();
  const { actual, expected, holiday, lateMark, leave, modifiers, request, workMode } = day;
  const pending = request?.status === DayRequestStatus.PENDING ? request : undefined;

  const timeRow = (label: string, at: string | null, requestedAt?: string | null, expectedAt?: string | null): DescriptionRow => ({
    label,
    strong: true,
    value: (
      <>
        {at ? formatClock(at, hourCycle) : "—"}
        {(requestedAt || expectedAt) && (
          <span className="block text-xs font-normal text-muted-foreground">
            {requestedAt && `requested ${formatClock(requestedAt, hourCycle)}`}
            {!requestedAt && expectedAt && `expected ${formatClock(expectedAt, hourCycle)}`}
          </span>
        )}
      </>
    ),
  });

  const rows: DescriptionRow[] = [];
  if (holiday) rows.push({ label: "Holiday", value: holiday.name, wide: true });
  if (leave) rows.push({ label: "Leave", value: leaveText(leave), wide: true });
  if (hasTimesToShow(day)) {
    rows.push(
      timeRow("Check in", actual.checkIn, pending?.checkIn, expected.checkIn),
      timeRow("Check out", actual.checkOut, pending?.checkOut, expected.checkOut),
      { label: "Duration", value: actual.minutesWorked ? formatVerdictMinutes(actual.minutesWorked) : null },
      { label: "Work mode", value: workMode },
    );
  }
  if (request) {
    const parts = [REQUEST_KIND_LABEL[request.kind], request.status, request.stage];
    rows.push({ label: "Correction", value: parts.filter(Boolean).join(" · "), wide: true });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5">
        {[day.status, ...modifiers].map((key) => <AttendanceBadge key={key} entry={key} appearance={appearance} />)}
      </div>
      {lateMark?.isLate && <p data-slot="attendance-late" className="text-sm">{lateText(lateMark)}</p>}
      <DescriptionList rows={rows} emptyText="No attendance recorded." className="gap-x-4 gap-y-3" />
    </div>
  );
}
