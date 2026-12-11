import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, screen, userEvent, waitFor } from 'storybook/test';

import Button from '@/components/common/button/Button';
import PayrollRunExclusionsDialog from './PayrollRunExclusionsDialog';

import { animationsSettled } from '@/ds/lib/motion';
import type { PayrollRunExclusion } from '@modules/payroll/types/payroll.types';

const CONFIG_FAILURES: PayrollRunExclusion[] = [
  {
    employeeId: 'emp-1',
    employeeName: 'Asha Rao',
    employeeCode: 'WT-0142',
    reason:
      'Professional Tax: this employee\'s gender is not Male or Female, and the company has no Professional Tax slab for other genders. Add an "Other" slab in the Professional Tax settings, then run payroll again.',
  },
  {
    employeeId: 'emp-2',
    employeeName: 'Vikram Shah',
    employeeCode: null,
    reason: 'HOURLY revision has no rate.',
  },
];

const FAILED: PayrollRunExclusion[] = [
  {
    employeeId: 'emp-3',
    employeeName: 'Meera Iyer',
    employeeCode: 'WT-0007',
    reason:
      'Salary could not be calculated because of an unexpected error. It has been logged; run payroll again, and contact support if it repeats.',
  },
];

interface DemoProps {
  configFailures: PayrollRunExclusion[];
  failedEmployees: PayrollRunExclusion[];
}

function Demo({ configFailures, failedEmployees }: DemoProps) {
  const [open, setOpen] = useState<boolean>(true);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Show employees not paid</Button>
      <PayrollRunExclusionsDialog
        open={open}
        onOpenChange={setOpen}
        periodLabel="October 2026"
        configFailures={configFailures}
        failedEmployees={failedEmployees}
      />
    </>
  );
}

/**
 * Opens after Generate Payroll when the run left employees out. No salary row was written for them,
 * so they are not paid until the reason is fixed and payroll is generated again. "Needs set-up" is the
 * employee's own configuration; "Failed" is an unexpected error, logged on the server (the raw error
 * never reaches the screen).
 */
const meta = {
  title: 'Screens/Payroll/Employees Not Paid',
  component: PayrollRunExclusionsDialog,
  args: { open: true, onOpenChange: () => undefined, periodLabel: 'October 2026', configFailures: [], failedEmployees: [] },
  render: () => <Demo configFailures={CONFIG_FAILURES} failedEmployees={FAILED} />,
} satisfies Meta<typeof PayrollRunExclusionsDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const BothKinds: Story = {
  play: async () => {
    const dialog = await screen.findByRole('dialog', { name: 'Employees Not Paid in This Run' });
    await waitFor(() => expect(dialog).toBeVisible());
    await expect(screen.getByText(/3 employees have no salary record for October 2026/)).toBeVisible();
    await expect(screen.getByRole('heading', { level: 3, name: 'Needs Set-up (2)' })).toBeVisible();
    await expect(screen.getByRole('heading', { level: 3, name: 'Could Not Be Calculated (1)' })).toBeVisible();
    await expect(screen.getByText('Asha Rao · WT-0142')).toBeVisible();
    await expect(screen.getByText('Vikram Shah')).toBeVisible();
    await expect(screen.getByText(/no Professional Tax slab for other genders/)).toBeVisible();
    await userEvent.click(screen.getAllByRole('button', { name: 'Close' }).at(-1)!);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await animationsSettled();
  },
};

/** Only set-up problems: the "Failed" group is not shown at all. */
export const SetUpOnly: Story = {
  render: () => <Demo configFailures={CONFIG_FAILURES.slice(0, 1)} failedEmployees={[]} />,
  play: async () => {
    const dialog = await screen.findByRole('dialog', { name: 'Employees Not Paid in This Run' });
    await waitFor(() => expect(dialog).toBeVisible());
    await expect(screen.getByText(/1 employee has no salary record for October 2026/)).toBeVisible();
    await expect(screen.queryByRole('heading', { name: /Could Not Be Calculated/ })).not.toBeInTheDocument();
    await animationsSettled();
  },
};
