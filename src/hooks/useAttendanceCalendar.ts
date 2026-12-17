import { useEffect, useMemo } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';

import { fetchAttendanceCalendar } from '@/services/employee';
import { getSocket } from '@/utils/socketClient';
import type { AttendanceCalendarResponse } from '@/types/attendance/attendance-calendar';

export interface UseAttendanceCalendarResult {
    /** The previous month while the next one loads. */
    data?: AttendanceCalendarResponse;
    isLoading: boolean;
    isError: boolean;
    refetch: () => void;
}

const calendarKey = (employeeId: string, month?: string) =>
    month ? (['attendance-calendar', employeeId, month] as const) : (['attendance-calendar', employeeId] as const);

async function loadMonth(employeeId: string, month: string): Promise<AttendanceCalendarResponse> {
    const res = await fetchAttendanceCalendar(employeeId, month);
    // `successHandler` wraps every payload in { message, statusCode, data }.
    return (res?.data ?? res) as AttendanceCalendarResponse;
}

export function useAttendanceCalendar(employeeId: string, month: string): UseAttendanceCalendarResult {
    const qc = useQueryClient();
    const enabled = Boolean(employeeId && month);

    const query = useQuery({
        queryKey: calendarKey(employeeId, month),
        enabled,
        placeholderData: keepPreviousData,
        queryFn: () => loadMonth(employeeId, month),
    });

    useEffect(() => {
        if (!employeeId) return;
        const socket = getSocket();
        const invalidate = () => qc.invalidateQueries({ queryKey: calendarKey(employeeId) });
        const events = ['attendance_updated', 'approval:updated', 'approval:cancelled', 'leaveRequests:updated'];
        events.forEach((e) => socket.on(e, invalidate));
        return () => events.forEach((e) => socket.off(e, invalidate));
    }, [employeeId, qc]);

    useEffect(() => {
        if (!enabled) return;
        [-1, 1].forEach((delta) => {
            const adj = dayjs(`${month}-01`).add(delta, 'month').format('YYYY-MM');
            qc.prefetchQuery({
                queryKey: calendarKey(employeeId, adj),
                queryFn: () => loadMonth(employeeId, adj),
                staleTime: 5 * 60 * 1000,
            });
        });
    }, [enabled, employeeId, month, qc]);

    return useMemo(
        () => ({
            data: query.data,
            isLoading: query.isPending || query.isPlaceholderData,
            isError: query.isError,
            refetch: () => void query.refetch(),
        }),
        [query.data, query.isPending, query.isPlaceholderData, query.isError, query.refetch],
    );
}
