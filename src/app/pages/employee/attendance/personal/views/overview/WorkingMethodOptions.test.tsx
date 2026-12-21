// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';

import WorkingMethodOptions from './WorkingMethodOptions';

const api = vi.hoisted(() => ({
    saveCheckIn: vi.fn(),
    saveCheckOut: vi.fn(),
    checkAttendanceMarked: vi.fn(),
}));

vi.mock('@services/employee', () => ({
    ...api,
    createKpiScore: vi.fn(),
    validateTokenInOut: vi.fn(),
    fetchAttendanceDetails: vi.fn(async () => ({ data: { attendance: [] } })),
    getAllKpiFactors: vi.fn(async () => ({ data: { factors: [{ id: 'f1', name: 'Factor', weightage: '1' }] } })),
    getAttendanceRequest: vi.fn(async () => ({ data: { attendanceRequests: [] } })),
    fetchEmployeesOnLeaveToday: vi.fn(async () => ({ data: { employeeLeaveDetails: [], employeesOnLeave: [] } })),
}));
vi.mock('@services/company', () => ({
    fetchPublicHolidays: vi.fn(async () => ({ data: { publicHolidays: [] } })),
    fetchConfiguration: vi.fn(async () => ({ data: { configuration: { configuration: '{}' } } })),
}));
vi.mock('@services/dayWiseShift', () => ({ fetchDayWiseShifts: vi.fn(async () => ({ data: [] })) }));
vi.mock('@services/options', () => ({ fetchMyCheckInGeofence: vi.fn(async () => null) }));
vi.mock('@utils/modal', () => ({ errorConfirmation: vi.fn(), successConfirmation: vi.fn() }));
vi.mock('@redux/store', () => ({ store: {} }));
vi.mock('@metronic/helpers', () => ({ toAbsoluteUrl: (path: string) => path }));
// The check-out path looks today's row up by date before it sends.
vi.mock('../../OverviewView', async () => {
    const { default: dayjs } = await import('dayjs');
    return { transformAttendance: () => [{ id: 'att-1', formattedDate: dayjs().format('DD/MM/YYYY') }] };
});
vi.mock('./PunchIdentityDialog', () => ({
    usePunchIdentity: () => ({ verify: async () => undefined, dialog: null }),
}));

const stub = <T,>(state: T) => () => state;

const mount = (btnText: 'Check in' | 'Check out') => {
    const store = configureStore({
        reducer: {
            employee: stub({ currentEmployee: { id: 'e1', dateOfJoining: '2020-01-01', branches: { workingAndOffDays: '{}' } } }),
            attendance: stub({
                btnText,
                currentAddress: '1 Example Road',
                position: { latitude: 19, longitude: 72 },
                disableBtn: false,
                personalAttendance: [],
                workingMethodOptions: [
                    { id: 'wm-office', type: 'Office' },
                    { id: 'wm-site', type: 'On-site' },
                ],
            }),
            appSettings: stub({ workingHours: 8, checkinTime: '9:30 AM', checkoutTime: '6:30 PM', graceTime: '00:00', deductionTime: '1:00 Hrs' }),
            attendanceStats: stub({ publicHolidays: [] }),
        },
    });
    render(
        <Provider store={store}>
            <WorkingMethodOptions />
        </Provider>,
    );
};

const purposeBox = () => screen.queryByLabelText(/purpose of on-site attendance/i);
const press = async (name: string) => {
    const button = screen.getByRole('button', { name: new RegExp(name, 'i') });
    await waitFor(() => expect(button).toHaveProperty('disabled', false));
    await userEvent.click(button);
};

beforeEach(() => {
    api.saveCheckIn.mockResolvedValue({ data: { pendingApproval: true }, message: 'Sent' });
    api.saveCheckOut.mockResolvedValue({ data: { pendingApproval: true }, message: 'Sent' });
    api.checkAttendanceMarked.mockResolvedValue({ data: { attendance: null } });
});
afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('punch purpose', () => {
    it('is not asked for an Office punch', async () => {
        mount('Check in');
        await userEvent.click(screen.getByText('Office'));
        expect(purposeBox()).toBeNull();
    });

    it('holds an On-site check-in until the purpose is mentioned, then sends it', async () => {
        mount('Check in');
        await userEvent.click(screen.getByText('On site'));

        await press('Check in');
        expect(screen.getByText('Mention the purpose to continue.')).toBeDefined();
        expect(api.saveCheckIn).not.toHaveBeenCalled();

        await userEvent.type(purposeBox()!, '  Client demo ');
        await press('Check in');
        await waitFor(() => expect(api.saveCheckIn).toHaveBeenCalledWith(expect.objectContaining({ remarks: 'Client demo' })));
    });

    it('starts the check-out box from the purpose already given today', async () => {
        api.checkAttendanceMarked.mockResolvedValue({
            data: { attendance: { checkIn: '2026-12-21T03:30:00Z' }, purpose: 'Client demo' },
        });
        mount('Check out');
        await userEvent.click(screen.getByText('On site'));
        await waitFor(() => expect(purposeBox()).toHaveProperty('value', 'Client demo'));

        await press('Check out');
        await waitFor(() => expect(api.saveCheckOut).toHaveBeenCalledWith(expect.objectContaining({ remarks: 'Client demo' })));
    });
});
