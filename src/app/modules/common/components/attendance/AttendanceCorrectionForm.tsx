import type { ReactNode } from 'react';
import dayjs from 'dayjs';
import { CircularProgress, Stack, Typography } from '@mui/material';
import { CalendarOff, Clock, Info, Lock } from 'lucide-react';

import { WtButton } from '@/app/modules/common/components/ui/buttons';
import { WtField } from '@/app/modules/common/components/ui/WtField';
import { Alert, AlertDescription } from '@/ds/ui/alert';
import { AttendanceRequestFields } from './AttendanceRequestFields';

import type { AttendanceCorrection } from './useAttendanceCorrection';

const STATUS_OPTIONS = [
  { value: '0', label: 'Pending' },
  { value: '1', label: 'Approved' },
  { value: '2', label: 'Rejected' },
];

export interface AttendanceCorrectionFormProps {
  correction: AttendanceCorrection;
  employeeSlot?: ReactNode;
  /** Never for an employee. */
  showStatus?: boolean;
  onCancel: () => void;
  submitLabel?: string;
}

export function AttendanceCorrectionForm({
  correction: c,
  employeeSlot,
  showStatus = false,
  onCancel,
  submitLabel,
}: AttendanceCorrectionFormProps) {
  const label = submitLabel ?? (c.mode === 'edit' ? 'Save Changes' : 'Submit Request');

  return (
    <Stack spacing={1.5}>
      {employeeSlot}

      {(c.loadingDay || c.gate.checking) && (
        <Stack direction="row" spacing={1} alignItems="center">
          <CircularProgress size={14} />
          <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
            {c.loadingDay ? 'Loading the day…' : 'Checking earlier days…'}
          </Typography>
        </Stack>
      )}

      {c.refusal && (
        <Alert variant="warning" role="alert">
          <Lock aria-hidden />
          <AlertDescription>{c.refusal}</AlertDescription>
        </Alert>
      )}

      {c.gate.blocked && !c.gate.checking && (
        <Alert variant="warning" role="alert">
          <CalendarOff aria-hidden />
          <AlertDescription>
            No attendance or request found for {dayjs(c.gate.blockingDate).format('DD-MM-YYYY')}. Mark attendance or
            raise a request for that day first.
          </AlertDescription>
        </Alert>
      )}

      {c.nothingLeft && (
        <Alert variant="info">
          <Clock aria-hidden />
          <AlertDescription>Both times for this day are already awaiting approval.</AlertDescription>
        </Alert>
      )}

      {!c.blocked && Boolean(c.employeeId) && (
        <>
          <AttendanceRequestFields
            value={c.draft}
            onChange={c.onDraftChange}
            methods={c.methods}
            kinds={c.kinds}
            kindDisabled={c.kindBlocked}
            showErrors={c.attempted}
            disabled={c.saving}
          />

          {/* Why each closed option is closed. `both` needs no line: its pending half already has one. */}
          {(['checkin', 'checkout'] as const)
            .map((k) => c.kindBlocked(k))
            .filter((r, i, all): r is string => Boolean(r) && all.indexOf(r) === i)
            .map((reason) => (
              <Alert key={reason} variant="info" role="status" className="text-xs">
                <Info aria-hidden />
                <AlertDescription className="text-xs">{reason}</AlertDescription>
              </Alert>
            ))}

          {c.mode === 'raise' && c.context.pendingCheckIn && !c.context.pendingCheckOut && (
            <Alert variant="info" role="status" className="text-xs">
              <Info aria-hidden />
              <AlertDescription className="text-xs">
                A check-out will be added to that same pending request.
              </AlertDescription>
            </Alert>
          )}

          {showStatus && (
            <WtField
              label="Status"
              required
              value={c.status}
              onChange={(v) => { if (typeof v === 'string') c.setStatus(v); }}
              options={STATUS_OPTIONS}
              disabled={c.saving}
            />
          )}
        </>
      )}

      <Stack direction="row" flexWrap="wrap" justifyContent="space-between" gap={1}>
        <WtButton ghost onClick={onCancel} disabled={c.saving}>
          Cancel
        </WtButton>
        {!c.blocked && (
          <WtButton onClick={c.submit} disabled={!c.canSubmit}>
            {c.saving ? 'Saving…' : label}
          </WtButton>
        )}
      </Stack>
    </Stack>
  );
}

export default AttendanceCorrectionForm;
