// @vitest-environment jsdom
/**
 * A month holds one payroll per company in the family; Lock / Unlock asks which: one or all.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { KitProvider } from '@/ds/provider';
import type { PayrollLedger } from '@modules/payroll/services/payrollService';
import type { PayrollLockMode as LockMode } from './PayrollLockDialog';

vi.mock('@redux/store', () => ({ store: { getState: () => ({}) } }));

const lockPayroll = vi.fn();
const unlockPayroll = vi.fn();
vi.mock('@modules/payroll/services/payrollService', () => ({
    payrollService: {
        lockPayroll: (...a: unknown[]) => lockPayroll(...a),
        unlockPayroll: (...a: unknown[]) => unlockPayroll(...a),
    },
}));
const toast = vi.fn();
vi.mock('@app/modules/common/components/ui/feedback', () => ({ toast: (...a: unknown[]) => toast(...a) }));

const { PayrollLockDialog, PayrollLockMode } = await import('./PayrollLockDialog');

const header = (id: string, name: string, employeeCount: number, lockedAt: string | null = null): PayrollLedger => ({
    id, month: 12, year: 2026, status: 'GENERATED', totalGross: 0, totalDeductions: 0, totalNet: 0,
    employeeCount, generatedAt: null, lockedAt, lockedBy: null, company: { name },
});

const associates = header('p-assoc', 'WISETECH AND ASSOCIATES', 14);
const mep = header('p-mep', 'WISETECH MEP CONSULTANTS Pvt. Ltd.', 23);

const renderDialog = (mode: LockMode, payrolls: PayrollLedger[]) => {
    const onClose = vi.fn();
    const onDone = vi.fn();
    render(
        <KitProvider>
            <PayrollLockDialog mode={mode} payrolls={payrolls} monthLabel="December 2026" onClose={onClose} onDone={onDone} />
        </KitProvider>,
    );
    return { onClose, onDone };
};

beforeEach(() => {
    vi.clearAllMocks();
    lockPayroll.mockImplementation(async (id: string) => ({ data: { lockedCount: id === 'p-assoc' ? 14 : 23 } }));
    unlockPayroll.mockImplementation(async (id: string) => ({ data: { unlockedCount: id === 'p-assoc' ? 14 : 23 } }));
});
afterEach(cleanup);

describe('PayrollLockDialog', () => {
    test('offers each company and all of them, with their record counts; all is the default', async () => {
        renderDialog(PayrollLockMode.LOCK, [associates, mep]);
        expect(screen.getByRole('radio', { name: /WISETECH AND ASSOCIATES/i })).toBeTruthy();
        expect(screen.getByRole('radio', { name: /MEP CONSULTANTS/i })).toBeTruthy();
        expect(screen.getByRole('radio', { name: /All Companies/i }).getAttribute('aria-checked')).toBe('true');
        expect(screen.getByText('37 salary records')).toBeTruthy();
    });

    test('locking all locks every company and reports the total', async () => {
        const user = userEvent.setup();
        const { onClose, onDone } = renderDialog(PayrollLockMode.LOCK, [associates, mep]);
        await user.click(screen.getByRole('button', { name: 'Lock' }));
        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(lockPayroll.mock.calls.map((c) => c[0])).toEqual(['p-assoc', 'p-mep']);
        expect(onDone).toHaveBeenCalled();
        expect(toast.mock.calls[0][0].text).toMatch(/^37 salary records locked for December 2026/);
    });

    test('locking one company leaves the other alone', async () => {
        const user = userEvent.setup();
        renderDialog(PayrollLockMode.LOCK, [associates, mep]);
        await user.click(screen.getByRole('radio', { name: /MEP CONSULTANTS/i }));
        await user.click(screen.getByRole('button', { name: 'Lock' }));
        await waitFor(() => expect(lockPayroll).toHaveBeenCalledTimes(1));
        expect(lockPayroll).toHaveBeenCalledWith('p-mep');
    });

    test('lock offers only companies still open; with one left there is no choice to make', () => {
        renderDialog(PayrollLockMode.LOCK, [{ ...associates, lockedAt: '2026-12-25T10:00:00Z' }, mep]);
        expect(screen.queryByRole('radio')).toBeNull();
        expect(screen.getByText('WISETECH MEP CONSULTANTS Pvt. Ltd.')).toBeTruthy();
    });

    test('unlock needs a reason and sends it for the chosen company', async () => {
        const user = userEvent.setup();
        const locked = [{ ...associates, lockedAt: '2026-12-25T10:00:00Z' }, { ...mep, lockedAt: '2026-12-25T10:00:00Z' }];
        renderDialog(PayrollLockMode.UNLOCK, locked);
        await user.click(screen.getByRole('radio', { name: /WISETECH AND ASSOCIATES/i }));
        const unlockButton = screen.getByRole('button', { name: 'Unlock' }) as HTMLButtonElement;
        expect(unlockButton.disabled || unlockButton.getAttribute('aria-disabled') === 'true').toBe(true);
        await user.type(screen.getByRole('textbox', { name: /Reason/i }), 'Wrong attendance');
        await user.click(screen.getByRole('button', { name: 'Unlock' }));
        await waitFor(() => expect(unlockPayroll).toHaveBeenCalledWith('p-assoc', 'Wrong attendance'));
        expect(unlockPayroll).toHaveBeenCalledTimes(1);
    });

    test('a failure part-way says which companies were done and which failed', async () => {
        const user = userEvent.setup();
        lockPayroll.mockImplementation(async (id: string) => {
            if (id === 'p-mep') throw { response: { data: { message: 'Locked by the same person who generated it' } } };
            return { data: { lockedCount: 14 } };
        });
        const { onClose, onDone } = renderDialog(PayrollLockMode.LOCK, [associates, mep]);
        await user.click(screen.getByRole('button', { name: 'Lock' }));
        await waitFor(() => expect(toast).toHaveBeenCalled());
        const { icon, text } = toast.mock.calls[0][0];
        expect(icon).toBe('error');
        expect(text).toMatch(/WISETECH AND ASSOCIATES locked\. WISETECH MEP CONSULTANTS Pvt\. Ltd\.:/);
        expect(onDone).toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
    });
});
