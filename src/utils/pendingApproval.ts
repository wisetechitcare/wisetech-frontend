import { ATTENDANCE_STATUS } from '../constants/attendance';

/** What the board writes in a time cell that has no punch. */
const NO_TIME = '-NA-';

interface PendableRow {
    employeeId?: string;
    checkIn?: string;
    checkOut?: string;
    status?: string;
    checkOutLocation?: string;
    checkOutLatitude?: number;
    checkOutLongitude?: number;
    checkoutWorkingMethod?: unknown;
}

export const pendingEmployeeIds = (requests: ReadonlyArray<{ employeeId?: string | null }>): Set<string> =>
    new Set(requests.map((request) => request.employeeId).filter((id): id is string => !!id));

/**
 * The day's board rows with what is still waiting on an approver: a check-in that marked nothing
 * yet gets its own row, a waiting check-out lands on the open row, and a completed row is left as is.
 * `pending` holds the requests already shaped as board rows.
 */
export function withPendingApprovals<T extends PendableRow>(rows: T[], pending: T[]): T[] {
    const status = ATTENDANCE_STATUS.PENDING_APPROVAL;
    const waiting = new Map<string | undefined, T>();
    pending.forEach((request) => {
        if (!waiting.has(request.employeeId)) waiting.set(request.employeeId, request);
    });

    const marked = rows.map((row) => {
        const request = waiting.get(row.employeeId);
        if (!request || row.checkOut !== NO_TIME || request.checkOut === NO_TIME) return row;
        return {
            ...row,
            checkOut: request.checkOut,
            checkOutLocation: request.checkOutLocation,
            checkOutLatitude: request.checkOutLatitude,
            checkOutLongitude: request.checkOutLongitude,
            checkoutWorkingMethod: request.checkoutWorkingMethod,
            status,
        };
    });

    const onBoard = new Set(rows.map((row) => row.employeeId));
    const unmarked = Array.from(waiting.values())
        .filter((request) => !onBoard.has(request.employeeId))
        .map((request) => ({ ...request, status }));

    return [...marked, ...unmarked];
}
