import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { formatCurrencyRounded, formatPayRate } from '@utils/currency';
import { PayComparison } from './IncrementSummary';

const rs = (n: number) => formatCurrencyRounded(n, 'INR');
const per = (basis: Parameters<typeof formatPayRate>[0], n: number) => formatPayRate(basis, n, 'INR');

/**
 * The pay summary at the top of the Add / Edit Increment dialog: what the employee is paid now on the left, the
 * figure being entered on the right, and the difference. Display-only; the dialog works out the numbers.
 */
const meta = {
    title: 'Screens/Payroll/Increment Summary',
    component: PayComparison,
    parameters: { layout: 'centered' },
    decorators: [(Story) => <div className="w-[34rem] max-w-full"><Story /></div>],
    args: {
        current: { rate: per('MONTHLY', 12000), detail: `${per('ANNUAL', 144000)} · since Aug 2026` },
        next: null,
    },
} satisfies Meta<typeof PayComparison>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Before anything is typed: the right side waits. */
export const WaitingForAFigure: Story = {
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByText('Enter the new pay below.')).toBeVisible();
    },
};

export const Increment: Story = {
    args: { next: { rate: per('MONTHLY', 15000) }, delta: 3000, deltaText: rs(3000), percent: 25 },
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByText(/Increment \+.*3,000 \(\+25%\)/)).toBeVisible();
    },
};

export const Reduction: Story = {
    args: { next: { rate: per('MONTHLY', 10500) }, delta: -1500, deltaText: rs(1500), percent: -12.5 },
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByText(/Reduction -.*1,500/)).toBeVisible();
    },
};

/** A yearly salary compared in the unit being entered. */
export const YearlySalary: Story = {
    args: {
        current: { rate: per('ANNUAL', 216000), detail: `${per('MONTHLY', 18000)} · since Oct 2026` },
        next: { rate: per('ANNUAL', 240000) },
        delta: 24000,
        deltaText: rs(24000),
        percent: 11.11,
    },
};

/** Moving from a salary to an hourly rate: they cannot be compared, so no difference is claimed. */
export const NotComparable: Story = {
    args: { next: { rate: per('HOURLY', 150) }, delta: null },
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).queryByText(/Increment|Reduction/)).toBeNull();
    },
};

/** The month picked already has a different scheduled pay. */
export const WithNote: Story = {
    args: {
        next: { rate: per('MONTHLY', 15000) },
        delta: 1000,
        deltaText: rs(1000),
        percent: 7.14,
        note: `Compared with the pay from Jan 2027: ${per('MONTHLY', 14000)} (a revision already scheduled).`,
    },
};

/** A new joiner, or a record with no revisions. */
export const NoSalaryYet: Story = {
    args: { current: null },
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByText('No salary on record yet.')).toBeVisible();
    },
};
