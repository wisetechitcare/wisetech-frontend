import dayjs from "dayjs";

import { AttendanceDaySummary, type AttendanceDaySummaryProps } from "./AttendanceDaySummary";
import Button from "@/components/common/button/Button";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import { Badge } from "@/ds/ui/badge";
import { Separator } from "@/ds/ui/separator";

import { hasTimeToCorrect } from "./attendance-day";
import { correctionRefusal } from "@/app/modules/common/components/attendance/attendanceRequest";
import { legendLabel } from "@/app/pages/employee/attendance/personal/views/overview/calendar/dayTokens";
import { type CalendarDay, CorrectionRefusal } from "@/types/attendance/attendance-calendar";
import { ButtonVariant } from "@/components/common/button/button-variants";
import { formatDateLong } from "@/utils/dateFormats";

interface AttendanceDayDialogProps extends AttendanceDaySummaryProps {
  isOpen: boolean;
  onClose: () => void;
  onRaiseRequest?: (day: CalendarDay) => void;
  onRaiseForEmployee?: (day: CalendarDay) => void;
}

export function AttendanceDayDialog({
  day, appearance, isOpen, onClose, onRaiseRequest, onRaiseForEmployee,
}: AttendanceDayDialogProps) {
  const isWindowClosed = day.correctionRefusedReason === CorrectionRefusal.OUTSIDE_WINDOW;
  const refusal = isWindowClosed ? correctionRefusal(day, formatDateLong) : null;
  const canRaise = hasTimeToCorrect(day);
  const isReadOnly = !onRaiseRequest && !onRaiseForEmployee;

  return (
    <FormDialog
      open={isOpen}
      onOpenChange={(open) => !open && onClose()}
      title={dayjs(day.date).format("dddd, D MMMM YYYY")}
      description={legendLabel(day.status, appearance.labels)}
      size="sm"
      footer={null}
    >
      <div className="flex flex-col gap-4">
        <AttendanceDaySummary day={day} appearance={appearance} />
        {(day.canRaiseCorrection || isWindowClosed) && !(canRaise && isReadOnly) && (
          <>
            <Separator />
            {refusal && <Alert variant="warning"><AlertDescription>{refusal}</AlertDescription></Alert>}
            <div className="flex flex-wrap items-center gap-2">
              {day.canRaiseCorrection && !canRaise && <Badge variant="warning">Both times awaiting approval</Badge>}
              {canRaise && onRaiseRequest && <Button onClick={() => onRaiseRequest(day)}>Raise a request</Button>}
              {onRaiseForEmployee && (
                <Button variant={ButtonVariant.OUTLINE} onClick={() => onRaiseForEmployee(day)}>Raise for another employee</Button>
              )}
            </div>
          </>
        )}
      </div>
    </FormDialog>
  );
}
