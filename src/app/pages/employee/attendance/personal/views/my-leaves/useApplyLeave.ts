import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { useSelector, useDispatch } from 'react-redux';

import { apiErrorMessage } from '@/utils/apiError';
import { toast } from '@/ds/ui/sonner';
import { RootState } from '@/redux/store';
import {
  allocateLeave, type AllocationResult, expandChargeableDates, type HalfDayByDate, isWithinProbation, LeaveOverflow, type TypeBalance,
} from '@/utils/leaveAllocation';
import {
    createEmployeeLeaveRequest,
    updateEmployeeRequestById,
    fetchEmployeeLeaveBalance,
    fetchEmployeeLeaves,
    fetchEmpAttendanceStatistics,
    fetchAllEmployees,
    uploadLeaveDocuments,
    fetchLeaveApprovalChain,
    fetchLeaveApprovalStatus,
    type LeaveDocument,
    type ApprovalChainLevel,
    type LeaveApprovalStatus,
} from '@/services/employee';
import { fetchConfiguration, fetchLeaveOptions, fetchSalaryDataForDateRangeMonthly, fetchAllPublicHolidays, fetchCompanyOverview } from '@/services/company';
import { setMonthlyApiData } from '@/redux/slices/salaryData';
import { LEAVE_POLICY_KEY } from '@/constants/configurations-key';
import { ServerAccrualWindow, accrualWindowAsOf, buildCumulativeInputs, fiscalStartYearOfDay } from '@/utils/balanceProgressUtils';
import { resolveActiveOrgId } from '@/utils/activeOrg';
import { useEventBus } from '@/hooks/useEventBus';
import { useAttendanceRealtime } from '@/hooks/useAttendanceRealtime';
import { EVENT_KEYS } from '@/constants/eventKeys';
import { HalfDaySession } from '@/models/employee';

const DEFAULT_PRIORITY = ['Casual Leaves', 'Sick Leaves', 'Floater Leaves', 'Annual Leaves'];

/** One toast per open, naming what failed to load. */
const warnPreviewDegraded = (missing: string[]) => {
    toast.warning(
        `Couldn't load ${missing.join(', ')}. The preview may not match what is booked; the final split is decided when you submit.`,
        { id: 'apply-leave-preview-degraded' },
    );
};

/** Keeps the server's own sentence; an error without a response passes through. */
const asReadableError = (e: unknown, fallback: string): Error => {
    if (axios.isAxiosError(e)) return new Error(apiErrorMessage(e, fallback));
    return e instanceof Error ? e : new Error(fallback);
};

export enum TodayPunch {
    NONE = 'none',
    IN = 'in',
    DONE = 'done',
}

export enum LatePenalty {
    HALF_DAY_SALARY = 'halfDaySalaryDeduction',
    HALF_PAID_LEAVE = 'halfPaidLeave',
    FIXED_AMOUNT = 'fixedAmountDeduction',
}

export interface SameDayPenaltyConfig {
    enabled: boolean;
    cutoffTime: string;
    penaltyType: LatePenalty;
    fixedDeductionAmount?: number;
    penaltyDays?: number;
}

export function colorForType(name: string): string {
    const n = (name || '').toLowerCase();
    if (n.includes('unpaid')) return '#9aa0a6';
    if (n.includes('sick')) return '#C2606B';
    if (n.includes('floater')) return '#C98A2B';
    if (n.includes('matern')) return '#9B59B6';
    if (n.includes('annual') || n.includes('earned') || n.includes('privilege')) return '#3E8E6E';
    return '#2F5E8C';
}

export interface UiLeaveType {
    leaveTypeId?: string;
    leaveType: string;
    available: number;
    total?: number;
    isPaid: boolean;
    color: string;
}

export interface UseApplyLeaveArgs {
    employeeId: string;
    branchId?: string;
    /** For the probation rule only; the accrual window comes from the server. */
    dateOfJoining?: string | Date | null;
    workingAndOffDays?: Record<string, string>;
    holidays?: string[];
}

export interface ApplyLeaveState {
    from: string | null;
    to: string | null;
    /** The whole single-day leave is a half day. */
    isHalfDay: boolean;
    halfDaySession: HalfDaySession | null;
    /** Half days at the ends of a range. */
    firstDayHalf?: HalfDaySession | null;
    lastDayHalf?: HalfDaySession | null;
    /** Left out for automatic allocation. */
    leaveTypeName?: string;
    leaveTypeId?: string;
    /** Set by "Use other" in the sick-leave prompt. */
    excludeSick?: boolean;
    reason: string;
    files: File[];
}

/** Older servers use the second or third name of a field. */
interface LeaveSummaryRow {
    leaveType?: string;
    type?: string;
    name?: string;
    numberOfDays?: number;
    allocated?: number;
    carriedForward?: number;
    availableBalance?: number | null;
    available?: number | null;
    leaveTaken?: number;
    used?: number;
    pendingDays?: number;
    pending?: number;
    isPaid?: boolean;
}

/** A leave as the server sends it. */
export interface RawLeave {
    dateFrom?: string;
    dateTo?: string;
    fromDate?: string;
    toDate?: string;
    status?: number | string;
    leaveStatus?: number;
}

interface PunchRow {
    checkIn?: string | null;
    checkOut?: string | null;
}

interface HolidayRow {
    date?: string;
    name?: string;
    holiday?: { name?: string } | null;
}

interface ApproverRow {
    id: string;
    firstName?: string;
    lastName?: string;
    users?: { firstName?: string; lastName?: string } | null;
    designations?: { role?: string } | null;
    designation?: string;
    role?: string;
    avatar?: string | null;
}

/** The booked leave. */
export interface LeaveResult {
    id?: string;
    requestGroupId?: string;
    segments?: { leaveType: string; days: number }[];
    unpaidDays?: number;
}

interface ProbationPolicy {
    enabled: boolean;
    durationDays: number;
    allowUnpaid: boolean;
}

function toUiTypes(
    leavesSummary: LeaveSummaryRow[] | Record<string, LeaveSummaryRow> | null | undefined,
    idByName: Map<string, string>,
): UiLeaveType[] {
    if (!leavesSummary) return [];
    const entries = Array.isArray(leavesSummary) ? leavesSummary : Object.values(leavesSummary);
    // One row per leave type: the allocation matches by name, so a duplicate would distort the balance.
    const seen = new Set<string>();
    return entries.map((e) => {
        const leaveType = e.leaveType ?? e.type ?? e.name ?? '';
        const allocated = Number(e.numberOfDays ?? e.allocated ?? 0);
        const carried = Number(e.carriedForward ?? 0);
        const available =
            e.availableBalance != null
                ? Number(e.availableBalance)
                : e.available != null
                  ? Number(e.available)
                  : allocated + carried - Number(e.leaveTaken ?? e.used ?? 0) - Number(e.pendingDays ?? e.pending ?? 0);
        const isPaid = e.isPaid !== false && !String(leaveType).toLowerCase().includes('unpaid');
        return {
            leaveTypeId: idByName.get(String(leaveType)),
            leaveType,
            available: Math.max(0, available),
            total: allocated + carried,
            isPaid,
            color: colorForType(leaveType),
        };
    }).filter((t) => {
        const key = String(t.leaveType);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

export function useApplyLeave(args: UseApplyLeaveArgs) {
    const { employeeId, branchId, dateOfJoining, workingAndOffDays, holidays } = args;

    const dispatch = useDispatch();

    const salaryApiData = useSelector((s: RootState) => s.salaryData?.monthlyApiData);
    const lopPerDay = useMemo(
        () => (salaryApiData?.salaryData?.[0] as { employeeCardDetails?: { dailySalary?: number } } | undefined)?.employeeCardDetails?.dailySalary ?? 0,
        [salaryApiData],
    );

    const [types, setTypes] = useState<UiLeaveType[]>([]);
    const [priority, setPriority] = useState<string[]>(DEFAULT_PRIORITY);
    const [overflow, setOverflow] = useState<LeaveOverflow>(LeaveOverflow.SPILL_TO_UNPAID);
    const [probation, setProbation] = useState<ProbationPolicy>({ enabled: false, durationDays: 90, allowUnpaid: true });
    const [cumulativePool, setCumulativePool] = useState<{ totalPaidAllocated: number; carriedForwardPaid: number; usedPlusPendingPaid: number }>(
        { totalPaidAllocated: 0, carriedForwardPaid: 0, usedPlusPendingPaid: 0 },
    );
    // Resolved by the server, which knows about rejoins. Never derive it here.
    const [accrualWindow, setAccrualWindow] = useState<ServerAccrualWindow | null>(null);
    const [sameDayPenalty, setSameDayPenalty] = useState<SameDayPenaltyConfig | null>(null);
    const probationActive = useMemo(
        () => probation.enabled && isWithinProbation(dateOfJoining, probation.durationDays),
        [probation.enabled, probation.durationDays, dateOfJoining],
    );
    // Raw rows, for the blocked dates only. The shared leaves slice holds transformed rows, so never dispatch these to it.
    const [myLeaves, setMyLeaves] = useState<RawLeave[]>([]);
    const [holidayInfo, setHolidayInfo] = useState<{ dates: string[]; names: Record<string, string> }>({ dates: [], names: {} });
    const [chain, setChain] = useState<ApprovalChainLevel[]>([]);
    const [todayPunch, setTodayPunch] = useState<TodayPunch>(TodayPunch.NONE);
    const [loading, setLoading] = useState<boolean>(true);
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [nonce, setNonce] = useState<number>(0);
    const [lopLoading, setLopLoading] = useState<boolean>(false);
    const lastRefreshAt = useRef(0);
    // The same change arrives twice, from the submit and from the socket: 800 ms joins them.
    const refresh = useCallback(() => {
        const now = Date.now();
        if (now - lastRefreshAt.current < 800) return;
        lastRefreshAt.current = now;
        setNonce((n) => n + 1);
    }, []);

    // The last punch decides, so a check-in after lunch still reads as "in".
    const readPunch = useCallback(async () => {
        if (!employeeId) return;
        const n = new Date();
        const iso = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
        const res = await fetchEmpAttendanceStatistics(employeeId, iso, iso).catch(() => null);
        const rows: PunchRow[] = res?.data?.empAttendanceStatistics ?? [];
        const last = rows[rows.length - 1];
        setTodayPunch(!last?.checkIn ? TodayPunch.NONE : last?.checkOut ? TodayPunch.DONE : TodayPunch.IN);
    }, [employeeId]);

    useEventBus(EVENT_KEYS.leaveRequestUpdated, () => refresh());
    useAttendanceRealtime(() => { readPunch(); });

    const holidaySet = useMemo(() => new Set([...(holidays ?? []), ...holidayInfo.dates]), [holidays, holidayInfo]);
    const balances: TypeBalance[] = useMemo(
        () => types.map((t) => ({ leaveType: t.leaveType, available: t.available, isPaid: t.isPaid })),
        [types],
    );
    const idByName = useMemo(() => new Map(types.map((t) => [t.leaveType, t.leaveTypeId ?? ''])), [types]);

    useEffect(() => {
        let alive = true;
        (async () => {
            // A refresh keeps the form or the success screen on screen.
            if (!nonce) setLoading(true);
            try {
                const now = new Date();
                const y = now.getFullYear(), mo = String(now.getMonth() + 1).padStart(2, '0');

                const todayIso = `${y}-${mo}-${String(now.getDate()).padStart(2, '0')}`;

                const [balRes, optRes, policyRes, chainRows, empRes, leavesRes, coRes, attRes] = await Promise.all([
                    fetchEmployeeLeaveBalance(employeeId),
                    fetchLeaveOptions(branchId).catch(() => null),
                    fetchConfiguration(LEAVE_POLICY_KEY).catch(() => null),
                    fetchLeaveApprovalChain().catch(() => [] as ApprovalChainLevel[]),
                    fetchAllEmployees(true).catch(() => null),
                    fetchEmployeeLeaves(employeeId).catch(() => null),
                    fetchCompanyOverview().catch(() => null),
                    fetchEmpAttendanceStatistics(employeeId, todayIso, todayIso).catch(() => null),
                ]);
                if (!alive) return;

                // Say what failed: without these the preview can differ from what the server books.
                const missing = [
                    optRes === null && 'leave types',
                    policyRes === null && 'leave policy',
                    leavesRes === null && 'your existing leave',
                ].filter(Boolean) as string[];
                if (missing.length) warnPreviewDegraded(missing);

                const punchRows: PunchRow[] = attRes?.data?.empAttendanceStatistics ?? [];
                const lastPunch = punchRows[punchRows.length - 1];
                setTodayPunch(!lastPunch?.checkIn ? TodayPunch.NONE : lastPunch?.checkOut ? TodayPunch.DONE : TodayPunch.IN);

                setMyLeaves(leavesRes?.data?.leaves ?? []);

                // `observedIn` is left out on purpose: the server books against the unfiltered holidays of the branch.
                const companyId = resolveActiveOrgId(coRes?.data?.companyOverview) ?? '';
                if (companyId) {
                    fetchAllPublicHolidays(undefined, companyId, branchId)
                        .then((phRes) => {
                            if (!alive) return;
                            const list: HolidayRow[] = phRes?.data?.publicHolidays ?? [];
                            const dates: string[] = [];
                            const names: Record<string, string> = {};
                            list.forEach((h) => {
                                const iso = String(h?.date ?? '').slice(0, 10);
                                if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
                                dates.push(iso);
                                const nm = h?.holiday?.name ?? h?.name ?? '';
                                if (nm) names[iso] = String(nm);
                            });
                            setHolidayInfo({ dates, names });
                        })
                        .catch(() => { if (alive) warnPreviewDegraded(['holidays']); });
                }

                const options: { id: string; leaveType: string }[] = optRes?.data?.leaveOptions ?? optRes?.leaveOptions ?? [];
                const nameToId = new Map<string, string>(
                    options.map((o) => [String(o.leaveType), String(o.id)]),
                );
                setTypes(toUiTypes(balRes?.data?.leavesSummary, nameToId));

                setAccrualWindow((balRes?.data?.accrualWindow as ServerAccrualWindow) ?? null);
                // The server's own figures include encashed days and leave taken at an earlier branch. Older servers don't send them.
                const serverCum = balRes?.data?.cumulativeSummary;
                if (serverCum && Number.isFinite(Number(serverCum.totalPaidAllocated))) {
                    setCumulativePool({
                        totalPaidAllocated: Number(serverCum.totalPaidAllocated) || 0,
                        carriedForwardPaid: Number(serverCum.carriedForwardPaid) || 0,
                        usedPlusPendingPaid: Number(serverCum.used) || 0,
                    });
                } else {
                    const cum = buildCumulativeInputs(balRes?.data?.leavesSummary ?? []);
                    setCumulativePool({
                        totalPaidAllocated: cum.totalNonMaternalPaidAllocated,
                        carriedForwardPaid: 0,
                        usedPlusPendingPaid: Object.values(cum.takenIncludingPendingByType).reduce(
                            (s: number, v) => s + (Number(v) || 0),
                            0,
                        ),
                    });
                }

                const cfgRaw = policyRes?.data?.configuration?.configuration ?? policyRes?.data?.configuration;
                const cfg = typeof cfgRaw === 'string' ? JSON.parse(cfgRaw) : cfgRaw ?? {};
                setPriority(
                    Array.isArray(cfg.allocationPriority) && cfg.allocationPriority.length
                        ? cfg.allocationPriority.map(String)
                        : DEFAULT_PRIORITY,
                );
                setOverflow(cfg.cumulativeOverflow === 'block' ? LeaveOverflow.BLOCK : LeaveOverflow.SPILL_TO_UNPAID);
                setProbation({
                    enabled: !!cfg?.probation?.enabled,
                    durationDays: Number(cfg?.probation?.durationDays) || 90,
                    allowUnpaid: cfg?.probation?.allowUnpaidDuringProbation !== false,
                });
                const sp = cfg?.sameDayPenalty ?? {};
                setSameDayPenalty(
                    sp.enabled
                        ? {
                              enabled: true,
                              cutoffTime: sp.cutoffTime ?? '12:00',
                              penaltyType: sp.penaltyType === 'halfPaidLeave' ? LatePenalty.HALF_PAID_LEAVE
                                  : sp.penaltyType === 'fixedAmountDeduction' ? LatePenalty.FIXED_AMOUNT
                                  : LatePenalty.HALF_DAY_SALARY,
                              fixedDeductionAmount: Number(sp.fixedDeductionAmount) || 0,
                              penaltyDays: Number(sp.penaltyDays) === 1 ? 1 : 0.5,
                          }
                        : null,
                );

                const empList: unknown = empRes?.data?.employees ?? empRes?.data ?? empRes;
                const byId = new Map((Array.isArray(empList) ? (empList as ApproverRow[]) : []).map((e) => [e.id, e]));
                setChain(
                    chainRows.map((c) => {
                        const e = byId.get(c.approverId);
                        const name = e
                            ? `${e.users?.firstName ?? e.firstName ?? ''} ${e.users?.lastName ?? e.lastName ?? ''}`.trim()
                            : undefined;
                        const role = e?.designations?.role ?? e?.designation ?? e?.role ?? undefined;
                        return { ...c, approverName: name || c.approverId, approverRole: role, approverAvatar: e?.avatar ?? null };
                    }),
                );
            } finally {
                if (alive) setLoading(false);
            }
        })();
        return () => {
            alive = false;
        };
    }, [employeeId, branchId, nonce]);

    const loadLopEstimate = useCallback(async () => {
        if (salaryApiData || lopLoading) return;
        setLopLoading(true);
        const now = new Date();
        const y = now.getFullYear(), mo = String(now.getMonth() + 1).padStart(2, '0');
        const startDate = `${y}-${mo}-01`;
        const endDate = `${y}-${mo}-${String(new Date(y, now.getMonth() + 1, 0).getDate()).padStart(2, '0')}`;
        try {
            const salRes = await fetchSalaryDataForDateRangeMonthly({ employeeId, startDate, endDate });
            if (salRes?.message) dispatch(setMonthlyApiData(salRes.message));
        } catch {
            // PIN cancelled or network error: the rate stays 0.
        } finally {
            setLopLoading(false);
        }
    }, [employeeId, salaryApiData, lopLoading, dispatch]);

    const preview = useCallback(
        (
            s: ApplyLeaveState,
            sandwichDates: string[] = [],
            /** The days of the request being edited, which are still booked. Empty when applying. */
            creditBack: Array<{ leaveType: string; days: number; isPaid: boolean }> = [],
        ): AllocationResult | null => {
            if (!s.from || !s.to) return null;
            const chargeableDates = expandChargeableDates(s.from, s.to, workingAndOffDays ?? {}, holidaySet);
            if (chargeableDates.length === 0) return null;
            const isSingleDay = s.from === s.to;
            const halfDayByDate: HalfDayByDate = {};
            if (isSingleDay) {
                if (s.isHalfDay && s.halfDaySession) halfDayByDate[chargeableDates[0]] = s.halfDaySession;
            } else {
                // Only when the edge of the range is a working day, as on the server.
                if (s.firstDayHalf && chargeableDates[0] === s.from) halfDayByDate[chargeableDates[0]] = s.firstDayHalf;
                if (s.lastDayHalf && chargeableDates[chargeableDates.length - 1] === s.to) halfDayByDate[chargeableDates[chargeableDates.length - 1]] = s.lastDayHalf;
            }
            const anyHalf = Object.keys(halfDayByDate).length > 0;
            const creditByType = new Map<string, number>();
            let creditPaidDays = 0;
            for (const c of creditBack) {
                if (!c.leaveType) continue;
                creditByType.set(c.leaveType, (creditByType.get(c.leaveType) ?? 0) + (c.days || 0));
                if (c.isPaid) creditPaidDays += c.days || 0;
            }
            const effectiveBalances = creditByType.size
                ? balances.map((b) =>
                      creditByType.has(b.leaveType)
                          ? { ...b, available: b.available + (creditByType.get(b.leaveType) ?? 0) }
                          : b,
                  )
                : balances;
            const order = s.leaveTypeName
                ? [s.leaveTypeName]
                : priority.filter((t) => !(s.excludeSick && /sick/i.test(t)));
            // A leave with a half day never sandwiches.
            const effectiveSandwich = anyHalf ? [] : sandwichDates;
            // As of the leave's last day, as on the server.
            const accrual = accrualWindowAsOf(accrualWindow, fiscalStartYearOfDay(s.to), s.to);
            return allocateLeave({
                chargeableDates,
                sandwichDates: effectiveSandwich,
                balances: effectiveBalances,
                priorityOrder: order,
                probationActive,
                probationAllowUnpaid: probation.allowUnpaid,
                unit: 1,
                halfDayByDate,
                cumulative: {
                    totalPaidAllocated: cumulativePool.totalPaidAllocated,
                    carriedForwardPaid: cumulativePool.carriedForwardPaid,
                    // The edited request's paid days are already in this count.
                    usedPlusPendingPaid: Math.max(0, cumulativePool.usedPlusPendingPaid - creditPaidDays),
                    elapsedMonths: accrual.elapsedMonths,
                    eligibleMonths: accrual.eligibleMonths,
                    fiscalMonthIndex: accrual.fiscalMonthIndex,
                    overflow,
                },
            });
        },
        [balances, priority, probation, probationActive, accrualWindow, workingAndOffDays, holidaySet, cumulativePool, overflow],
    );

    const submit = useCallback(
        async (s: ApplyLeaveState): Promise<LeaveResult | undefined> => {
            setSubmitting(true);
            try {
                let documents: LeaveDocument[] = [];
                if (s.files.length) documents = await uploadLeaveDocuments(s.files, employeeId);
                const autoAllocate = !s.leaveTypeId;
                const isSingleDay = s.from === s.to;
                const isHalfDayValid = isSingleDay && s.isHalfDay && !!s.halfDaySession;
                const firstDayHalf = !isSingleDay ? (s.firstDayHalf ?? undefined) : undefined;
                const lastDayHalf = !isSingleDay ? (s.lastDayHalf ?? undefined) : undefined;
                const payload = {
                    employeeId,
                    dateFrom: s.from!,
                    dateTo: s.to!,
                    reason: s.reason || undefined,
                    isHalfDay: isHalfDayValid,
                    halfDaySession: isHalfDayValid ? (s.halfDaySession ?? HalfDaySession.AM) : undefined,
                    ...(firstDayHalf ? { firstDayHalf } : {}),
                    ...(lastDayHalf ? { lastDayHalf } : {}),
                    autoAllocate,
                    ...(autoAllocate ? {} : { leaveTypeId: s.leaveTypeId }),
                    ...(documents.length ? { documents } : {}),
                    status: 0,
                };
                const res = await createEmployeeLeaveRequest(payload);
                if (res?.hasError) throw new Error(res?.detail || res?.message || 'Failed to apply for leave');
                return res?.data;
            } catch (e: unknown) {
                throw asReadableError(e, 'Failed to apply for leave');
            } finally {
                setSubmitting(false);
            }
        },
        [employeeId],
    );

    const update = useCallback(
        async (id: string, s: ApplyLeaveState): Promise<LeaveResult | undefined> => {
            setSubmitting(true);
            try {
                let documents: LeaveDocument[] = [];
                if (s.files.length) documents = await uploadLeaveDocuments(s.files, employeeId);
                const autoAllocate = !s.leaveTypeId;
                const isSingleDay = s.from === s.to;
                const isHalfDayValid = isSingleDay && s.isHalfDay && !!s.halfDaySession;
                // The server rejects `employeeId` and `status` on an edit.
                const payload = {
                    dateFrom: s.from!,
                    dateTo: s.to!,
                    reason: s.reason || undefined,
                    isHalfDay: isHalfDayValid,
                    halfDaySession: isHalfDayValid ? (s.halfDaySession ?? HalfDaySession.AM) : undefined,
                    // Sent even when null, so turning a half day off clears the stored one.
                    ...(isSingleDay ? {} : { firstDayHalf: s.firstDayHalf ?? null, lastDayHalf: s.lastDayHalf ?? null }),
                    autoAllocate,
                    ...(autoAllocate ? {} : { leaveTypeId: s.leaveTypeId }),
                    ...(documents.length ? { documents } : {}),
                };
                const res = await updateEmployeeRequestById(id, payload);
                if (res?.hasError) throw new Error(res?.detail || res?.message || 'Failed to update leave');
                return res?.data;
            } catch (e: unknown) {
                throw asReadableError(e, 'Failed to update leave');
            } finally {
                setSubmitting(false);
            }
        },
        [employeeId],
    );

    /** `requestId` is the requestGroupId, or the LeaveTracker id of a manual request. Null when there is no approval chain. */
    const fetchStatus = useCallback(
        async (requestId: string): Promise<LeaveApprovalStatus | null> => {
            if (!requestId) return null;
            try {
                return await fetchLeaveApprovalStatus(requestId);
            } catch {
                return null;
            }
        },
        [],
    );

    return { loading, submitting, refresh, loadLopEstimate, lopLoading, todayPunch, types, balances, priority, overflow, probation, probationActive, chain, myLeaves, holidayInfo, preview, submit, update, fetchStatus, lopPerDay, sameDayPenalty, accrualWindow, totalPaidAllocated: cumulativePool.totalPaidAllocated, carriedForwardPaid: cumulativePool.carriedForwardPaid, usedPaidLeaves: cumulativePool.usedPlusPendingPaid };
}
