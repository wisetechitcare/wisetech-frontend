// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import PunchPurposeLine from './PunchPurposeLine';
import { transformAttendance } from './DailyAttendance';

const punch = (overrides: Record<string, unknown> = {}) => ({
    id: 'a1',
    employeeId: 'e1',
    checkIn: '2026-12-22T04:00:00.000Z',
    checkOut: '2026-12-22T12:00:00.000Z',
    latitude: 0,
    longitude: 0,
    remarks: null,
    workingMethod: { type: 'On-site' },
    checkInLocation: 'Kurla',
    checkOutLocation: 'Kurla',
    leaveTrackedId: null,
    employee: { employeeCode: 'WT-1', userId: 'u1', name: 'Asha Rao', branches: { timezone: 'Asia/Kolkata' } },
    ...overrides,
});

afterEach(cleanup);

describe('daily board purpose', () => {
    it('carries the server worded purpose onto the board row', () => {
        const [row] = transformAttendance(
            [punch({ purposeSummary: 'Project: WT/PROJECT/1 - Kurla — Site walk' })] as never,
            {},
        );
        expect(row.purposeSummary).toBe('Project: WT/PROJECT/1 - Kurla — Site walk');
    });

    it('leaves a row with no stated purpose empty rather than guessing one', () => {
        const [row] = transformAttendance([punch()] as never, {});
        expect(row.purposeSummary).toBeNull();
    });

    it('says what the line is for to a screen reader as well as showing it', () => {
        render(<PunchPurposeLine purpose="Other — Vendor visit" />);
        expect(screen.getByText('Purpose:').textContent).toBe('Purpose:');
        expect(screen.getByText('Other — Vendor visit').textContent).toBe('Other — Vendor visit');
    });
});
