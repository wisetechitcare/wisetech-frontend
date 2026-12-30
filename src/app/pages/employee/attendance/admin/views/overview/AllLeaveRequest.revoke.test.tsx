// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import AllLeaveRequest from './AllLeaveRequest';

import { toast } from '@/ds/ui/sonner';
import { deleteLeaveRequestById } from '@services/employee';

const { refetch } = vi.hoisted(() => ({ refetch: vi.fn() }));

vi.mock('react-redux', () => ({ useSelector: () => undefined, useDispatch: () => vi.fn() }));
vi.mock('@/ds/ui/sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@services/employee', () => ({
    deleteLeaveRequestById: vi.fn(),
    fetchApprovalInstanceByRequest: vi.fn(),
    fetchLeaveRequest: vi.fn(),
}));
vi.mock('@pages/employee/attendance/admin/OverviewView', () => ({ transformLeaveRequests: vi.fn() }));
vi.mock('@pages/employee/attendance/personal/views/my-leaves/ApplyLeave', () => ({ default: () => null }));
vi.mock('@app/pages/approvals/ApprovalStatusTracker', () => ({ default: () => null }));
vi.mock('@utils/file', () => ({
    fetchColorAndStoreInSlice: vi.fn(),
    generateFiscalYearFromGivenYear: async () => ({ startDate: '', endDate: '' }),
}));
vi.mock('@utils/authAbac', () => ({ hasPermission: () => true }));
vi.mock('@hooks/usePermission', () => ({ usePermission: () => true }));
vi.mock('@hooks/useEventBus', () => ({ useEventBus: vi.fn() }));
vi.mock('@/contexts/TeamFilterContext', () => ({ useTeamFilter: () => ({ filterIds: null }) }));
vi.mock('@hooks/useServerPagination', () => ({
    pageSize: 10,
    useServerPagination: () => ({
        data: [{ id: 'leave-1', statusText: 'Approved', statusNumber: 1, dateTo: '2999-01-01' }],
        pagination: { pageIndex: 0, pageSize: 10 },
        totalRecords: 1,
        isLoading: false,
        isInitialLoading: false,
        setPagination: vi.fn(),
        refetch,
    }),
}));

interface TableProps {
    data: unknown[];
    columns: { header?: unknown; cell?: (context: unknown) => ReactNode }[];
}
vi.mock('@/ds/patterns/data-table', () => ({
    DataTable: ({ data, columns }: TableProps) => (
        <>{columns.find(({ header }) => header === 'Actions')?.cell?.({ row: { original: data[0] } })}</>
    ),
}));

afterEach(cleanup);

it('keeps the dialog and the reason when revoking fails, and closes when the retry works', async () => {
    let failRequest: (error: Error) => void = () => undefined;
    vi.mocked(deleteLeaveRequestById)
        .mockImplementationOnce(() => new Promise((_, reject) => { failRequest = reject; }))
        .mockResolvedValueOnce({});
    render(<AllLeaveRequest fromAdmin />);
    refetch.mockClear();

    fireEvent.click(screen.getByRole('button', { name: 'Revoke Leave' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.change(dialog.getByRole('textbox', { name: /reason/i }), { target: { value: ' Wrong dates ' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Revoke Leave' }));

    expect((await dialog.findByRole<HTMLButtonElement>('button', { name: 'Revoking…' })).disabled).toBe(true);
    expect(deleteLeaveRequestById).toHaveBeenCalledExactlyOnceWith('leave-1', 'Wrong dates');

    failRequest(new Error('Network error'));
    const retry = await dialog.findByRole('button', { name: 'Revoke Leave' });
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(dialog.getByRole<HTMLTextAreaElement>('textbox', { name: /reason/i }).value).toBe(' Wrong dates ');
    expect(refetch).not.toHaveBeenCalled();

    fireEvent.click(retry);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(deleteLeaveRequestById).toHaveBeenCalledTimes(2);
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(refetch).toHaveBeenCalledTimes(1);
});
