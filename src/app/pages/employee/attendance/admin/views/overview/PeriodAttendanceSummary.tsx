import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import { ChevronRight, Users } from "lucide-react";
import { DataTable, type ColumnDef } from '@/ds/patterns/data-table';
import { AutoGrid } from '@/ds/patterns/auto-grid';
import { FormDialog } from '@/ds/patterns/form-dialog';
import { PersonCell } from '@/ds/patterns/person';
import { Badge } from '@/ds/ui/badge';
import { Button } from '@/ds/ui/button';
import { Card } from '@/ds/ui/card';
import { RootState } from "@redux/store";
import { safeJsonParse } from "@utils/safeJson";
import { formatDateLong } from "@utils/dateFormats";
import { resourceNameMapWithCamelCase } from "@constants/statistics";
import { fetchAllEmployees, fetchEmployeesOnLeaveRange, fetchAttendanceClassificationBatch, fetchAttendanceRangeCalendar } from "@services/employee";
import { useTeamFilter } from "@/contexts/TeamFilterContext";
import { useAttendanceRealtime } from "@hooks/useAttendanceRealtime";
import Loader from "@app/modules/common/utils/Loader";
import { getEmployeeStatus } from "@utils/employeeStatus";
import { employeeIdSet } from "@utils/activeEmployee";
import { saveEmployeesAttendance } from "@redux/slices/attendance";
import type { PeriodRange } from "@app/modules/common/components/PeriodFilter";
import type { IEmployeesAttendance } from "@models/employee";
import { fetchEmpsAttendanceRange, transformAttendance } from "./DailyAttendance";
import {
    summarizeAttendanceByEmployee,
    formatWorkedMinutes,
    type EmployeePeriodSummary,
    type ClassificationCounts,
} from "./attendancePeriodSummary";
import {
    hydrateNonWorking,
    isNonWorkingForEmployee,
    countWorkingDaysFromCalendar,
    type RangeNonWorking,
} from "./rangeCalendar";

dayjs.extend(utc);

/**
 * PeriodAttendanceSummary — the Attendance table in Weekly/Monthly mode: one row per
 * employee with counts for the period, and a day-by-day drill-in.
 *
 * A separate component rather than a mode inside `DailyAttendance` on purpose. That file
 * is ~800 lines of single-day column definitions, status tinting and threshold config;
 * branching it two ways would make both shapes harder to reason about and put the daily
 * table — the one people use every day — at risk. Here it stays untouched, and this
 * component reuses its exported `transformAttendance` so the two can never disagree
 * about a day's status.
 */

interface PeriodAttendanceSummaryProps {
    /** Must be a multi-day range; the caller renders `DailyAttendance` for a single day. */
    range: PeriodRange;
}

/**
 * Small count cell — zero is muted so the non-zero numbers are what the eye lands on,
 * and `null` renders "—" because "not yet classified" is not the same claim as "zero".
 */
const CountCell = ({ value, tone }: { value: number | null; tone: 'success' | 'danger' | 'warning' | 'brand' }) => {
    if (value === null || value === undefined) {
        return <span className="text-xs text-muted-foreground" title="Not available for this employee">—</span>;
    }
    if (!value) return <span className="text-xs text-muted-foreground">0</span>;
    return <Badge variant={tone}>{String(value)}</Badge>;
};

function PeriodAttendanceSummary({ range }: PeriodAttendanceSummaryProps) {
    const dispatch = useDispatch();
    const { filterIds } = useTeamFilter();
    const employeeIdCurrent = useSelector((state: RootState) => state.employee.currentEmployee.id);
    const getAllWeekends = useSelector((state: RootState) => state?.employee?.currentEmployee?.branches?.workingAndOffDays);

    const [rows, setRows] = useState<IEmployeesAttendance[]>([]);
    const [roster, setRoster] = useState<any[]>([]);
    const [leaveRecords, setLeaveRecords] = useState<any[]>([]);
    const [classifications, setClassifications] = useState<Map<string, ClassificationCounts>>(new Map());
    // Same server work-calendar payload the Overview stat cards use — without it the
    // summary table re-derives working days from the viewing admin's weekend map and
    // disagrees with the cards on alternate Saturdays / holidays (audit A1).
    const [rangeNonWorking, setRangeNonWorking] = useState<RangeNonWorking>({
        scopes: {},
        employeeScopes: {},
    });
    const [isLoading, setIsLoading] = useState(true);
    const [openEmployee, setOpenEmployee] = useState<string | null>(null);

    // Primitive bounds, not the PeriodRange object: PeriodFilter rebuilds it (with fresh
    // Dayjs instances) on every render, so depending on the object refetches forever.
    const startWire = range.start ? range.start.format('YYYY-MM-DD') : '';
    const endWire = range.end ? range.end.format('YYYY-MM-DD') : '';

    const isMountedRef = useRef(true);
    useEffect(() => {
        isMountedRef.current = true;
        return () => { isMountedRef.current = false; };
    }, []);

    const load = useCallback(async (silent = false) => {
        if (!startWire || !endWire) return;
        if (!silent) setIsLoading(true);
        try {
            // One round trip each, in parallel — the four are independent, and serialising
            // them would make the section's time-to-content the sum rather than the max.
            const [attendance, employeesRes, leaveResp, calResp] = await Promise.all([
                fetchEmpsAttendanceRange(startWire, endWire),
                // Scoped to the SAME window as the attendance and leave calls.
                // A summary for August must cover whoever was employed during
                // August — including someone who left on the 14th, for the days
                // they were there — which is how payroll already reads a period.
                fetchAllEmployees(true, startWire, endWire),
                fetchEmployeesOnLeaveRange(startWire, endWire),
                // Same endpoint Overview cards use — non-fatal if it fails (falls
                // back to the admin weekend map so the table still renders).
                fetchAttendanceRangeCalendar(startWire, endWire).catch(() => null),
            ]);
            if (!isMountedRef.current) return;
            setRows(attendance || []);
            /**
             * No `filterActiveEmployees` here any more.
             *
             * The server has already scoped this roster by the employment
             * TIMELINE for the window. Re-filtering on `isActive` would undo
             * that in both directions: it drops someone employed during the
             * period who has since left (the whole point of a historical
             * summary), and it drops anyone whose flag is stale-off — the
             * backfill found two people employed today flagged inactive, who
             * were therefore missing from boards entirely.
             *
             * The flag is a manual suspend switch. The dates are the authority.
             */
            setRoster(employeesRes?.data?.employees || []);
            setLeaveRecords(leaveResp?.data?.leaveRecords || []);
            setRangeNonWorking(calResp ? hydrateNonWorking(calResp) : { scopes: {}, employeeScopes: {} });
        } catch (error) {
            console.error('Error loading period attendance summary:', error);
            if (isMountedRef.current) {
                setRows([]);
                setRoster([]);
                setLeaveRecords([]);
                setRangeNonWorking({ scopes: {}, employeeScopes: {} });
            }
        } finally {
            if (isMountedRef.current && !silent) setIsLoading(false);
        }
    }, [startWire, endWire]);

    useEffect(() => { load(); }, [load]);
    // Silent so a biometric punch refreshes the numbers without flashing the loader.
    useAttendanceRealtime(() => load(true));

    // Roster ids as a primitive so this effect keys off the ACTUAL id set, not the array
    // identity — `roster` is a fresh array after every refetch, including silent ones.
    const rosterIdsKey = useMemo(
        () => roster.map((e: any) => e?.id).filter(Boolean).sort().join(','),
        [roster],
    );

    /**
     * Late / early-out come from the server's classification engine, which needs the
     * roster ids — so it can only start once the roster lands. Deliberately its own
     * effect rather than a step inside `load`: it is the slowest call by far (it scores
     * every employee against their shift and deadline override), and the other five
     * columns must not wait on it. The table renders, then these two fill in.
     */
    useEffect(() => {
        if (!rosterIdsKey || !startWire || !endWire) {
            setClassifications(new Map());
            return;
        }
        let cancelled = false;
        (async () => {
            try {
                const ids = rosterIdsKey.split(',');
                const { data } = await fetchAttendanceClassificationBatch(ids, startWire, endWire);
                if (cancelled) return;
                const next = new Map<string, ClassificationCounts>();
                for (const [employeeId, counts] of Object.entries(data?.classifications || {})) {
                    next.set(employeeId, {
                        lateCheckins: counts?.lateCheckins ?? 0,
                        earlyCheckouts: counts?.earlyCheckouts ?? 0,
                    });
                }
                setClassifications(next);
            } catch (error) {
                // Non-fatal: every other number is still correct, and the two columns
                // show "—" rather than a 0 that would read as "never late".
                console.error('Error loading attendance classifications:', error);
                if (!cancelled) setClassifications(new Map());
            }
        })();
        // Guards against a slow response for a previous period overwriting a newer one.
        return () => { cancelled = true; };
    }, [rosterIdsKey, startWire, endWire]);

    const weekends = useMemo(() => safeJsonParse(getAllWeekends), [getAllWeekends]);

    /**
     * Period heading denominator — viewing admin's own calendar when available,
     * else the branch weekend map. Per-employee denominators below are what
     * drive Absent; this is only the "N working days" label.
     */
    const workingDays = useMemo(
        () => countWorkingDaysFromCalendar(range, rangeNonWorking, {
            employeeId: employeeIdCurrent,
            weekends,
        }),
        [range, rangeNonWorking, employeeIdCurrent, weekends],
    );

    /**
     * Per-employee working-day denominator from the SERVER work calendar (same
     * source Overview cards use), clipped to their own employment inside the
     * period. Alternate Saturdays / holidays are judged by EACH employee's
     * branch — not the viewing admin's weekend map.
     */
    const workingDaysByEmployee = useMemo(() => {
        const map = new Map<string, number>();
        for (const e of roster as any[]) {
            if (!e?.id) continue;
            map.set(e.id, countWorkingDaysFromCalendar(range, rangeNonWorking, {
                employeeId: e.id,
                weekends,
                isEmployedOn: (day) => getEmployeeStatus(e, day) === 1,
            }));
        }
        return map;
    }, [roster, range, weekends, rangeNonWorking]);

    const workingDaysFor = useCallback(
        // Falls back to the period figure only for someone absent from the roster
        // entirely (a row for a person the roster query did not return), where no
        // employment dates are available to clip with.
        (employeeId: string) => workingDaysByEmployee.get(employeeId) ?? workingDays,
        [workingDaysByEmployee, workingDays],
    );

    /**
     * employeeId → weighted leave days inside the window. A leave row is a SPAN, so it is
     * expanded day by day and clipped to the window and to working days — counting the
     * whole span would credit June days to a July total. Working-day judgement uses the
     * same server calendar as the Absent denominator (not the admin weekend map).
     */
    const { leaveDaysByEmployee, leaveFractionByEmployeeDate } = useMemo(() => {
        const totals = new Map<string, number>();
        // The leave fraction per DAY, from the same walk: a day that is worked AND on leave
        // counts only its unleft part as present, never 1 + the leave.
        const fractions = new Map<string, Map<string, number>>();
        const result = { leaveDaysByEmployee: totals, leaveFractionByEmployeeDate: fractions };
        if (!range.start || !range.end) return result;
        const rangeStartISO = range.start.format('YYYY-MM-DD');
        const rangeEndISO = range.end.format('YYYY-MM-DD');

        for (const record of leaveRecords) {
            if (!record?.employeeId) continue;
            // Leave dates are stored as UTC midnight of the calendar day, so they are walked
            // in UTC. Reading them in the browser's zone shifted every day back by one west
            // of UTC — and then never matched the attendance row's date.
            let cursor = dayjs.utc(record.dateFrom).startOf('day');
            const last = dayjs.utc(record.dateTo).startOf('day');
            if (!cursor.isValid() || !last.isValid()) continue;
            while (cursor.isBefore(last) || cursor.isSame(last, 'day')) {
                const dateISO = cursor.format('YYYY-MM-DD');
                const inWindow = dateISO >= rangeStartISO && dateISO <= rangeEndISO;
                const hasServerScope = !!(
                    rangeNonWorking.employeeScopes[record.employeeId] &&
                    rangeNonWorking.scopes[rangeNonWorking.employeeScopes[record.employeeId]]
                );
                const isWorkingDay = hasServerScope
                    ? !isNonWorkingForEmployee(rangeNonWorking, record.employeeId, dateISO)
                    : weekends?.[cursor.format('dddd').toLowerCase()] !== '0';
                if (inWindow && isWorkingDay) {
                    const fraction = record.isHalfDay ? 0.5 : 1;
                    totals.set(record.employeeId, (totals.get(record.employeeId) ?? 0) + fraction);
                    const days = fractions.get(record.employeeId) ?? new Map<string, number>();
                    days.set(dateISO, Math.min(1, (days.get(dateISO) ?? 0) + fraction));
                    fractions.set(record.employeeId, days);
                }
                cursor = cursor.add(1, 'day');
            }
        }
        return result;
    }, [leaveRecords, range.start, range.end, weekends, rangeNonWorking]);

    /**
     * Attendance rows for the period, restricted to people still on the roster.
     *
     * The roster is already active-only, so this also drops historical rows belonging to
     * leavers. It matters twice over: `summarizeAttendanceByEmployee` deliberately keeps
     * rows whose employee it wasn't seeded with (so worked time is never silently lost),
     * which would otherwise re-introduce an inactive employee as a summary row; and these
     * same rows feed the Working Time chart via Redux.
     */
    const transformedRows = useMemo(() => {
        const transformed = transformAttendance(rows as any, weekends);
        // The roster is already server-scoped to this period, so take its ids as-is.
        // Re-applying the isActive flag here would drop exactly the leavers a
        // historical summary exists to include.
        const activeIds = employeeIdSet(roster as any);
        // No roster yet (first paint) — don't blank the table, the filter applies once it lands.
        if (!activeIds.size) return transformed;
        return transformed.filter((row) => !row.employeeId || activeIds.has(row.employeeId));
    }, [rows, weekends, roster]);

    // Publish the period's rows to the same Redux slice DailyAttendance fills for a
    // single day. The Working Time chart reads that slice, so it follows the period
    // without a second data path or a range-aware copy of its series builder.
    useEffect(() => {
        dispatch(saveEmployeesAttendance(transformedRows));
    }, [dispatch, transformedRows]);

    const summaries = useMemo(() => {
        const transformed = transformedRows;
        const scoped = filterIds
            ? roster.filter((e: any) => filterIds.includes(e.id))
            : roster;
        const result = summarizeAttendanceByEmployee(transformed, {
            roster: scoped.map((e: any) => ({
                _id: e.id,
                firstName: e.users?.firstName,
                lastName: e.users?.lastName,
                employeeCode: e.employeeCode,
                avatar: e.avatar ?? e.users?.avatar ?? null,
            })),
            workingDaysFor,
            leaveDaysByEmployee,
            leaveFractionByEmployeeDate,
            classificationByEmployee: classifications,
        });
        // Most absences first — the reason an admin opens a month at all. Name breaks ties
        // so the order is deterministic across refetches.
        return result.sort((a, b) => b.absent - a.absent || a.name.localeCompare(b.name));
    }, [transformedRows, roster, workingDaysFor, leaveDaysByEmployee, leaveFractionByEmployeeDate, classifications, filterIds]);

    const openSummary = useMemo(
        () => summaries.find((s) => s.employeeId === openEmployee) ?? null,
        [summaries, openEmployee],
    );

    const columns = useMemo(() => ([
        {
            accessorKey: 'name',
            header: 'Employee',
            size: 240,
            cell: ({ row }: any) => (
                <PersonCell
                    name={row.original.name}
                    code={row.original.code}
                    avatarUrl={row.original.avatar}
                    size="sm"
                />
            ),
        },
        {
            accessorKey: 'present',
            header: 'Present',
            size: 110,
            cell: ({ row }: any) => <CountCell value={row.original.present} tone="success" />,
        },
        {
            accessorKey: 'absent',
            header: 'Absent',
            size: 110,
            cell: ({ row }: any) => <CountCell value={row.original.absent} tone="danger" />,
        },
        {
            accessorKey: 'leave',
            header: 'Leave',
            size: 110,
            cell: ({ row }: any) => <CountCell value={row.original.leave} tone="warning" />,
        },
        {
            accessorKey: 'lateCheckins',
            header: 'Late Check-in',
            size: 130,
            // Server-scored (countLateCheckins) — honours each employee's check-in
            // deadline override, so this agrees with salary and KPI by construction.
            cell: ({ row }: any) => <CountCell value={row.original.lateCheckins} tone="danger" />,
        },
        {
            accessorKey: 'earlyCheckouts',
            header: 'Early Check-out',
            size: 140,
            cell: ({ row }: any) => <CountCell value={row.original.earlyCheckouts} tone="warning" />,
        },
        {
            accessorKey: 'checkoutMissing',
            header: 'Check-out Missing',
            size: 150,
            cell: ({ row }: any) => <CountCell value={row.original.checkoutMissing} tone="warning" />,
        },
        {
            accessorKey: 'workedMinutes',
            header: 'Total Hours',
            size: 130,
            // Sorts on the numeric accessor, renders the formatted string — sorting the
            // display text would order "9h 5m" after "142h 10m".
            cell: ({ row }: any) => (
                <span className="text-xs font-semibold">
                    {formatWorkedMinutes(row.original.workedMinutes)}
                </span>
            ),
        },
        {
            id: 'details',
            header: '',
            size: 90,
            enableSorting: false,
            cell: ({ row }: any) => (
                <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={() => setOpenEmployee(row.original.employeeId)}
                    aria-label={`View each day for ${row.original.name}`}
                >
                    Details
                    <ChevronRight data-icon="inline-end" aria-hidden />
                </Button>
            ),
        },
    ]), []);

    if (isLoading) return <Loader />;

    return (
        <>
            <div className="mt-8 flex min-w-0 flex-col items-start gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <h3 className="mb-0 text-lg font-bold">Attendance Summary</h3>
                <span className="text-xs text-muted-foreground">
                    {summaries.length} {summaries.length === 1 ? 'employee' : 'employees'} · {workingDays} working {workingDays === 1 ? 'day' : 'days'}
                </span>
            </div>

            <DataTable
                caption="Attendance Summary"
                columns={columns as any}
                data={summaries}
                getRowId={(r: any) => String(r.employeeId ?? r.id)}
                stateKey="attendance.periodSummary"
                groupableColumns={false}
                searchPlaceholder="Search employees…"
                renderCard={(row) => (
                    <Card variant="panel" size="sm" className="min-w-0 gap-3">
                        <PersonCell
                            layout="card"
                            name={row.name}
                            code={row.code}
                            avatarUrl={row.avatar ?? undefined}
                        />
                        <div className="flex flex-wrap gap-2">
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">Present <CountCell value={row.present} tone="success" /></span>
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">Absent <CountCell value={row.absent} tone="danger" /></span>
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">Leave <CountCell value={row.leave} tone="warning" /></span>
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">Late <CountCell value={row.lateCheckins} tone="danger" /></span>
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">Early <CountCell value={row.earlyCheckouts} tone="warning" /></span>
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">Missing <CountCell value={row.checkoutMissing} tone="warning" /></span>
                        </div>
                        <p className="m-0 text-sm font-bold text-foreground">{formatWorkedMinutes(row.workedMinutes)}</p>
                        <Button
                            type="button"
                            variant="outline"
                            className="w-full"
                            onClick={() => setOpenEmployee(row.employeeId)}
                        >
                            Details
                            <ChevronRight data-icon="inline-end" aria-hidden />
                        </Button>
                    </Card>
                )}
            />

            <FormDialog
                open={!!openSummary}
                onOpenChange={(open) => { if (!open) setOpenEmployee(null); }}
                title={openSummary?.name || 'Attendance'}
                description={openSummary ? `${formatDateLong(range.start)} → ${formatDateLong(range.end)}` : undefined}
                icon={<Users aria-hidden />}
                size="xl"
            >
                {openSummary && <DayBreakdown summary={openSummary} />}
            </FormDialog>
        </>
    );
}

/** Day-by-day rows for one employee — the drill-in behind a summary row. */
function DayBreakdown({ summary }: { summary: EmployeePeriodSummary }) {
    if (!summary.days.length) {
        return (
            <p className="py-8 text-center text-sm text-muted-foreground">
                No attendance records in this period — {summary.absent} working {summary.absent === 1 ? 'day' : 'days'} unaccounted for.
            </p>
        );
    }

    return (
        <AutoGrid min={232}>
            {summary.days.map((day) => (
                <Card key={day.id} variant="panel" size="sm" className="flex min-w-0 flex-col gap-1.5">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-foreground">
                            {formatDateLong(day.date)}
                        </span>
                        <Badge variant="brand">{day.day}</Badge>
                    </div>
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                            {day.checkIn} → {day.checkOut}
                        </span>
                        <span className="text-xs font-semibold">
                            {day.duration}
                        </span>
                    </div>
                </Card>
            ))}
        </AutoGrid>
    );
}

export default PeriodAttendanceSummary;
