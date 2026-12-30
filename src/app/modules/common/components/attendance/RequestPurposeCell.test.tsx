// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PunchPurposeType } from '@constants/attendance';
import type { IAttendanceRequests } from '@models/employee';
import { RequestPurposeCell } from './RequestPurposeCell';

vi.mock('@/hooks/useOpenRecord', () => ({ useOpenRecord: () => ({ canOpen: () => false, openRecord: vi.fn() }) }));

const request = (over: Partial<IAttendanceRequests>) => ({ ...over }) as IAttendanceRequests;
const punches = { requestCheckIn: '10:00', requestCheckOut: '18:00', checkInLocation: 'Site A', checkOutLocation: 'Site B' };

describe('RequestPurposeCell', () => {
    afterEach(cleanup);

    it('shows the project and both punch places together', () => {
        render(<RequestPurposeCell request={request({ ...punches, purposeType: PunchPurposeType.PROJECT, purposeLabel: 'WT/PROJECT/1' })} />);
        for (const text of ['Project', 'WT/PROJECT/1', 'In', 'Site A', 'Out', 'Site B']) expect(screen.getByText(text)).toBeTruthy();
        expect(screen.queryByText('—')).toBeNull();
    });
    it('shows the project by name, leaving its number to the tooltip', () => {
        render(<RequestPurposeCell request={request({ purposeType: PunchPurposeType.PROJECT, purposeLabel: 'WT/PROJECT/22-23/325 - RNA Mirage' })} />);
        expect(screen.getByText('RNA Mirage')).toBeTruthy();
    });
    it('shows the places alone, without a dash, when no purpose was given', () => {
        render(<RequestPurposeCell request={request(punches)} />);
        expect(screen.getByText('Site A')).toBeTruthy();
        expect(screen.queryByText('—')).toBeNull();
    });
    it('shows one dash when there is neither', () => {
        render(<RequestPurposeCell request={request({ requestCheckIn: '10:00' })} />);
        expect(screen.getAllByText('—')).toHaveLength(1);
    });
});
