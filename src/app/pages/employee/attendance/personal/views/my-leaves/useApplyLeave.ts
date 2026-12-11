/**
 * useApplyLeave — orchestration hook for the redesigned (v4) Apply-Leave modal.
 *
 * Owns: balances, leave policy, approval chain (with resolved approver names),
 * the live allocation PREVIEW (frontend mirror engine), document upload, and submit.
 * Reuses existing utils/services — does NOT reimplement allocation or day-counting.
 *
 * Adapted from the design `integration/useApplyLeave.ts`:
 *  - `toUiTypes` maps OUR real `leavesSummary` keys (numberOfDays / leaveTaken / pendingDays /
 *    availableBalance / carriedForward) and resolves `leaveTypeId` by name from leave-options.
 *  - approval chain uses the self-readable endpoint (no employeeId arg).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { apiErrorMessage } from '@utils/apiError';
import { toast } from '@/ds/ui/sonner';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '@redux/store';
import {
    allocateLeave,
    expandChargeableDates,
    isWithinProbation,
    type AllocationResult,
    type TypeBalance,
    type HalfDayByDate,
} from '@utils/leaveAllocation';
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
} from '@services/employee';
import { fetchConfiguration, fetchLeaveOptions, fetchSalaryDataForDateRangeMonthly, fetchAllPublicHolidays, fetchCompanyOverview } from '@services/company';
import { setMonthlyApiData } from '@redux/slices/salaryData';
import { LEAVE_POLICY_KEY } from '@constants/configurations-key';
import { ServerAccrualWindow, accrualWindowAsOf, buildCumulativeInputs, fiscalStartYearOfDay } from '@utils/balanceProgressUtils';
import { resolveActiveOrgId } from '@utils/activeOrg';
import { useEventBus } from '@hooks/useEventBus';
import { useAttendanceRealtime } from '@hooks/useAttendanceRealtime';
import { EVENT_KEYS } from '@constants/eventKeys';

const DEFAULT_PRIORITY = ['Casual Leaves', 'Sick Leaves', 'Floater Leaves', 'Annual Leaves'];

/**
 * An API failure as an Error carrying the server's sentence (`apiErrorMessage`: `detail`, not the
 * status name in `message`). A non-HTTP error (thrown above with its own text) passes through.
 */
/** One toast per open (fixed id), naming what failed to load; the preview is advisory (LF-8). */
const warnPreviewDegraded = (missing: string[]) => {
    toast.warning(
        `Couldn't load ${missing.join(', ')}. The preview may not match what is booked; the final split is decided when you submit.`,
        { id: 'apply-leave-preview-degraded' },
    );
};

const asReadableError = (e: unknown, fallback: string): Error => {
    if (axios.isAxiosError(e)) return new Error(apiErrorMessage(e, fallback));
    return e instanceof Error ? e : new Error(fallback);
};

export interface SameDayPenaltyConfig {
    enabled: boolean;
    cutoffTime: string;
    penaltyType: 'halfDaySalaryDeduction' | 'halfPaidLeave' | 'fixedAmountDeduction';
    fixedDeductionAmount?: number;
    /** Day-magnitude of the two day-based penalties: 0.5 (half day) or 1 (full day). */
    penaltyDays?: number;
}

/** Brand-aligned colour per leave type (matches the v4 design). */
export function colorForType(name: string): string {
    const n = (name || '').toLowerCase();
    if (n.includes('unpaid')) return '#9aa0a6';
    if (n.includes('sick')) return '#C2606B';
    if (n.includes('floater')) return '#C98A2B';
    if (n.includes('matern')) return '#9B59B6';
    if (n.includes('annual') || n.includes('earned') || n.includes('privilege')) return '#3E8E6E';
    return '#2F5E8C'; // casual / default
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
    /**
     * Drives the probation gate ONLY. The accrual window is no longer derived from employment dates
     * here — it arrives resolved from the server (`accrualWindow`), because these two fields cannot
     * see a rejoin and reading them as the whole timeline zeroed a re-hired employee's allowance.
     */
    dateOfJoining?: string | Date | null;
    workingAndOffDays?: Record<string, string>;
    holidays?: string[];
}

export interface ApplyLeaveState {
    from: string | null;
    to: string | null;
    /** Legacy: the WHOLE (single-day) leave is a half-day. */
    isHalfDay: boolean;
    halfDaySession: 'AM' | 'PM' | null;
    /** Boundary halves on a multi-day leave — a half on the first / last working day of the range. */
    firstDayHalf?: 'AM' | 'PM' | null;
    lastDayHalf?: 'AM' | 'PM' | null;
    /** undefined => Auto allocation; otherwise a specific type name. */
    leaveTypeName?: string;
    leaveTypeId?: string;
    /** true after the user picks "Use other" in the Sick-confirm prompt. */
    excludeSick?: boolean;
    reason: string;
    files: File[];
}

/** Map OUR `leavesSummary` shape → UI types. leaveTypeId resolved via leave-options by name. */
function toUiTypes(leavesSummary: any, idByName: Map<string, string>): UiLeaveType[] {
    if (!leavesSummary) return [];
    const entries = Array.isArray(leavesSummary) ? leavesSummary : Object.values(leavesSummary);
    // Defence in depth: collapse any same-named duplicates (the backend already scopes to the
    // employee's branch, but a single row per leave type must hold here too — the allocation
    // engine matches balances by name, so duplicates would otherwise distort availability).
    const seen = new Set<string>();
    return entries.map((e: any) => {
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

    // lopPerDay is the salary module's authoritative per-day rate — single source of truth.
    // Fetched below on mount (if not already in Redux from a prior salary-page visit).
    const salaryApiData = useSelector((s: RootState) => s.salaryData?.monthlyApiData);
    const lopPerDay = useMemo(
        () => ((salaryApiData?.salaryData?.[0] as any)?.employeeCardDetails?.dailySalary as number | undefined) ?? 0,
        [salaryApiData],
    );

    const [types, setTypes] = useState<UiLeaveType[]>([]);
    const [priority, setPriority] = useState<string[]>(DEFAULT_PRIORITY);
    const [overflow, setOverflow] = useState<'spillToUnpaid' | 'block'>('spillToUnpaid');
    const [probation, setProbation] = useState({ enabled: false, durationDays: 90, allowUnpaid: true });
    // Cumulative monthly-pacing pool (paid, non-Maternal, non-Unpaid) — mirrors the BE pool in
    // leaveAllocationService so the live preview applies the same cap the server will book against.
    const [cumulativePool, setCumulativePool] = useState<{ totalPaidAllocated: number; carriedForwardPaid: number; usedPlusPendingPaid: number }>(
        { totalPaidAllocated: 0, carriedForwardPaid: 0, usedPlusPendingPaid: 0 },
    );
    /**
     * The employee's accrual window as the SERVER resolved it (rejoin history included), shipped in
     * the leave-balance response. Held rather than re-derived: the browser has never been given the
     * rejoin timeline, so a client-side window silently mis-read every re-hired employee as long
     * gone and spilled their paid leave to unpaid LOP. null → accrualWindowAsOf paces a full
     * Apr–Mar, which is the pre-window behaviour and never a narrower guess.
     */
    const [accrualWindow, setAccrualWindow] = useState<ServerAccrualWindow | null>(null);
    const [sameDayPenalty, setSameDayPenalty] = useState<SameDayPenaltyConfig | null>(null);
    /**
     * Is this employee still inside their probation window?
     *
     * Hoisted to one definition because it now drives BOTH the allocation preview (paid leave is
     * forced to Unpaid) and the display gate in ApplyLeave (paid-balance figures are withheld, since
     * advertising a balance that cannot be spent is what confuses new joiners). Two copies of this
     * predicate would eventually disagree and show a paid balance on a screen that books Unpaid.
     */
    const probationActive = useMemo(
        () => probation.enabled && isWithinProbation(dateOfJoining, probation.durationDays),
        [probation.enabled, probation.durationDays, dateOfJoining],
    );
    // This employee's existing leaves, fetched fresh on mount. Used ONLY to compute blocked
    // dates in the calendar — kept local (not dispatched to the shared leaves slice) so it
    // never overwrites the transformed data the My-Leaves table renders from.
    const [myLeaves, setMyLeaves] = useState<any[]>([]);
    // Public holidays fetched fresh on mount: `dates` for blocking/preview, `names` (ISO → e.g.
    // "Independence Day") for the calendar tooltip. Kept local so the modal is self-sufficient
    // and never depends on another screen having populated the shared attendanceStats slice.
    const [holidayInfo, setHolidayInfo] = useState<{ dates: string[]; names: Record<string, string>; colors: Record<string, string> }>({ dates: [], names: {}, colors: {} });
    const [chain, setChain] = useState<ApprovalChainLevel[]>([]);
    /**
     * Today's punch state for THIS employee — 'none' (not checked in), 'in' (checked in, still
     * open) or 'done' (checked in AND out). Drives the same-day leave gate in ApplyLeave: a day
     * already worked to completion cannot be taken as leave, and a day with an open check-in can
     * only honestly be a PM half-day.
     */
    const [todayPunch, setTodayPunch] = useState<'none' | 'in' | 'done'>('none');
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    /**
     * Bumped by refresh() to re-run the mount fetch. Needed because a SECOND leave applied without
     * closing the modal ("Apply Another") would otherwise be composed against the balances,
     * cumulative pool and blocked-date set captured before the first submit — i.e. stale figures
     * and a calendar that still shows the just-booked days as free.
     */
    const [nonce, setNonce] = useState(0);
    const [lopLoading, setLopLoading] = useState(false);
    const lastRefreshAt = useRef(0);
    /**
     * Re-pull everything this modal composes a request from.
     *
     * Coalesced on an 800ms window because the same logical change arrives twice: once explicitly
     * (the submit path calls this the moment the server acknowledges) and once over the socket
     * (`leaveRequests:updated`, which the backend broadcasts for that very request). Both paths are
     * wanted — the explicit call is deterministic even with a dead socket, the socket call also
     * catches changes made by an approver or another tab — but the fan-out behind them is nine
     * requests, so firing it twice for one event is exactly the N+1 the standing perf bar forbids.
     */
    const refresh = useCallback(() => {
        const now = Date.now();
        if (now - lastRefreshAt.current < 800) return;
        lastRefreshAt.current = now;
        setNonce((n) => n + 1);
    }, []);

    /** Derive today's punch state from the day's attendance rows. The LAST punch decides, so a
     *  lunch-break in/out pair followed by a fresh check-in still reads as 'in'. */
    const readPunch = useCallback(async () => {
        if (!employeeId) return;
        const n = new Date();
        const iso = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
        const res = await fetchEmpAttendanceStatistics(employeeId, iso, iso).catch(() => null);
        const rows: any[] = res?.data?.empAttendanceStatistics ?? [];
        const last = rows[rows.length - 1];
        setTodayPunch(!last?.checkIn ? 'none' : last?.checkOut ? 'done' : 'in');
    }, [employeeId]);

    /**
     * Realtime. The modal was the only surface in the leave ecosystem not listening to the bus that
     * every board beside it already uses (Balances, BalanceProgress, Leaves, the admin queue), so it
     * alone kept composing against whatever snapshot it captured when it opened.
     *
     * Two subscriptions, deliberately asymmetric in cost:
     *  • a leave change anywhere for this employee invalidates balances, the cumulative pool and the
     *    blocked-date set → full refresh (coalesced).
     *  • a punch (self check-out, biometric push, admin edit) only invalidates today's punch state →
     *    one tiny request, NOT the nine-call batch. Debounced 1.5s by useAttendanceRealtime, which
     *    already coalesces bursts.
     */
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
            // A refresh repaints in place — flipping `loading` would swap the success screen (or a
            // filled-in form) for a "Loading…" panel, which is the flicker this refetch exists to avoid.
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

                // LF-8: these inputs shape the preview; a failed fetch used to fall back silently
                // (default priority, no policy, no existing leave), previewing a split the server
                // would not book. Say so; the server still decides on submit.
                const missing = [
                    optRes === null && 'leave types',
                    policyRes === null && 'leave policy',
                    leavesRes === null && 'your existing leave',
                ].filter(Boolean) as string[];
                if (missing.length) warnPreviewDegraded(missing);

                const punchRows: any[] = attRes?.data?.empAttendanceStatistics ?? [];
                const lastPunch = punchRows[punchRows.length - 1];
                setTodayPunch(!lastPunch?.checkIn ? 'none' : lastPunch?.checkOut ? 'done' : 'in');

                // Keep fresh leaves local for blockedDates — do NOT dispatch to the shared
                // leaves slice (that holds transformed table data; raw rows would break it).
                setMyLeaves(leavesRes?.data?.leaves ?? []);

                // Public holidays, fetched fresh with their configured names. Resolved via the
                // active org id (same path the attendance overview uses). Kept local to this hook.
                // observedIn is intentionally omitted so we receive the SAME set the server charges
                // against (getPublicHolidaysByDateRange has no region filter). A region filter here
                // would drop holidays the backend still books, diverging the preview's chargeable
                // days from the actual booking. branchId keeps it to this employee's branch, as the
                // server does: another branch's holiday is a working day here.
                const companyId = resolveActiveOrgId(coRes?.data?.companyOverview) ?? '';
                if (companyId) {
                    fetchAllPublicHolidays(undefined, companyId, branchId)
                        .then((phRes: any) => {
                            if (!alive) return;
                            const list: any[] = phRes?.data?.publicHolidays ?? [];
                            const dates: string[] = [];
                            const names: Record<string, string> = {};
                            const colors: Record<string, string> = {};
                            list.forEach((h: any) => {
                                const iso = String(h?.date ?? '').slice(0, 10);
                                if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
                                dates.push(iso);
                                const nm = h?.holiday?.name ?? h?.name ?? '';
                                if (nm) names[iso] = String(nm);
                                const col = h?.colorCode ?? h?.holiday?.colorCode ?? '';
                                if (col) colors[iso] = String(col);
                            });
                            setHolidayInfo({ dates, names, colors });
                        })
                        .catch(() => { if (alive) warnPreviewDegraded(['holidays']); });
                }

                // name → leaveTypeId from leave options (leavesSummary has no id).
                const options = (optRes?.data?.leaveOptions ?? optRes?.leaveOptions ?? []) as any[];
                const nameToId = new Map<string, string>(
                    options.map((o: any) => [String(o.leaveType), String(o.id)]),
                );
                setTypes(toUiTypes(balRes?.data?.leavesSummary, nameToId));

                setAccrualWindow((balRes?.data?.accrualWindow as ServerAccrualWindow) ?? null);
                /**
                 * Cumulative pool — the SERVER's figures when it sends them.
                 *
                 * `cumulativeSummary` is produced by the same resolver the booking gate enforces
                 * with, so taking it verbatim is what guarantees the preview cannot promise days
                 * the server will refuse. It also knows two things `leavesSummary` cannot express:
                 * days already encashed (gone from the spendable pool) and paid leave taken under
                 * a PREVIOUS branch's leave type (spent, but scoped out of this employee's rows).
                 *
                 * The client derivation stays as the fallback for an older backend — it is close
                 * enough for the common single-branch case and strictly better than showing zero.
                 */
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
                setOverflow(cfg.cumulativeOverflow === 'block' ? 'block' : 'spillToUnpaid');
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
                              penaltyType: sp.penaltyType === 'halfPaidLeave' ? 'halfPaidLeave'
                                  : sp.penaltyType === 'fixedAmountDeduction' ? 'fixedAmountDeduction'
                                  : 'halfDaySalaryDeduction',
                              fixedDeductionAmount: Number(sp.fixedDeductionAmount) || 0,
                              penaltyDays: Number(sp.penaltyDays) === 1 ? 1 : 0.5,
                          }
                        : null,
                );

                // Resolve approverId → name/role from the employees list (shape-tolerant).
                const empList = (empRes?.data?.employees ?? empRes?.data ?? empRes ?? []) as any[];
                const byId = new Map((Array.isArray(empList) ? empList : []).map((e: any) => [e.id, e]));
                setChain(
                    chainRows.map((c) => {
                        const e: any = byId.get(c.approverId);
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
            // PIN cancelled or network error — lopPerDay stays 0, user can retry
        } finally {
            setLopLoading(false);
        }
    }, [employeeId, salaryApiData, lopLoading, dispatch]);

    const preview = useCallback(
        // `sandwichDates` are the interior off-days the BACKEND rule engine docks as Unpaid — the
        // caller fetches them from the sandwich preview endpoint (single source of truth). Empty
        // under the default rule set, so off-days follow normal payroll (strictly rule-driven).
        (
            s: ApplyLeaveState,
            sandwichDates: string[] = [],
            /**
             * The segments of the request currently being EDITED. Its days are still booked as
             * pending against `balances` and the cumulative pool, so re-allocating the same span
             * would find the type exhausted and spill those very days to Unpaid — the edit screen
             * would contradict the view screen for one unchanged leave. The backend has no such
             * problem (it deletes the group, THEN re-allocates), so the preview credits them back
             * to mirror it. Empty on apply.
             */
            creditBack: Array<{ leaveType: string; days: number; isPaid: boolean }> = [],
        ): AllocationResult | null => {
            if (!s.from || !s.to) return null;
            const chargeableDates = expandChargeableDates(s.from, s.to, workingAndOffDays ?? {}, holidaySet);
            if (chargeableDates.length === 0) return null;
            // Build the half-day map over the chargeable working days — legacy single-day half OR
            // boundary halves (first/last working day of a range). Mirrors backend buildHalfDayByDate.
            const isSingleDay = s.from === s.to;
            const halfDayByDate: HalfDayByDate = {};
            if (isSingleDay) {
                if (s.isHalfDay && s.halfDaySession) halfDayByDate[chargeableDates[0]] = s.halfDaySession;
            } else {
                // A boundary half applies only when the range boundary is a working day (matches the
                // backend buildHalfDayByDate gate) — otherwise it would relocate onto an interior day.
                if (s.firstDayHalf && chargeableDates[0] === s.from) halfDayByDate[chargeableDates[0]] = s.firstDayHalf;
                if (s.lastDayHalf && chargeableDates[chargeableDates.length - 1] === s.to) halfDayByDate[chargeableDates[chargeableDates.length - 1]] = s.lastDayHalf;
            }
            const anyHalf = Object.keys(halfDayByDate).length > 0;
            // Credit the edited request back to the pools it currently occupies.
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
            // A leave with any half-day date books no interior sandwich rows (Model B) and a half day
            // can't itself sandwich, so disable the sandwich preview when any half is present.
            const effectiveSandwich = anyHalf ? [] : sandwichDates;
            // Accrual window as of dateTo — mirrors the BE (leaveAllocationService.resolveLeaveContext
            // resolves the same window with asOf = dateTo) so the preview applies the SAME cumulative
            // cap the server books against. WHICH months count was decided server-side and arrived in
            // `accrualWindow`; only "how many have begun by dateTo" is re-measured here.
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
                    // Same credit-back as the per-type balances: the edited request's paid days are
                    // already inside usedPlusPendingPaid, and double-counting them would fire the
                    // cumulative cap against a leave that is merely being re-saved.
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
        async (s: ApplyLeaveState) => {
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
                    halfDaySession: isHalfDayValid ? (s.halfDaySession ?? 'AM') : undefined,
                    ...(firstDayHalf ? { firstDayHalf } : {}),
                    ...(lastDayHalf ? { lastDayHalf } : {}),
                    autoAllocate,
                    ...(autoAllocate ? {} : { leaveTypeId: s.leaveTypeId }),
                    ...(documents.length ? { documents } : {}),
                    status: 0,
                } as any;
                const res = await createEmployeeLeaveRequest(payload);
                if (res?.hasError) throw new Error(res?.detail || res?.message || 'Failed to apply for leave');
                return res?.data; // { requestGroupId, segments, paidDays, unpaidDays, notes, totalDays }
            } catch (e: unknown) {
                throw asReadableError(e, 'Failed to apply for leave');
            } finally {
                setSubmitting(false);
            }
        },
        [employeeId],
    );

    // Edit an existing request. `id` is a LeaveTracker segment id; the backend PUT is group-aware
    // and re-allocates the whole request. Same payload shape as create.
    const update = useCallback(
        async (id: string, s: ApplyLeaveState) => {
            setSubmitting(true);
            try {
                let documents: LeaveDocument[] = [];
                if (s.files.length) documents = await uploadLeaveDocuments(s.files, employeeId);
                const autoAllocate = !s.leaveTypeId;
                const isSingleDay = s.from === s.to;
                const isHalfDayValid = isSingleDay && s.isHalfDay && !!s.halfDaySession;
                // NOTE: the PUT handler rejects `employeeId` and `status` as restricted fields — the
                // owner is derived from the existing leave record, and status is never changed on
                // edit. Sending either throws BadRequestError, so the update payload omits both
                // (unlike the create payload). Admin-on-behalf edits are scoped by the record's id.
                const payload = {
                    dateFrom: s.from!,
                    dateTo: s.to!,
                    reason: s.reason || undefined,
                    isHalfDay: isHalfDayValid,
                    halfDaySession: isHalfDayValid ? (s.halfDaySession ?? 'AM') : undefined,
                    // Send the boundary markers EXPLICITLY (null when off) on a multi-day edit so the
                    // backend uses them as-is (turning a boundary half off actually clears it) instead
                    // of falling back to the previously-stored halves.
                    ...(isSingleDay ? {} : { firstDayHalf: s.firstDayHalf ?? null, lastDayHalf: s.lastDayHalf ?? null }),
                    autoAllocate,
                    ...(autoAllocate ? {} : { leaveTypeId: s.leaveTypeId }),
                    ...(documents.length ? { documents } : {}),
                } as any;
                const res = await updateEmployeeRequestById(id, payload);
                if (res?.hasError) throw new Error(res?.detail || res?.message || 'Failed to update leave');
                return res?.data;
            } catch (e: unknown) {
                // LF-6: the edit showed axios' "Request failed with status code 400".
                throw asReadableError(e, 'Failed to update leave');
            } finally {
                setSubmitting(false);
            }
        },
        [employeeId],
    );

    /**
     * Live approval status for a submitted request. `requestId` is the requestGroupId
     * (auto-allocated) or the LeaveTracker id (manual). Returns null when no workflow
     * instance exists (no chain configured) so the UI falls back to the static preview.
     */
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
