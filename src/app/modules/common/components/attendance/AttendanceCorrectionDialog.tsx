import { useState } from 'react';
import dayjs from 'dayjs';
import { Box } from '@mui/material';

import { GlassDialog } from '@/app/modules/common/components/ui/glass';
import { BrandHeader } from '@/ds/patterns/brand-header';
import { DynamicIcon } from '@/ds/ui/dynamic-icon';
import { EmployeePickerField } from '@/app/modules/common/components/EmployeePickerField';
import { AttendanceCorrectionForm } from './AttendanceCorrectionForm';

import { useAttendanceCorrection, type UseAttendanceCorrectionArgs } from './useAttendanceCorrection';

export interface AttendanceCorrectionDialogProps
  extends Omit<UseAttendanceCorrectionArgs, 'open' | 'employeeId'> {
  open: boolean;
  onClose: () => void;
  /** Leave out with `pickEmployee`, so an admin can choose. */
  employeeId?: string;
  pickEmployee?: boolean;
  title?: string;
  subtitle?: string;
}

export function AttendanceCorrectionDialog({
  open,
  onClose,
  employeeId: fixedEmployeeId = '',
  pickEmployee = false,
  title,
  subtitle,
  onSaved,
  ...args
}: AttendanceCorrectionDialogProps) {
  const [picked, setPicked] = useState<string>('');
  const employeeId = pickEmployee ? picked : fixedEmployeeId;

  const correction = useAttendanceCorrection({
    ...args,
    open,
    employeeId,
    onSaved: async (result) => {
      await onSaved?.(result);
      setPicked('');
      onClose();
    },
  });

  const close = () => {
    setPicked('');
    onClose();
  };

  return (
    <GlassDialog
      open={open}
      onClose={close}
      maxWidth="sm"
      plain
      // The reason picker's menu opens outside the dialog, where MUI's focus trap would close it.
      disableEnforceFocus
      header={
        <BrandHeader
          size="compact"
          icon={<DynamicIcon name={correction.mode === 'edit' ? 'notepad-edit' : 'calendar-add'} />}
          title={title ?? (correction.mode === 'edit' ? 'Edit Attendance Correction' : 'Raise Attendance Correction')}
          subtitle={subtitle ?? dayjs(args.date).format('dddd, D MMMM YYYY')}
          onClose={close}
        />
      }
    >
      <Box sx={{ p: { xs: 2, sm: 2.5 } }}>
        <AttendanceCorrectionForm
          correction={correction}
          showStatus={Boolean(args.asAdmin)}
          onCancel={close}
          submitLabel={pickEmployee ? 'Raise Request' : undefined}
          employeeSlot={
            pickEmployee ? (
              <EmployeeSlot
                value={picked}
                onChange={setPicked}
                attempted={correction.attempted}
                disabled={correction.saving}
                nothingRecorded={
                  Boolean(picked) && !correction.loadingDay && !correction.day?.actual.checkIn && !correction.day?.actual.checkOut
                }
              />
            ) : undefined
          }
        />
      </Box>
    </GlassDialog>
  );
}

interface EmployeeSlotProps {
  value: string;
  onChange: (id: string) => void;
  attempted: boolean;
  disabled: boolean;
  nothingRecorded: boolean;
}

function EmployeeSlot({ value, onChange, attempted, disabled, nothingRecorded }: EmployeeSlotProps) {
  return (
    <EmployeePickerField
      label="Employee"
      required
      value={value || null}
      onChange={(ids) => onChange(ids[0] ?? '')}
      disabled={disabled}
      placeholder="Search by name or designation…"
      error={attempted && !value ? 'Select who this request is for' : undefined}
      helperText={nothingRecorded ? 'Nothing is recorded for this employee on this date.' : undefined}
    />
  );
}

export default AttendanceCorrectionDialog;
