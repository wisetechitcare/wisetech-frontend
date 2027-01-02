// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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
vi.mock('@services/attendancePurpose', () => ({
    searchPunchPurposeOptions: vi.fn(async (type: string) => ({
        options: type === 'PROJECT'
            ? [{ id: 'lead-1', label: 'WT/PROJECT/1 - Kurla Hospital', status: 'Received' }]
            : [{ id: 'lead-2', label: 'WT/OFFER/2 - Pune Survey', status: null }],
        hasMore: false,
    })),
}));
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

const group = () => screen.queryByRole('group', { name: /what this on-site attendance is for/i });
const kind = (name: string) => screen.getByRole('button', { name });
const press = async (name: string) => {
    const button = screen.getByRole('button', { name: new RegExp(`^${name}$`, 'i') });
    await waitFor(() => expect(button).toHaveProperty('disabled', false));
    await userEvent.click(button);
};
const pick = async (label: RegExp, option: string) => {
    await userEvent.click(screen.getByLabelText(label));
    await userEvent.click(await screen.findByRole('option', { name: option }));
};

beforeAll(() => {
    // The kit's popups and toggle indicator animate through Motion, which jsdom cannot do: inert stand-ins (as AddEditIncrementDialog.test).
    (globalThis as { SVGGeometryElement?: unknown }).SVGGeometryElement ??= class {};
    Element.prototype.getAnimations ??= () => [];
    Element.prototype.animate ??= function animate() {
        const done = Promise.resolve();
        return { finished: done, ready: done, cancel() {}, finish() {}, pause() {}, play() {}, onfinish: null, addEventListener() {}, removeEventListener() {} } as unknown as Animation;
    };
});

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
        expect(group()).toBeNull();
    });

    it('holds an On-site check-in until the kind is chosen, without disabling the button', async () => {
        mount('Check in');
        await userEvent.click(screen.getByText('On site'));
        expect(group()).not.toBeNull();

        await press('Check in');
        expect(screen.getByText('Choose what this attendance is for.')).toBeDefined();
        expect(api.saveCheckIn).not.toHaveBeenCalled();
    });

    it('offers only what the server returns for Project, asks for one, and sends its id but never a label', async () => {
        mount('Check in');
        await userEvent.click(screen.getByText('On site'));
        await userEvent.click(kind('Project'));

        await press('Check in');
        expect(screen.getByText('Choose the project.')).toBeDefined();
        expect(api.saveCheckIn).not.toHaveBeenCalled();

        await pick(/select project/i, 'WT/PROJECT/1 - Kurla Hospital');
        await userEvent.type(screen.getByLabelText(/additional remarks/i), ' site walk ');
        await press('Check in');
        await waitFor(() => expect(api.saveCheckIn).toHaveBeenCalled());
        const sent = api.saveCheckIn.mock.calls[0][0];
        expect(sent).toMatchObject({ purposeType: 'PROJECT', purposeLeadId: 'lead-1', remarks: 'site walk' });
        expect('purposeLabel' in sent).toBe(false);
    });

    it('drops the project when the kind changes, and loads the leads instead', async () => {
        mount('Check in');
        await userEvent.click(screen.getByText('On site'));
        await userEvent.click(kind('Project'));
        await pick(/select project/i, 'WT/PROJECT/1 - Kurla Hospital');

        await userEvent.click(kind('Lead'));
        await press('Check in');
        expect(screen.getByText('Choose the lead.')).toBeDefined();
        expect(api.saveCheckIn).not.toHaveBeenCalled();

        await pick(/select lead/i, 'WT/OFFER/2 - Pune Survey');
        await press('Check in');
        await waitFor(() => expect(api.saveCheckIn).toHaveBeenCalledWith(expect.objectContaining({ purposeType: 'LEAD', purposeLeadId: 'lead-2' })));
    });

    it('asks Other to be explained in words and sends no record', async () => {
        mount('Check in');
        await userEvent.click(screen.getByText('On site'));
        await userEvent.click(kind('Other'));

        await press('Check in');
        expect(screen.getByText('Mention the purpose to continue.')).toBeDefined();
        expect(api.saveCheckIn).not.toHaveBeenCalled();

        await userEvent.type(screen.getByLabelText(/explain the purpose/i), 'Vendor visit');
        await press('Check in');
        await waitFor(() => expect(api.saveCheckIn).toHaveBeenCalled());
        const sent = api.saveCheckIn.mock.calls[0][0];
        expect(sent).toMatchObject({ purposeType: 'OTHER', remarks: 'Vendor visit' });
        expect('purposeLeadId' in sent).toBe(false);
    });

    it('starts the check-out from what the day already said, record included', async () => {
        api.checkAttendanceMarked.mockResolvedValue({
            data: {
                attendance: { checkIn: '2026-12-21T03:30:00Z' },
                purpose: { purposeType: 'PROJECT', purposeLeadId: 'lead-9', purposeLabel: 'WT/PROJECT/9 - Old Site', note: 'Site walk' },
            },
        });
        mount('Check out');
        await userEvent.click(screen.getByText('On site'));
        await waitFor(() => expect(kind('Project')).toHaveProperty('ariaPressed', 'true'));
        expect(screen.getByLabelText(/additional remarks/i)).toHaveProperty('value', 'Site walk');

        await press('Check out');
        await waitFor(() => expect(api.saveCheckOut).toHaveBeenCalledWith(
            expect.objectContaining({ purposeType: 'PROJECT', purposeLeadId: 'lead-9', remarks: 'Site walk' }),
        ));
    });
});
