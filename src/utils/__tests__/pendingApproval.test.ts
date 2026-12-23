import { describe, expect, it } from 'vitest';

import { pendingEmployeeIds, withPendingApprovals } from '../pendingApproval';

const row = (employeeId: string, checkIn: string, checkOut: string, status = 'Present') => ({
    employeeId,
    checkIn,
    checkOut,
    status,
});

describe('withPendingApprovals', () => {
    it('adds a row for someone whose check-in is waiting for approval', () => {
        const merged = withPendingApprovals([], [row('a', '09:00 AM', '-NA-')]);
        expect(merged).toEqual([row('a', '09:00 AM', '-NA-', 'Pending approval')]);
    });

    it('labels a marked check-in whose check-out is waiting, and shows the submitted time', () => {
        const marked = row('a', '09:00 AM', '-NA-', 'Check out missing');
        const merged = withPendingApprovals([marked], [row('a', '-NA-', '06:00 PM')]);
        expect(merged).toEqual([row('a', '09:00 AM', '06:00 PM', 'Pending approval')]);
    });

    it('leaves a completed day alone while a correction for it is waiting', () => {
        const marked = row('a', '09:00 AM', '06:00 PM');
        expect(withPendingApprovals([marked], [row('a', '08:00 AM', '07:00 PM')])).toEqual([marked]);
    });
});

describe('pendingEmployeeIds', () => {
    it('lists each person once', () => {
        const ids = pendingEmployeeIds([{ employeeId: 'a' }, { employeeId: 'a' }, { employeeId: 'b' }]);
        expect([...ids]).toEqual(['a', 'b']);
    });
});
