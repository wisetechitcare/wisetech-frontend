/**
 * ApplyLeave.tsx — pixel-perfect match to Apply Leave (standalone-src).dc.html
 *
 * Visual deltas from the previous version:
 *  - Plus Jakarta Sans loaded + applied to all headings / big numbers
 *  - Right-rail heading: "LEAVE SUMMARY" (matches design)
 *  - Allocation title: "How this applies"
 *  - Financial card: big numbers with PJK, correct green/red coloring
 *  - LOP ack: custom styled button-checkbox (not native <input>)
 *  - Approval chain: initials avatar + ring shadow on first level
 *  - Sandbox note in dates card (when sandwich days > 0)
 *  - Fiscal year hint in header subtitle
 *  - No recap text above submit button (matches design)
 *  - Full 8-state calendar legend
 *  - Per-type solid tint bands + unpaid hatch + inset border rings
 */
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '@redux/store';
import { useApplyLeave, type ApplyLeaveState } from './useApplyLeave';
import { fetchSandwichPreview } from '@services/sandwichRule';
import { getSocket } from '@utils/socketClient';
import { parseWorkingDays } from '@utils/workingDays';
import { formatCurrencyDecimal, getCurrencyLocale, currencyPrefix } from '@utils/currency';
import { rgba, tintOf, borderOf, resolveLeaveTypeColor } from '@utils/leaveTypeColors';
import { accrualWindowAsOf, fiscalStartYearOfDay, poolAllowanceTillNow } from '@utils/balanceProgressUtils';
import ApprovalStatusTracker from '@pages/approvals/ApprovalStatusTracker';
import { pressableProps } from '@app/modules/common/components/ui/a11y';
// Shared tokens + primitives — ONE definition, also used by the extracted sub-components.
import {
    ACCENT, AMBER, RED, RED_DARK, GREEN, PJK, DAY_NAMES,
    pad, isoOf, expandRange, navBtnSt, errBoxOf, LockGlyph, Toggle, DRow,
} from './apply-leave/tokens';
import LeaveCalendar from './apply-leave/LeaveCalendar';
import { useLeavePalette, type LeavePalette } from './apply-leave/theme';
import type { CSSProperties } from 'react';
import { Button } from '@/ds/ui/button';
import { Item } from '@/ds/ui/item';
import { SmartAvatar } from '@/ds/ui/smart-avatar';
import { WtCloseButton } from '@app/modules/common/components/ui/tw/WtCloseButton';

/** Remove-row actions: the kit's tinted icon button in the danger tone. */
const DANGER_TINT = { '--tint': 'var(--cta-danger)' } as CSSProperties;

const BLANK: ApplyLeaveState = {
    from: null, to: null, isHalfDay: false, halfDaySession: null, firstDayHalf: null, lastDayHalf: null,
    leaveTypeId: undefined, leaveTypeName: undefined, excludeSick: false, reason: '', files: [],
};

/** Stable empty lookup — see the holidayNames/holidayColors note below. */
const EMPTY_MAP: Record<string, string> = {};

/** Unpaid/LOP accent for the financial card. The edge holds in both themes; the fill is tinted
 *  from RED in dark so it reads as an accent surface rather than a light box glaring on a dark one. */
const UNPAID_EDGE = '#eccdd2';
const UNPAID_TINT = (P: { dark: boolean }) => (P.dark ? 'rgba(166,70,82,.16)' : '#fbeef0');

/** Clear every half-day marker — used whenever the selected range changes. */
const HALF_RESET: Partial<ApplyLeaveState> = { isHalfDay: false, halfDaySession: null, firstDayHalf: null, lastDayHalf: null };

// ── Pure helpers ──────────────────────────────────────────────────────────────
const fmt       = (iso?: string | null) => iso ? new Date(String(iso).slice(0, 10) + 'T00:00:00').toLocaleString('en-US', { month: 'short', day: 'numeric' }) : '—';
const daysLabel = (n: number) => n === 1 ? '1 day' : `${n} days`;

// Calendar colour system — the SINGLE source of truth lives in utils/leaveTypeColors.
// rgba / tintOf / borderOf are imported; colorOf (below) delegates to resolveLeaveTypeColor.

function useIsMobile(bp = 768) {
    const [m, setM] = useState(() => typeof window !== 'undefined' ? window.innerWidth < bp : false);
    useEffect(() => { const f = () => setM(window.innerWidth < bp); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, [bp]);
    return m;
}

const fmtCutoff = (hhmm: string): string => {
    const [h, m] = hhmm.split(':').map(Number);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
};

// One modal, three modes: apply (new), view (readonly detail of an existing request), edit
// (pre-filled + editable). `existing` seeds view/edit; `existing.segments` colours the calendar
// with what was actually booked (not a fresh preview). onEdit lets the host switch view→edit.
export interface ExistingLeaveSegment {
    id?: string;
    leaveType: string;
    days: number;
    isPaid: boolean;
    dateFrom?: string | null;
    dateTo?: string | null;
    isHalfDay?: boolean;               // this segment is a single-day half row
    halfDaySession?: 'AM' | 'PM' | null;
    status?: number;   // per-segment bifurcated decision: 0 pending · 1 approved · 2 rejected
}
export interface ExistingLeaveView {
    id?: string;               // a LeaveTracker segment id — used for the group-aware edit PUT
    requestGroupId?: string;
    dateFrom: string;   // YYYY-MM-DD
    dateTo: string;     // YYYY-MM-DD
    reason?: string | null;
    isHalfDay?: boolean;
    halfDaySession?: 'AM' | 'PM' | null;
    status?: number;    // 0 pending · 1 approved · 2 rejected (only pending is editable)
    canDelete?: boolean;       // group-level delete gate (lifecycle)
    segments?: ExistingLeaveSegment[];
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function ApplyLeave({ onClose, mode = 'apply', existing, onEdit, onDeleteSegment, initialDate, target, reviewActions, approvalInstanceId }: {
    onClose: () => void;
    mode?: 'apply' | 'view' | 'edit';
    existing?: ExistingLeaveView;
    onEdit?: () => void;
    onDeleteSegment?: (segmentId: string) => void;
    /** Pre-select a day when opening in apply mode (e.g. from a calendar cell). YYYY-MM-DD. */
    initialDate?: string;
    /** Apply/edit on behalf of another employee (admin). When set, overrides the Redux currentEmployee. */
    target?: { employeeId: string; branchId?: string; dateOfJoining?: string | Date | null; workingAndOffDays?: string | Record<string, string> | null };
    /**
     * Host-supplied action row rendered in the footer in VIEW mode only (above the primary
     * button). ApplyLeave stays domain-agnostic — the approval queue passes Approve/Reject here so
     * an approver can review and decide in one place. Empty for the employee's own view.
     */
    reviewActions?: React.ReactNode;
    /**
     * The REAL approval instance id for an existing request. In view mode this renders the actual
     * persisted chain (real approvers + who has acted) via ApprovalStatusTracker, instead of the
     * "who would approve if I applied" preview — which is resolved for the LOGGED-IN user (the
     * self-readable endpoint), so an approver reviewing someone else's leave would otherwise see
     * their OWN chain. Omit for apply mode (there's no instance yet → preview is correct).
     */
    approvalInstanceId?: string;
}) {
    // Load Plus Jakarta Sans once — matches the design's Google Fonts import
    useEffect(() => {
        if (!document.getElementById('__pjs-font')) {
            const l = document.createElement('link');
            l.id = '__pjs-font'; l.rel = 'stylesheet';
            l.href = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap';
            document.head.appendChild(l);
        }
    }, []);

    // ── Redux data (overridable by `target` for admin apply-on-behalf) ──────────
    const ceId                 = useSelector((s: RootState) => s.employee.currentEmployee?.id) || '';
    const ceBranchId           = useSelector((s: RootState) => s.employee.currentEmployee?.branchId) || undefined;
    const ceDoj                = useSelector((s: RootState) => s.employee.currentEmployee?.dateOfJoining) || undefined;
    const ceWod                = useSelector((s: RootState) => s.employee.currentEmployee?.branches?.workingAndOffDays);
    const employeeId           = target?.employeeId || ceId;
    const branchId             = target?.branchId ?? ceBranchId;
    /**
     * Applying ON BEHALF of someone else must never inherit the ADMIN's own employment dates.
     * `dateOfJoining` drives the probation gate, which FORCES leave to Unpaid — so falling back to
     * the signed-in user's date decided a target employee's probation status from the wrong person's
     * record (most admin entry points pass no dateOfJoining at all). An absent one means "unknown",
     * which leaves the gate off, never on: this can only stop a wrong block, never create one.
     */
    const isSelfTarget         = !target?.employeeId || target.employeeId === ceId;
    const dateOfJoiningRaw     = isSelfTarget ? (target?.dateOfJoining ?? ceDoj) : target?.dateOfJoining;
    const workingAndOffDaysRaw = target?.workingAndOffDays ?? ceWod;
    const publicHolidays       = useSelector((s: RootState) => s.attendanceStats?.publicHolidays) || [];
    const personalLeaves       = useSelector((s: RootState) => s.leaves.personalLeaves) || [];
    // ── Configurable color palette (single source of truth for all calendar & leave colours) ──
    const leaveTypeColors = useSelector((s: RootState) => (s as any).customColors?.leaveTypes);
    const calColors       = useSelector((s: RootState) => (s as any).customColors?.attendanceCalendar);
    const overviewColors  = useSelector((s: RootState) => (s as any).customColors?.attendanceOverview);

    const dateOfJoining = dateOfJoiningRaw ? String(dateOfJoiningRaw).slice(0, 10) : null;
    // Use the shared parseWorkingDays() helper (same as every other consumer of this value)
    // so a working-Saturday config survives whether the API delivers workingAndOffDays as a
    // JSON string or an already-parsed object. A raw JSON.parse threw on the object shape and
    // silently fell back to {}, which made the calendar treat every Saturday as an off-day.
    // Off-day/sandwich semantics are governed by wisetech-backend/src/utils/SANDWICH_RULES.md
    // (§2 "Off-day", Invariant I-9) — keep this parse path in lockstep with that spec.
    const workingAndOffDays = useMemo<Record<string, string>>(
        () => parseWorkingDays(workingAndOffDaysRaw),
        [workingAndOffDaysRaw],
    );
    const holidays = useMemo(
        () => (publicHolidays || []).map((h: any) => String(h?.date ?? '').slice(0, 10)).filter(Boolean),
        [publicHolidays],
    );
    // Maps a leave type name → its configured colour via the shared canonical resolver.
    const colorOf = useCallback((name: string): string => resolveLeaveTypeColor(name, leaveTypeColors as any), [leaveTypeColors]);
    // Config-derived calendar state colour tokens
    const sandwichCol  = leaveTypeColors?.sandwichColor  || '#92400E';
    const holidayCol   = overviewColors?.holidayColor    || '#9B59B6';
    const weekendCol   = calColors?.weekendColor         || '#9B59B6';
    // Team Off = a branch-configured working-week off-day (e.g. a company that's off on Wednesday).
    // It needs its OWN identity — weekendCol and holidayCol both default to the same purple, so a
    // team-off day was indistinguishable from a Saturday/holiday. Teal is distinct from both and
    // stays legible in light/dark; overridable via config (calColors.teamOffColor) when present.
    const teamOffCol   = calColors?.teamOffColor         || '#0F766E';

    const isMobile  = useIsMobile();
    /**
     * Theme-aware neutrals. `color: '#fff'` is deliberately left alone throughout this file: those
     * are white-on-brand (the navy header, the ACCENT submit button, a checked tick), i.e. contrast
     * against a brand fill rather than against the page, so they must NOT follow the palette.
     * Only `background: P.surface` and the neutral inks/lines move.
     */
    const P = useLeavePalette();
    const { loading, submitting, refresh, loadLopEstimate, lopLoading, todayPunch, types, balances, priority, chain, myLeaves, holidayInfo, preview, submit, update, fetchStatus, lopPerDay, sameDayPenalty, accrualWindow, totalPaidAllocated, carriedForwardPaid, usedPaidLeaves, probationActive } = useApplyLeave({
        employeeId, branchId, dateOfJoining, workingAndOffDays, holidays,
    });

    /**
     * Withhold the paid-leave FIGURES while the employee is on probation.
     *
     * Display-only, and deliberately narrow: it hides the "N remaining" chip and the Cumulative
     * Leave Allowance panel, nothing else. The allocation preview, the approval chain and the
     * submit path are untouched — they already force Unpaid during probation, which is exactly why
     * the numbers must not appear: a chip reading "5 remaining" next to an option that will book
     * Unpaid is the contradiction new joiners were reporting.
     *
     * The balance keeps accruing server-side throughout; these figures return by themselves the
     * day probation ends.
     */
    const hidePaidFigures = probationActive;

    const blockedDates = useMemo(() => {
        const s = new Set<string>();
        // Union of the shared slice (transformed rows from other views) and the modal's own
        // fresh fetch (raw rows). Both expose dateFrom/dateTo; raw rows also carry a numeric
        // status so rejected leaves are correctly excluded.
        [...(personalLeaves || []), ...(myLeaves || [])].forEach((l: any) => {
            if (Number(l?.status ?? l?.leaveStatus ?? 0) === 2) return;
            const from = String(l?.dateFrom ?? l?.fromDate ?? '').slice(0, 10);
            const to   = String(l?.dateTo   ?? l?.toDate   ?? from).slice(0, 10);
            if (/^\d{4}-\d{2}-\d{2}$/.test(from)) expandRange(from, /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : from).forEach(d => s.add(d));
        });
        // View/edit: the request being viewed/edited must NOT count as a blocking overlap of itself.
        if (existing?.dateFrom) {
            const ef = existing.dateFrom.slice(0, 10);
            const et = (existing.dateTo || existing.dateFrom).slice(0, 10);
            if (/^\d{4}-\d{2}-\d{2}$/.test(ef)) expandRange(ef, /^\d{4}-\d{2}-\d{2}$/.test(et) ? et : ef).forEach(d => s.delete(d));
        }
        return s;
    }, [personalLeaves, myLeaves, existing]);

    const [s,             setS]             = useState<ApplyLeaveState>(BLANK);
    const [cal,           setCal]           = useState(() => { const n = new Date(); return { y: n.getFullYear(), m: n.getMonth() }; });
    const [sickConfirmed, setSickConfirmed] = useState<null | boolean>(null);
    const [lopAck,        setLopAck]        = useState(false);
    const [penaltyAck,    setPenaltyAck]    = useState(false);
    const [priorityOpen,  setPriorityOpen]  = useState(false);
    const [editing,       setEditing]       = useState(mode === 'edit');
    // View = readonly detail; edit = interactive (either opened directly or toggled from view).
    const isView = mode === 'view' && !editing;
    const isEdit = mode === 'edit' || editing;
    const canEditExisting = existing?.status === undefined || existing.status === 0; // pending only
    const [result,        setResult]        = useState<any>(null);
    const [status,        setStatus]        = useState<any>(null);
    const [error,         setError]         = useState<string | null>(null);
    const [pv,            setPv]            = useState<{ url: string; name: string; isImage: boolean } | null>(null);

    const reshape = (patch: Partial<ApplyLeaveState>) => { if (isView) return; setS(p => ({ ...p, ...patch })); setSickConfirmed(null); setLopAck(false); setPenaltyAck(false); };
    // Seed the calendar + form: from an existing request (view/edit), or a pre-selected day (apply).
    useEffect(() => {
        if ((mode === 'view' || mode === 'edit') && existing?.dateFrom) {
            // Restore boundary halves from the group's segments so the edit modal shows (and re-books)
            // the correct total, not a full-day span. A boundary half segment sits on the group's
            // first (dateFrom) or last (dateTo) day and carries isHalfDay + its session.
            const segs = existing.segments ?? [];
            const firstHalfSeg = segs.find(sg => sg.isHalfDay && sg.dateFrom === existing.dateFrom);
            const lastHalfSeg = segs.find(sg => sg.isHalfDay && (sg.dateTo ?? sg.dateFrom) === (existing.dateTo || existing.dateFrom));
            setS(p => ({
                ...p, from: existing.dateFrom, to: existing.dateTo || existing.dateFrom, reason: existing.reason ?? '',
                isHalfDay: !!existing.isHalfDay, halfDaySession: (existing.halfDaySession as any) ?? null,
                firstDayHalf: (firstHalfSeg?.halfDaySession as any) ?? null,
                lastDayHalf: (lastHalfSeg?.halfDaySession as any) ?? null,
            }));
            const d = new Date(existing.dateFrom + 'T00:00:00');
            setCal({ y: d.getFullYear(), m: d.getMonth() });
        } else if (mode === 'apply' && initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)) {
            setS(p => ({ ...p, from: initialDate, to: initialDate }));
            const d = new Date(initialDate + 'T00:00:00');
            setCal({ y: d.getFullYear(), m: d.getMonth() });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    // Union of Redux-sourced holiday dates and the modal's own fresh fetch, so holidays always
    // mark even if no other screen pre-loaded them. Names come from the fresh fetch.
    const holidaySet  = useMemo(() => new Set([...(holidays || []), ...(holidayInfo?.dates || [])]), [holidays, holidayInfo]);
    // EMPTY_MAP, not a fresh `{}`: these are memo-compared props on LeaveCalendar, and a new object
    // literal every render would defeat the memo the grid depends on to avoid rebuilding 42 buttons.
    const holidayNames = holidayInfo?.names ?? EMPTY_MAP;
    const holidayColors = holidayInfo?.colors ?? EMPTY_MAP;
    const unpaidLabel = useMemo(() => balances.find(b => !b.isPaid)?.leaveType ?? 'Unpaid', [balances]);
    const allocSubtitle = useMemo(
        () => (priority.length ? [...priority, unpaidLabel] : ['Unpaid']).join(' → '),
        [priority, unpaidLabel],
    );
    // Cumulative paid-leave pacing allowance ("allowed till now"), date-aware. The engine caps the
    // PAID portion at the share of the employee's entitlement that has accrued by the request's
    // dateTo — so applying for a later month unlocks a higher allowance. Mirrors
    // leaveAccrual.accruedTillNow (the same function the backend books against). The FY starts in
    // April here (matches the modal's "Apr–Mar" header hint).
    const allowedThrough = useMemo(() => {
        const effIso = s.to || s.from; // ISO 'YYYY-MM-DD' of the leave's last day, if picked
        const d = effIso ? new Date(effIso + 'T00:00:00') : new Date();
        const dayIso = effIso || isoOf(d);
        // Re-measure the SERVER's accrual window as of the selected date — the same window
        // resolveLeaveContext books against, so the quoted cap matches what will actually be saved.
        // The month SET comes from the server (it owns the rejoin timeline); only "how many have
        // begun by this date" is counted here, so picking a later month still unlocks more.
        const accrual = accrualWindowAsOf(accrualWindow, fiscalStartYearOfDay(dayIso), dayIso);
        // Carried-forward days are open from day one; only this year's base is paced (LE-2).
        const days = poolAllowanceTillNow({ totalPaidAllocated, carriedForwardPaid }, accrual);
        return {
            days,                                    // cumulative cap allowed through this month
            used: usedPaidLeaves,                    // paid days already used + pending
            remaining: Math.max(0, days - usedPaidLeaves),
            monthLabel: d.toLocaleString('en-US', { month: 'short' }),
            monthLong: d.toLocaleString('en-US', { month: 'long', year: 'numeric' }),
            dated: !!effIso,
        };
    }, [s.from, s.to, totalPaidAllocated, carriedForwardPaid, usedPaidLeaves, accrualWindow]);
    const today      = isoOf(new Date());
    const tomorrow   = isoOf(new Date(Date.now() + 864e5));
    /**
     * How far back a "missed to apply" leave may be dated: the 1st of the CURRENT fiscal year
     * (Apr-Mar). Not the current month - employees do forget to apply, and the late-apply penalty
     * (not a hard block) is what the policy charges for it. The fiscal year is the real bound,
     * because balances, the accrual window and the cumulative pool are all FY-scoped: a leave dated
     * into last FY would be booked against this FY's balance. Mirrors the backend gate in
     * handlers/employees.ts (createLeaveRequest).
     */
    const fyStart = useMemo(() => {
        const n = new Date();
        return `${n.getMonth() >= 3 ? n.getFullYear() : n.getFullYear() - 1}-04-01`;
    }, []);
    /**
     * Same-day leave vs. attendance already recorded today:
     *   'none' -> nothing punched, a full day off is coherent.
     *   'in'   -> the morning has been worked; only the PM half can honestly be taken (forced below).
     *   'done' -> checked in AND out, the day is complete - there is no leave left to apply for.
     * Apply mode only: view/edit render an already-booked request, which this must never re-gate.
     */
    const todayDone   = mode === 'apply' && todayPunch === 'done';
    const todayHalfPM = mode === 'apply' && todayPunch === 'in' && s.from === today;
    // Force (and lock) the PM half whenever the selection starts today with an open check-in -
    // single-day leaves via isHalfDay, ranges via the first-day boundary half.
    useEffect(() => {
        if (!todayHalfPM) return;
        setS(p => p.to && p.to !== p.from
            ? (p.firstDayHalf === 'PM' ? p : { ...p, firstDayHalf: 'PM' })
            : (p.isHalfDay && p.halfDaySession === 'PM' ? p : { ...p, isHalfDay: true, halfDaySession: 'PM' }));
    }, [todayHalfPM, s.from, s.to]);

    const isPenaltyActive = useMemo(() => {
        if (!sameDayPenalty?.enabled || s.isHalfDay || !s.from) return false;
        // Backdated ("missed to apply") leaves are inherently late → penalty always applies.
        if (s.from < today) return true;
        // Future dates are never penalised.
        if (s.from !== today) return false;
        // Same-day: penalised only past the configured cutoff time. Mirrors the backend
        // (createLeaveRequest late-apply block).
        const [cutH, cutM] = sameDayPenalty.cutoffTime.split(':').map(Number);
        const now = new Date();
        return now.getHours() > cutH || (now.getHours() === cutH && now.getMinutes() >= cutM);
    }, [sameDayPenalty, s.from, s.isHalfDay, today]);
    useEffect(() => { if (!isPenaltyActive) setPenaltyAck(false); }, [isPenaltyActive]);
    // Configurable magnitude of the two day-based penalties (0.5 → "half-day", 1 → "full-day"); the
    // fixed-₹ type ignores it. Drives the acknowledgement notice so the employee sees the real charge.
    const penaltyDayWord = sameDayPenalty?.penaltyDays === 1 ? 'full-day' : 'half-day';

    // Sandwich preview: the BACKEND rule engine is the single source of truth for which interior
    // off-days get docked as Unpaid. Fetch on span change (debounced) and refetch live when the
    // rules are edited anywhere (sandwichRules:updated). Empty under the default rule set, so an
    // interior weekend simply counts (strictly rule-driven).
    const [sandwichExcluded, setSandwichExcluded] = useState<string[]>([]);
    useEffect(() => {
        // View mode is read-only: the persisted segments already encode the sandwich outcome, so
        // skip the preview fetch entirely (no network round-trip just to re-derive what's booked).
        if (isView) { setSandwichExcluded([]); return; }
        const from = s.from, to = s.to || s.from;
        if (!from || !to) { setSandwichExcluded([]); return; }
        let alive = true;
        const load = () => {
            fetchSandwichPreview({ dateFrom: from, dateTo: to, employeeId: employeeId || undefined, isHalfDay: s.isHalfDay })
                .then(r => { if (alive) setSandwichExcluded(r.excludedOffDayDates); })
                .catch(() => { if (alive) setSandwichExcluded([]); });
        };
        const t = setTimeout(load, 250);
        const socket = getSocket();
        const onRules = () => load();
        socket.on('sandwichRules:updated', onRules);
        return () => { alive = false; clearTimeout(t); socket.off('sandwichRules:updated', onRules); };
    }, [s.from, s.to, s.isHalfDay, employeeId]);

    // When editing, credit the request's own persisted days back into the balance + cumulative pool
    // before re-allocating — otherwise its still-pending days make its own leave type look
    // exhausted and the SAME span re-allocates to Unpaid, contradicting the view screen.
    const creditBack = useMemo(
        () => (isEdit && existing?.segments?.length
            ? existing.segments.map(seg => ({ leaveType: seg.leaveType, days: seg.days, isPaid: seg.isPaid }))
            : []),
        [isEdit, existing],
    );
    // View mode renders from the PERSISTED segments (viewTotals / viewSegByDate / mergedSegments),
    // so the allocation preview is pure wasted compute there — skip it when we have segments to show.
    // (Falls through to preview() only in the defensive case of a view with no segments.)
    const alloc = useMemo(
        () => (isView && existing?.segments?.length)
            ? null
            : preview({ ...s, excludeSick: sickConfirmed === false }, sandwichExcluded, creditBack),
        [isView, existing, s, sickConfirmed, preview, sandwichExcluded, creditBack],
    );
    const segByDate = useMemo(() => {
        const map = new Map<string, { leaveType: string; isPaid: boolean }>();
        // View mode: colour the calendar by what was actually booked (persisted segments).
        if (isView && existing?.segments) {
            for (const seg of existing.segments) {
                const from = String(seg.dateFrom || '').slice(0, 10);
                const to = String(seg.dateTo || seg.dateFrom || '').slice(0, 10);
                if (/^\d{4}-\d{2}-\d{2}$/.test(from)) expandRange(from, to || from).forEach(d => map.set(d, { leaveType: seg.leaveType, isPaid: seg.isPaid }));
            }
            return map;
        }
        alloc?.segments.forEach(seg => seg.dates.forEach(d => map.set(d, { leaveType: seg.leaveType, isPaid: seg.isPaid })));
        return map;
    }, [alloc, isView, existing]);
    // Merge segments with the same leaveType (e.g. two Unpaid rows: balance-exhaustion + sandwich).
    const mergedSegments = useMemo(() => {
        const src = (isView && existing?.segments)
            ? existing.segments.map(seg => ({ leaveType: seg.leaveType, days: seg.days, isPaid: seg.isPaid }))
            : alloc?.segments;
        if (!src) return [];
        const map = new Map<string, { leaveType: string; days: number; isPaid: boolean }>();
        for (const seg of src) {
            const ex = map.get(seg.leaveType);
            if (ex) ex.days += seg.days;
            else map.set(seg.leaveType, { leaveType: seg.leaveType, days: seg.days, isPaid: seg.isPaid });
        }
        return [...map.values()];
    }, [alloc?.segments, isView, existing]);

    // In view mode the totals come from the persisted segments, not a fresh preview.
    const viewTotals = useMemo(() => {
        if (!(isView && existing?.segments)) return null;
        const total = existing.segments.reduce((a, seg) => a + seg.days, 0);
        const paid = existing.segments.filter(seg => seg.isPaid).reduce((a, seg) => a + seg.days, 0);
        return { total, paid, unpaid: total - paid };
    }, [isView, existing]);

    const isSingleDay     = !!(s.from && (!s.to || s.to === s.from));
    const N               = viewTotals ? viewTotals.total : (alloc?.totalDays ?? 0);
    const sickDays        = alloc?.segments.find(x => /sick/i.test(x.leaveType))?.days ?? 0;
    const unpaidDays      = viewTotals ? viewTotals.unpaid : (alloc?.segments.filter(x => !x.isPaid).reduce((a, b) => a + b.days, 0) ?? 0);
    const paidDays        = viewTotals ? viewTotals.paid : (alloc?.paidDays ?? 0);
    const lopEstimate     = lopPerDay > 0 ? formatCurrencyDecimal(unpaidDays * lopPerDay) : '—';
    const sickPromptShow  = sickDays > 0 && sickConfirmed === null;
    const overlapConflict = useMemo(() => {
        if (!s.from) return false;
        return expandRange(s.from, s.to || s.from).some(d => blockedDates.has(d));
    }, [s.from, s.to, blockedDates]);
    /**
     * A half-day BOUNDARY on a multi-day range is segmented into full + half rows by the
     * auto-allocation path only; the backend rejects it outright against a single hand-picked leave
     * type ("A half-day boundary on a multi-day leave requires automatic allocation"). That
     * combination was previously reachable by hand and failed at submit with a server error; it is
     * now also reachable automatically, because a range starting on a day you have already checked
     * into forces a PM first-day half. Surface it as a blocking reason with the fix in it.
     */
    const boundaryHalfNeedsAuto = !isSingleDay && !!(s.firstDayHalf || s.lastDayHalf) && !!s.leaveTypeId;
    const canSubmit = !!s.from && N > 0 && !alloc?.blocked && !overlapConflict &&
        !(s.isHalfDay && !s.halfDaySession) && !sickPromptShow && !(unpaidDays > 0 && !lopAck) &&
        !boundaryHalfNeedsAuto && (!isPenaltyActive || penaltyAck);

    // Sandwich days: interior off-days the backend rule engine excludes from SALARY (Model B —
    // salary-only, never booked as a leave-balance row; rule-driven, both bracketing leaves unpaid).
    const sandwichDateSet = useMemo(() => new Set(sandwichExcluded), [sandwichExcluded]);
    const sandwichDays = sandwichDateSet.size;

    // Fiscal year hint (Apr–Mar)
    const fiscalHint = useMemo(() => {
        const fy = cal.m >= 3 ? cal.y : cal.y - 1;
        return `FY ${fy}–${String(fy + 1).slice(2)} · Apr–Mar`;
    }, [cal]);

    const pick = useCallback((iso: string) => {
        setSickConfirmed(null); setLopAck(false); setPenaltyAck(false);
        setS(p => {
            // Idle — first selection → single day (immediately submittable)
            if (!p.from) return { ...p, from: iso, to: iso, ...HALF_RESET };
            // Committed range → reset to a new single day
            if (p.to && p.to !== p.from) return { ...p, from: iso, to: iso, ...HALF_RESET };
            // Single day phase → tap same = deselect, tap other = extend range. Extending to a
            // multi-day range clears the single-day half flag (a boundary half is chosen separately).
            if (iso === p.from) return { ...p, from: null, to: null };
            if (iso < p.from) return { ...p, from: iso, to: p.from, ...HALF_RESET };
            return { ...p, to: iso, ...HALF_RESET };
        });
    }, []);
    // Quick-pick: set a single day and navigate to its month
    const pickQuick = useCallback((iso: string) => {
        if (blockedDates.has(iso) || (iso === today && todayDone)) return;
        setSickConfirmed(null); setLopAck(false); setPenaltyAck(false);
        setS(p => ({ ...p, from: iso, to: iso, ...HALF_RESET }));
        const d = new Date(iso + 'T00:00:00');
        setCal({ y: d.getFullYear(), m: d.getMonth() });
    }, [blockedDates, today, todayDone]);
    const nav = useCallback((d: number) => setCal(c => { let m = c.m + d, y = c.y; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } return { y, m }; }), []);

    const onSubmit = async () => {
        if (!canSubmit) return; setError(null);
        try {
            const editId = existing?.id ?? existing?.requestGroupId;
            const r = (isEdit && editId)
                ? await update(editId, { ...s, excludeSick: sickConfirmed === false })
                : await submit({ ...s, excludeSick: sickConfirmed === false });
            setResult(r);
            const reqId = r?.requestGroupId ?? r?.id ?? existing?.requestGroupId;
            if (reqId) fetchStatus(reqId).then(setStatus).catch(() => {});
            // Re-pull balances, the cumulative pool and this employee's leaves NOW, while the success
            // screen is up. Without it "Apply Another" reuses the pre-submit snapshot: the just-booked
            // days still look free in the calendar and the remaining-balance figures are one leave stale.
            refresh();
        } catch (e: any) { setError(e?.message ?? (isEdit ? 'Failed to update leave' : 'Failed to apply for leave')); }
    };
    const applyAnother = () => { setResult(null); setStatus(null); setS(BLANK); setSickConfirmed(null); setLopAck(false); setPenaltyAck(false); setError(null); };

    // Mode-aware header + primary button. View shows an Edit affordance (pending only); edit shows
    // Update; apply shows Submit. onPrimary routes accordingly (view→edit toggles the same modal).
    const headerTitle  = isView ? 'Leave Request' : isEdit ? 'Edit Leave Request' : 'Apply for Leave';
    const primaryLabel = submitting ? (isEdit ? 'Updating…' : 'Submitting…')
        : isView ? (canEditExisting ? 'Edit Request' : 'Close')
        : isEdit ? 'Update Request' : 'Submit Request';
    const primaryDisabled = isView ? false : (!canSubmit || submitting);
    const primaryActive   = isView ? true : canSubmit;
    const onPrimary = () => {
        if (isView) { if (canEditExisting) { if (onEdit) onEdit(); else setEditing(true); } else { onClose(); } return; }
        onSubmit();
    };

    // ── Sub-renderers ─────────────────────────────────────────────────────────

    // Auto-only selector — no individual type pills (matches design)
    const TypeSelector = ({ compact }: { compact?: boolean }) => compact ? (
        // The selected (and only) type chip: a toggle shown pressed, so it stays a native element.
        <button aria-pressed onClick={() => reshape({ leaveTypeId: undefined, leaveTypeName: undefined })} style={pillSt(true, ACCENT, P)}>
            <span style={{ width: 11, height: 11, borderRadius: '50%', background: 'linear-gradient(135deg,#2F5E8C,#C2606B,#3E8E6E)' }} />Auto · paid first
        </button>
    ) : (
        <div style={{ borderRadius: 13, border: `1.5px solid ${ACCENT}`, background: rgba(ACCENT, 0.06), overflow: 'hidden' }}>
            <Item render={<button type="button" />} onClick={() => setPriorityOpen((o) => !o)} className="flex-nowrap"
                style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '13px 14px', cursor: 'pointer', width: '100%', boxSizing: 'border-box', border: 'none', background: 'transparent' }}>
                <span style={{ width: 13, height: 13, borderRadius: '50%', background: 'linear-gradient(135deg,#2F5E8C,#C2606B,#3E8E6E)', flexShrink: 0 }} />
                <span style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 14.5, fontWeight: 700, color: P.ink }}>Auto · paid first</span>
                    <span style={{ display: 'block', fontSize: 12, color: P.inkFaint, marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {hidePaidFigures ? 'Books as Unpaid during probation' : `Fills ${allocSubtitle}`}
                    </span>
                </span>
                {hidePaidFigures ? (
                    // A "remaining" count here would promise paid capacity this request cannot use.
                    <span title="Paid leave unlocks after your probation period"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 999, background: rgba(AMBER, 0.10), border: `1px solid ${rgba(AMBER, 0.28)}`, flexShrink: 0 }}>
                        <LockGlyph size={12} />
                        <span style={{ fontSize: 10.5, fontWeight: 600, color: AMBER, whiteSpace: 'nowrap' }}>on probation</span>
                    </span>
                ) : (() => {
                    const ok = allowedThrough.remaining > 0;
                    const tone = ok ? GREEN : RED;
                    return (
                        <span title={`Remaining paid leave allowed through ${allowedThrough.monthLabel}`}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, background: rgba(tone, 0.10), border: `1px solid ${rgba(tone, 0.28)}`, flexShrink: 0 }}>
                            <span style={{ fontSize: 14, fontWeight: 800, color: tone, fontFamily: PJK, lineHeight: 1 }}>{allowedThrough.remaining}</span>
                            <span style={{ fontSize: 10.5, fontWeight: 600, color: rgba(tone, 0.9), whiteSpace: 'nowrap' }}>{ok ? 'remaining' : 'limit reached'}</span>
                        </span>
                    );
                })()}
                <span style={{ fontSize: 11, color: ACCENT, fontWeight: 700, transition: 'transform .2s ease', transform: priorityOpen ? 'rotate(180deg)' : 'none', flexShrink: 0 }}>▾</span>
            </Item>
            {/* On probation the panel explains the rule instead of quoting numbers the employee
                cannot spend. The underlying balance keeps accruing and appears once probation ends. */}
            {priorityOpen && hidePaidFigures && (
                <div style={{ padding: '2px 14px 14px' }}>
                    <div style={{ padding: '13px 14px', borderRadius: 11, background: P.surface, border: `1px solid ${P.line}`, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                        <LockGlyph size={18} />
                        <div style={{ minWidth: 0 }}>
                            <p style={{ margin: 0, fontSize: 13.5, fontWeight: 800, color: P.ink, fontFamily: PJK }}>Paid leave unlocks after probation</p>
                            <p style={{ margin: '4px 0 0', fontSize: 12, color: '#7c8085', lineHeight: 1.5 }}>
                                You are earning paid leave for every month you work — it is being tracked in the
                                background. Until your probation ends, any leave you apply for is booked as
                                <strong> Unpaid</strong>, so your paid balance is hidden to avoid confusion.
                            </p>
                        </div>
                    </div>
                </div>
            )}
            {priorityOpen && !hidePaidFigures && (() => {
                const ok = allowedThrough.remaining > 0;
                return (
                    <div style={{ padding: '2px 14px 14px' }}>
                        <div style={{ padding: '13px 14px', borderRadius: 11, background: P.surface, border: `1px solid ${P.line}` }}>
                            {/* Heading + explainer (mirrors the My Leaves "Cumulative Leave Allowance" card) */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                                <span style={{ width: 8, height: 8, borderRadius: '50%', background: ACCENT, flexShrink: 0 }} />
                                <span style={{ fontSize: 13.5, fontWeight: 800, color: P.ink, fontFamily: PJK }}>Cumulative Leave Allowance</span>
                            </div>
                            <p style={{ margin: '0 0 12px', fontSize: 12, color: '#7c8085', lineHeight: 1.5 }}>
                                Leaves are distributed across the fiscal year. Allowed usage grows each month — you can use what is allowed till the {allowedThrough.dated ? 'selected' : 'current'} period ({allowedThrough.monthLong}).
                            </p>

                            {/* Stat pair: Used-till-date / allowed, and Remaining */}
                            <div style={{ display: 'flex', alignItems: 'stretch', gap: 10 }}>
                                <div style={{ flex: 1, textAlign: 'center', padding: '11px 8px', borderRadius: 10, background: rgba(ACCENT, 0.05), border: `1px solid ${rgba(ACCENT, 0.12)}` }}>
                                    <p style={{ margin: 0, fontSize: 24, fontWeight: 800, fontFamily: PJK, color: P.ink, lineHeight: 1 }}>
                                        {allowedThrough.used}<span style={{ fontSize: 16, color: P.inkSubtle, fontWeight: 700 }}> / {allowedThrough.days}</span>
                                    </p>
                                    <p style={{ margin: '6px 0 0', fontSize: 10, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: P.inkFaint }}>Used till {allowedThrough.monthLabel}</p>
                                </div>
                                <div style={{ flex: 1, textAlign: 'center', padding: '11px 8px', borderRadius: 10, background: rgba(ok ? GREEN : RED, 0.09), border: `1px solid ${rgba(ok ? GREEN : RED, 0.28)}` }}>
                                    <p style={{ margin: 0, fontSize: 24, fontWeight: 800, fontFamily: PJK, color: ok ? GREEN : RED, lineHeight: 1 }}>{allowedThrough.remaining}</p>
                                    <p style={{ margin: '6px 0 0', fontSize: 10.5, fontWeight: 700, color: ok ? GREEN : RED }}>{ok ? 'Remaining Allowed' : 'Limit Reached'}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}
        </div>
    );

    // The month grid lives in ./apply-leave/LeaveCalendar (module scope + React.memo). Declared
    // inline here it was remounted — all 42 day buttons — on every parent render, including every
    // keystroke in the reason field. `calendarProps` bundles its inputs; everything non-primitive
    // in it is already memoised above, which is what lets memo actually skip work.
    const onEditRequest = useCallback(() => { if (onEdit) onEdit(); else setEditing(true); }, [onEdit]);
    const calendarProps = {
        cal, nav, sel: s, pick,
        today, fyStart, todayDone, todayHalfPM, dateOfJoining,
        blockedDates, segByDate, sandwichDateSet, sandwichDays,
        holidaySet, holidayNames, holidayColors, workingAndOffDays,
        colorOf, holidayCol, weekendCol, teamOffCol, sandwichCol,
        isView, canEditExisting, onEditRequest,
    };

    // View mode is a read-only review (the approver/employee is inspecting a booked leave, not
    // applying) — the half-day toggle is an applicant input, so it disappears. The persisted
    // half-day state is already reflected in the ViewBreakdown.
    // Session picker (AM/PM) shared by the single-day toggle and the boundary-half pickers.
    const SessionButtons = ({ value, onPick, lockPM }: { value: 'AM' | 'PM' | null; onPick: (v: 'AM' | 'PM') => void; lockPM?: boolean }) => (
        <div style={{ display: 'flex', gap: isMobile ? 7 : 8, marginTop: isMobile ? 9 : 8 }}>
            {(['AM', 'PM'] as const).map(ss => {
                // The AM half is unavailable once the morning has actually been worked.
                const off = !!lockPM && ss === 'AM';
                return (
                    <button key={ss} aria-pressed={value === ss} onClick={() => { if (!off) onPick(ss); }} disabled={off}
                        style={{ flex: 1, padding: 9, borderRadius: 9, fontSize: 12, fontWeight: 700, cursor: off ? 'not-allowed' : 'pointer', opacity: off ? 0.45 : 1, border: value === ss ? `1.5px solid ${ACCENT}` : `1px solid ${P.line}`, background: value === ss ? rgba(ACCENT, 0.08) : P.surface, color: value === ss ? ACCENT : P.inkBody }}>
                        {ss === 'AM' ? 'First half · AM' : 'Second half · PM'}
                    </button>
                );
            })}
        </div>
    );

    // A half-day toggle for one boundary day of a multi-day range (first or last).
    const BoundaryHalf = ({ label, value, onChange, lockPM }: { label: string; value: 'AM' | 'PM' | null; onChange: (v: 'AM' | 'PM' | null) => void; lockPM?: boolean }) => (
        <div style={{ marginTop: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: isMobile ? 12.5 : 13, fontWeight: 600, color: P.ink }}>{label} half <span style={{ color: P.inkFaint, fontWeight: 500 }}>· 0.5 day</span></span>
                <Toggle on={!!value} color={ACCENT} disabled={lockPM} onClick={() => onChange(value ? null : 'AM')} />
            </div>
            {value && <SessionButtons value={value} lockPM={lockPM} onPick={onChange} />}
        </div>
    );

    /** Why the half-day is fixed at PM — shown wherever the lock is applied, so it never reads
     *  as a broken toggle. */
    const TodayHalfNote = () => (
        <div style={{ marginTop: 9, padding: '8px 10px', borderRadius: 9, background: rgba(ACCENT, 0.06), border: `1px solid ${rgba(ACCENT, 0.16)}`, fontSize: 11.5, lineHeight: 1.45, color: '#4b5563' }}>
            You are already checked in today, so the morning is worked — this leave is fixed to the{' '}
            <strong style={{ color: ACCENT }}>second half (PM)</strong>.
        </div>
    );

    const HalfDay = () => (isView || !s.from) ? null : (
        <div style={{ marginTop: isMobile ? 11 : 12, padding: isMobile ? '11px 13px' : '12px 14px', border: `1px solid ${P.line}`, borderRadius: isMobile ? 11 : 12 }}>
            {isSingleDay ? (
                <>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: isMobile ? 13 : 13.5, fontWeight: 600, color: P.ink }}>
                            {isMobile ? 'Half day' : <>Apply as half day <span style={{ color: P.inkFaint, fontWeight: 500 }}>· 0.5 day</span></>}
                        </span>
                        <Toggle on={s.isHalfDay} color={ACCENT} disabled={todayHalfPM}
                            onClick={() => reshape({ isHalfDay: !s.isHalfDay, halfDaySession: null })} />
                    </div>
                    {todayHalfPM && <TodayHalfNote />}
                    {s.isHalfDay && (
                        <>
                            {!isMobile && <div style={{ fontSize: 11.5, fontWeight: 600, color: P.inkFaint, margin: '11px 0 7px' }}>Which half? <span style={{ color: RED }}>*</span></div>}
                            <SessionButtons value={s.halfDaySession} lockPM={todayHalfPM} onPick={(ss) => setS(p => ({ ...p, halfDaySession: ss }))} />
                        </>
                    )}
                </>
            ) : (
                <>
                    <div style={{ fontSize: isMobile ? 13 : 13.5, fontWeight: 600, color: P.ink }}>
                        Half-day boundary <span style={{ color: P.inkFaint, fontWeight: 500 }}>· optional</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: P.inkFaint, marginTop: 3 }}>Take a half-day on the first and/or last day of the range.</div>
                    {todayHalfPM && <TodayHalfNote />}
                    <BoundaryHalf label="First day" value={s.firstDayHalf ?? null} lockPM={todayHalfPM} onChange={(v) => reshape({ firstDayHalf: v })} />
                    <BoundaryHalf label="Last day" value={s.lastDayHalf ?? null} onChange={(v) => reshape({ lastDayHalf: v })} />
                </>
            )}
        </div>
    );

    const Allocation = ({ compact }: { compact?: boolean }) => (N <= 0 || !alloc) ? null : (
        <div style={compact ? { border: `1px solid ${P.line}`, borderRadius: 11, padding: '9px 11px', background: P.surface } : railCardSt()}>
            {!compact && <CardHead icon="🧮" title="How this applies" tint={ACCENT} />}
            <div style={{ height: compact ? 8 : 11, borderRadius: 999, overflow: 'hidden', display: 'flex', background: P.track, marginBottom: compact ? 7 : 11 }}>
                {mergedSegments.map((seg, i) => <span key={i} style={{ width: `${(seg.days / N) * 100}%`, background: colorOf(seg.leaveType) }} />)}
            </div>
            {compact ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px 13px' }}>
                    {mergedSegments.map((seg, i) => (
                        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600, color: P.inkBody }}>
                            <span style={{ width: 10, height: 10, borderRadius: '50%', background: colorOf(seg.leaveType) }} />
                            {seg.isPaid ? seg.leaveType.replace(/ Leaves?$/i, '') : 'Unpaid'} · <strong style={{ color: P.ink }}>{daysLabel(seg.days)}</strong>
                        </span>
                    ))}
                </div>
            ) : (
                mergedSegments.map((seg, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: i > 0 ? 7 : 0 }}>
                        <span style={{ width: 10, height: 10, borderRadius: '50%', background: colorOf(seg.leaveType), flexShrink: 0 }} />
                        <span style={{ flex: 1, fontSize: 12.5, fontWeight: 600, color: seg.isPaid ? P.inkBody : RED_DARK }}>{seg.isPaid ? seg.leaveType : 'Unpaid (LOP)'}</span>
                        <span style={{ fontSize: 12.5, fontWeight: 700, color: P.ink }}>{daysLabel(seg.days)}</span>
                    </div>
                ))
            )}
        </div>
    );

    const SickConfirm = () => !sickPromptShow ? null : (
        <div style={{ background: '#f4f6f9', border: '1px solid #e3e7ed', borderRadius: isMobile ? 12 : 13, padding: isMobile ? '12px 13px' : '13px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: RED, flexShrink: 0 }} />
                <span style={{ fontSize: 12.5, fontWeight: 700, color: P.ink }}>Includes {daysLabel(sickDays)} of Sick{isMobile ? '' : ' Leave'}</span>
            </div>
            {!isMobile && <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4, lineHeight: 1.45 }}>Sick leave is meant for illness. Use it for these days?</div>}
            <div style={{ display: 'flex', gap: 7, marginTop: isMobile ? 9 : 10 }}>
                <Button size="sm" className="flex-1" onClick={() => setSickConfirmed(true)}>Yes, sick</Button>
                <Button variant="outline" size="sm" className="flex-1" onClick={() => setSickConfirmed(false)}>Use other</Button>
            </div>
        </div>
    );

    // Consistent section header for the right-rail summary cards: tinted icon chip + uppercase title.
    const CardHead = ({ icon, title, tint, right }: { icon: React.ReactNode; title: string; tint: string; right?: React.ReactNode }) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 12 }}>
            <span style={{ width: 27, height: 27, borderRadius: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: rgba(tint, 0.12), fontSize: 13, flexShrink: 0 }}>{icon}</span>
            <span style={{ flex: 1, fontSize: 12, fontWeight: 700, color: P.ink, fontFamily: PJK, textTransform: 'uppercase', letterSpacing: '.035em' }}>{title}</span>
            {right}
        </div>
    );
    const railCardSt = (accentBg?: boolean, accentBorder?: boolean): React.CSSProperties => ({
        background: accentBg ? '#fbeef0' : '#fff',
        border: `1px solid ${accentBorder ? UNPAID_EDGE : P.line}`,
        borderRadius: 14,
        padding: '14px 15px',
        boxShadow: '0 1px 2px rgba(16,24,40,0.05)',
    });

    // View-mode per-segment breakdown — what was actually booked, with per-segment bifurcated
    // status and per-segment delete (migrated from the old detail modal so ApplyLeave view fully
    // replaces it). Delete/status are gated exactly as the group list gates them.
    const ViewBreakdown = () => {
        const segs = existing?.segments ?? [];
        if (!segs.length) return null;
        return (
            <div style={railCardSt()}>
                <CardHead icon="🧮" title="Allocation breakdown" tint={ACCENT} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {segs.map((seg, i) => (
                        <div key={seg.id ?? i} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '8px 11px', border: `1px solid ${P.line}`, borderLeft: `3px solid ${colorOf(seg.leaveType)}`, borderRadius: 9 }}>
                            <span style={{ fontSize: 11.5, fontWeight: 700, color: '#fff', background: colorOf(seg.leaveType), borderRadius: 8, padding: '3px 9px' }}>{seg.leaveType}</span>
                            <span style={{ fontSize: 11, color: P.inkFaint }}>{seg.dateFrom ? fmt(seg.dateFrom) : ''}{seg.dateTo && seg.dateTo !== seg.dateFrom ? ` – ${fmt(seg.dateTo)}` : ''}</span>
                            <span style={{ fontSize: 11, fontWeight: 700, color: ACCENT, marginLeft: 'auto' }}>{seg.days} {seg.days === 1 ? 'day' : 'days'}</span>
                            <span style={{ fontSize: 10.5, fontWeight: 700, color: seg.isPaid ? GREEN : RED, background: rgba(seg.isPaid ? GREEN : RED, 0.10), borderRadius: 99, padding: '1px 8px' }}>{seg.isPaid ? 'Paid' : 'Unpaid'}</span>
                            {seg.status === 1 && <span style={{ fontSize: 10.5, fontWeight: 700, color: GREEN }}>✓ Approved</span>}
                            {seg.status === 2 && <span style={{ fontSize: 10.5, fontWeight: 700, color: RED }}>✕ Rejected</span>}
                            {existing?.canDelete && segs.length > 1 && (seg.status === 0 || seg.status === undefined) && seg.id && onDeleteSegment && (
                                <Button variant="tinted" size="icon-xs" style={DANGER_TINT} onClick={() => onDeleteSegment(seg.id!)} title="Remove this segment"
                                    aria-label="Remove this segment">×</Button>
                            )}
                        </div>
                    ))}
                </div>
                {existing?.reason && <div style={{ marginTop: 10, fontSize: 12, color: P.inkBody }}><span style={{ fontWeight: 700, color: P.inkFaint }}>Remark: </span>{existing.reason}</div>}
            </div>
        );
    };

    const Financial = ({ compact }: { compact?: boolean }) => {
        const hasUnpaid    = unpaidDays > 0;
        const finColor     = hasUnpaid ? RED_DARK : GREEN;
        const deductColor  = hasUnpaid ? RED_DARK : GREEN;
        const unpaidColor  = hasUnpaid ? RED_DARK : '#bfbec1';
        return (
            <div style={compact ? { background: hasUnpaid ? UNPAID_TINT(P) : P.surface, border: `1px solid ${hasUnpaid ? UNPAID_EDGE : P.line}`, borderRadius: 11, padding: '11px 13px' } : railCardSt(hasUnpaid, hasUnpaid)}>
                {compact ? (
                    <>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: finColor }}>{hasUnpaid ? '⚠️' : '✓'} Financial impact</span>
                            <span style={{ fontSize: 14, fontWeight: 800, color: deductColor, fontFamily: PJK }}>{hasUnpaid && lopPerDay === 0 && N > 0 ? (<button type="button" onClick={loadLopEstimate} disabled={lopLoading} style={{ fontSize: 11.5, fontWeight: 600, color: '#c05', background: 'none', border: 'none', cursor: 'pointer', padding: 0, textDecoration: 'underline' }}>{lopLoading ? '…' : '🔒 View deduction'}</button>) : lopEstimate}</span>
                        </div>
                        <div style={{ fontSize: 11.5, color: P.inkBody, marginTop: 3 }}>
                            {N <= 0 ? 'Select dates to see impact' : hasUnpaid ? `${daysLabel(unpaidDays)} not covered` : 'Fully covered by paid leave'}
                        </div>
                    </>
                ) : (
                    <>
                        <CardHead icon={hasUnpaid ? '⚠️' : '✓'} title="Financial impact" tint={finColor} />
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                            <div>
                                <div style={{ fontSize: 19, fontWeight: 800, color: ACCENT, lineHeight: 1, fontFamily: PJK }}>{N > 0 ? paidDays : '0'}</div>
                                <div style={{ fontSize: 10.5, fontWeight: 600, color: P.inkFaint, textTransform: 'uppercase', letterSpacing: '.03em', marginTop: 4 }}>Paid days</div>
                            </div>
                            <div>
                                <div style={{ fontSize: 19, fontWeight: 800, color: unpaidColor, lineHeight: 1, fontFamily: PJK }}>{N > 0 ? unpaidDays : '0'}</div>
                                <div style={{ fontSize: 10.5, fontWeight: 600, color: P.inkFaint, textTransform: 'uppercase', letterSpacing: '.03em', marginTop: 4 }}>Unpaid days</div>
                            </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 11, borderTop: `1px solid ${hasUnpaid ? '#eccdd2' : '#ececed'}` }}>
                            <span style={{ fontSize: 12, fontWeight: 600, color: P.inkBody }}>Est. salary deduction</span>
                            <span style={{ fontSize: 15, fontWeight: 800, color: deductColor, fontFamily: PJK }}>{hasUnpaid && lopPerDay === 0 && N > 0 ? (<button type="button" onClick={loadLopEstimate} disabled={lopLoading} style={{ fontSize: 12, fontWeight: 600, color: '#c05', background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>{lopLoading ? '…' : (<><span style={{ textDecoration: 'underline' }}>🔒 View deduction amount</span><span style={{ fontSize: 9.5, fontWeight: 400, color: '#999', textDecoration: 'none', marginTop: 1 }}>Requires salary PIN</span></>)}</button>) : lopEstimate}</span>
                        </div>
                    </>
                )}
                {unpaidDays > 0 && (
                    /* Custom styled checkbox-button matching the design (a checkbox, so it keeps its element) */
                    <button role="checkbox" aria-checked={lopAck} onClick={() => setLopAck(v => !v)}
                        style={{ display: 'flex', alignItems: 'center', gap: compact ? 8 : 9, marginTop: compact ? 9 : 11, background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'left' }}>
                        <span style={{ width: 19, height: 19, borderRadius: 5, border: lopAck ? 'none' : `1.5px solid ${RED}`, background: lopAck ? RED : '#fff', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                            {lopAck ? '✓' : ''}
                        </span>
                        <span style={{ fontSize: compact ? 11.5 : 12, fontWeight: 600, color: '#7e333f' }}>
                            {compact ? 'I understand' : `I understand ${daysLabel(unpaidDays)} will be unpaid`}
                        </span>
                    </button>
                )}
            </div>
        );
    };

    const Attachments = ({ idSuffix }: { idSuffix: string }) => isView ? null : (
        <div>
            <input id={`leave-files-${idSuffix}`} type="file" multiple accept=".pdf,.png,.jpg,.jpeg" style={{ display: 'none' }}
                onChange={e => setS(p => ({ ...p, files: [...p.files, ...Array.from(e.target.files ?? [])] }))} />
            {s.files.length > 0 && !isMobile && (
                <div style={{ fontSize: 11.5, fontWeight: 700, color: P.inkFaint, textTransform: 'uppercase', letterSpacing: '.03em', marginBottom: 7 }}>
                    Attachments · {s.files.length}
                </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 8 : 7 }}>
                {s.files.map((f, i) => {
                    const isImage = f.type.startsWith('image/'), url = URL.createObjectURL(f);
                    return (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: isMobile ? '8px 10px' : '9px 11px', border: `1px solid ${P.line}`, borderRadius: 10 }}>
                            {/* A real button now (keyboard + role come with it), so pressableProps is gone;
                                the reset classes keep the old div's box: no padding, no border, left-aligned. */}
                            <Item render={<button type="button" />} onClick={() => setPv({ url, name: f.name, isImage })} aria-label={`Preview ${f.name}`} className="flex-nowrap border-0 p-0 text-start" style={{ display: 'flex', alignItems: 'center', gap: 9, flex: 1, minWidth: 0, cursor: 'pointer' }}>
                                {isImage
                                    ? <img src={url} alt={f.name} style={{ width: isMobile ? 28 : 30, height: isMobile ? 28 : 30, borderRadius: 7, objectFit: 'cover', border: `1px solid ${P.line}` }} />
                                    : <span style={{ width: isMobile ? 28 : 30, height: isMobile ? 28 : 30, borderRadius: 7, background: '#eaf0f6', color: ACCENT, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>📄</span>}
                                <span style={{ flex: 1, minWidth: 0, fontSize: isMobile ? 12.5 : 13, fontWeight: 600, color: P.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.name}</span>
                                <span style={{ fontSize: 11.5, color: P.inkSubtle, flexShrink: 0 }}>{Math.round(f.size / 1024)} KB</span>
                                {!isMobile && <span style={{ fontSize: 11, color: '#2F5E8C', fontWeight: 700, flexShrink: 0 }}>Preview</span>}
                            </Item>
                            <Button variant="tinted" size="icon-xs" style={DANGER_TINT} onClick={() => setS(p => ({ ...p, files: p.files.filter((_, j) => j !== i) }))}
                                aria-label={`Remove ${f.name}`}>×</Button>
                        </div>
                    );
                })}
                <label htmlFor={`leave-files-${idSuffix}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: isMobile ? '9px 12px' : '9px 13px', borderRadius: 10, border: '1px dashed #cdd0d4', color: P.inkMuted, fontSize: isMobile ? 12.5 : 13, fontWeight: 600, cursor: 'pointer', width: 'max-content', marginTop: isMobile ? 8 : 0 }}>
                    ＋ {s.files.length ? 'Add another document' : 'Attach document'}
                </label>
            </div>
        </div>
    );

    const ApprovalChain = ({ compact }: { compact?: boolean }) => {
        const displayChain = chain.length ? chain : [{ level: 1, approverName: 'Reporting manager', approverRole: '', approverId: '' } as any];
        return (
            <div style={compact ? { background: P.surface, border: `1px solid ${P.line}`, borderRadius: 11, padding: '11px 12px' } : railCardSt()}>
                {compact ? (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                        <span style={{ fontSize: 11.5, fontWeight: 700, color: P.inkFaint, textTransform: 'uppercase', letterSpacing: '.03em' }}>Approval flow</span>
                        <span style={{ fontSize: 11, fontWeight: 700, color: '#2F5E8C' }}>{displayChain.length} level{displayChain.length !== 1 ? 's' : ''}</span>
                    </div>
                ) : (
                    <CardHead icon="👤" title="Approval flow" tint={ACCENT}
                        right={<span style={{ fontSize: 11, fontWeight: 700, color: '#2F5E8C' }}>{displayChain.length} level{displayChain.length !== 1 ? 's' : ''}</span>} />
                )}
                {compact ? (
                    <span style={{ fontSize: 12, color: P.inkBody, fontWeight: 600 }}>{displayChain.map(c => c.approverName).join('  →  ')}</span>
                ) : (
                    displayChain.map((c, i) => {
                        const first = i === 0, last = i === displayChain.length - 1;
                        return (
                            <div key={c.level ?? i} style={{ display: 'flex', gap: 11 }}>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                                    <SmartAvatar
                                        name={c.approverName || `Level ${c.level ?? i + 1}`}
                                        src={c.approverAvatar}
                                        seed={c.approverId || c.level}
                                        size={26}
                                        decorative
                                        className={first ? 'ring-[3px] ring-primary/15' : undefined}
                                    />
                                    {!last && <div style={{ width: 2, flexGrow: 1, minHeight: 14, background: '#e6e8ec', margin: '3px 0' }} />}
                                </div>
                                <div style={{ paddingBottom: last ? 0 : 13, minWidth: 0, flex: 1 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                                        <span style={{ fontSize: 12.5, fontWeight: 700, color: P.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.approverName}</span>
                                        <span style={{ fontSize: 9.5, fontWeight: 700, padding: '2px 7px', borderRadius: 999, flexShrink: 0, whiteSpace: 'nowrap', color: first ? ACCENT : P.inkSubtle, background: first ? rgba(ACCENT, 0.12) : P.track }}>
                                            {first ? 'Next to review' : `Level ${c.level ?? i + 1}`}
                                        </span>
                                    </div>
                                    {c.approverRole && <div style={{ fontSize: 11, color: P.inkFaint, marginTop: 1 }}>{c.approverRole}</div>}
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        );
    };

    // View mode with a real instance → the actual persisted chain (real approvers + who's acted),
    // not the self-resolved preview. Apply/edit or no instance → the preview ApprovalChain.
    const ApprovalFlowView = ({ compact }: { compact?: boolean }) =>
        (isView && approvalInstanceId)
            ? <div style={railCardSt()}><ApprovalStatusTracker instanceId={approvalInstanceId} compact /></div>
            : <ApprovalChain compact={compact} />;

    // Why the Submit button is disabled — one renderer for BOTH layouts so the copy can't drift.
    // `spaced` adds bottom margin for the mobile footer (desktop rail spaces via flex gap).
    const BlockingAlerts = ({ spaced }: { spaced?: boolean }) => {
        const box = spaced ? { ...errBoxOf(P.dark), marginBottom: 10 } : errBoxOf(P.dark);
        return (
            <>
                {overlapConflict && <div style={box}>This range overlaps a leave you already have.</div>}
                {boundaryHalfNeedsAuto && (
                    <div style={box}>
                        A half-day on the first or last day of a range needs <strong>Auto · paid first</strong> allocation.
                        {todayHalfPM
                            ? ' Today is fixed to a PM half because you are already checked in, so switch “Apply using” to Auto.'
                            : ' Switch “Apply using” to Auto, or turn the boundary half off.'}
                    </div>
                )}
                {alloc?.blocked && <div style={box}>{alloc.blocked.reason}</div>}
            </>
        );
    };

    const Lightbox = () => !pv ? null : (
        <div style={{ position: 'absolute', inset: 0, zIndex: 30, background: 'rgba(20,24,33,.74)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: isMobile ? 22 : 30, borderRadius: isMobile ? '24px 24px 0 0' : 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', maxWidth: 560, marginBottom: 12 }}>
                <span style={{ color: '#fff', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pv.name}</span>
                <WtCloseButton variant="dark" size={32} onClick={() => setPv(null)} aria-label="Close preview" />
            </div>
            {pv.isImage
                ? <img src={pv.url} alt={pv.name} style={{ maxWidth: '100%', maxHeight: '62vh', borderRadius: 12, boxShadow: '0 18px 50px rgba(0,0,0,.45)' }} />
                : <div style={{ background: P.surface, borderRadius: 14, padding: '34px 40px', textAlign: 'center' }}>
                    <div style={{ fontSize: 44, marginBottom: 10 }}>📄</div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: P.ink, marginBottom: 14 }}>{pv.name}</div>
                    <a href={pv.url} target="_blank" rel="noreferrer" style={{ display: 'inline-block', padding: '10px 18px', borderRadius: 10, background: ACCENT, color: '#fff', fontSize: 13.5, fontWeight: 700, textDecoration: 'none' }}>Open in new tab</a>
                </div>}
        </div>
    );

    const Header = () => (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '15px 22px', background: 'linear-gradient(120deg, #16224a 0%, #1E3A8A 100%)', borderBottom: '3px solid #3B82F6' }}>
            <div>
                <div style={{ color: '#fff', fontSize: 16.5, fontWeight: 700, fontFamily: PJK }}>{headerTitle}</div>
                <div style={{ color: 'rgba(255,255,255,.72)', fontSize: 12, fontWeight: 500, marginTop: 1 }}>{fiscalHint}</div>
            </div>
            <WtCloseButton variant="dark" size={31} onClick={onClose} aria-label="Close" />
        </div>
    );

    const Success = ({ sheet }: { sheet?: boolean }) => {
        const segs = (result.segments ?? []).map((x: any) => `${x.leaveType} ${x.days}`).join(' · ');
        return (
            <div style={{ padding: sheet ? '30px 26px 40px' : '48px 32px 44px', textAlign: 'center' }}>
                <div style={{ width: sheet ? 56 : 58, height: sheet ? 56 : 58, borderRadius: '50%', background: rgba(ACCENT, 0.1), color: ACCENT, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: sheet ? 28 : 30, fontWeight: 700, margin: '0 auto 14px' }}>✓</div>
                <div style={{ fontSize: sheet ? 18 : 21, fontWeight: 800, color: P.ink, fontFamily: PJK }}>Leave request submitted</div>
                <div style={{ color: P.inkMuted, marginTop: 7, fontSize: sheet ? 13 : 14 }}>Routed through {chain.length || 1} approval level(s){chain[0]?.approverName ? ` — starting with ${chain[0].approverName}` : ''}.</div>
                <div style={{ marginTop: 12, fontWeight: 600, color: P.inkBody, fontSize: 13 }}>{segs}</div>
                {result.unpaidDays > 0 && (
                    <div style={{ color: RED_DARK, marginTop: 6, fontWeight: 600, fontSize: 13 }}>
                        Includes {result.unpaidDays} unpaid day(s){lopPerDay > 0 ? ` · est. ${formatCurrencyDecimal(result.unpaidDays * lopPerDay)}` : ''}.
                    </div>
                )}
                {status?.levels && !sheet && (
                    <div style={{ marginTop: 18, textAlign: 'left', maxWidth: 360, margin: '18px auto 0' }}>
                        {status.levels.map((l: any) => (
                            <div key={l.level} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '6px 0', borderBottom: `1px solid ${P.lineSoft}` }}>
                                <span>{l.level}. {l.approverName ?? chain.find(c => c.level === l.level)?.approverName ?? l.approverId}</span>
                                <span style={{ fontWeight: 700, color: l.status === 'approved' ? GREEN : l.status === 'rejected' ? RED : P.inkSubtle }}>{l.status ?? 'pending'}</span>
                            </div>
                        ))}
                    </div>
                )}
                <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 20 }}>
                    <Button variant="outline" onClick={applyAnother}>Apply Another</Button>
                    <Button onClick={onClose}>Done</Button>
                </div>
            </div>
        );
    };

    // ── Mobile layout ─────────────────────────────────────────────────────────
    if (isMobile) {
        const sheet: React.CSSProperties = { background: P.surface, borderRadius: '24px 24px 0 0', display: 'flex', flexDirection: 'column', maxHeight: '92vh', width: '100%', overflow: 'hidden', position: 'relative' };
        const grab = <div style={{ padding: '11px 0 4px', flexShrink: 0 }}><div style={{ width: 38, height: 4, borderRadius: 99, background: P.line, margin: '0 auto' }} /></div>;
        if (loading) return <div style={sheet}>{grab}<div style={{ padding: 40, textAlign: 'center', color: P.inkMuted }}>Loading…</div></div>;
        if (result)  return <div style={sheet}>{grab}<Success sheet /></div>;
        return (
            <div style={sheet}>
                {grab}
                <Lightbox />
                <div style={{ flex: 1, overflowY: 'auto', padding: '8px 16px 12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 13 }}>
                        <div style={{ fontSize: 18, fontWeight: 800, color: P.ink, fontFamily: PJK }}>{headerTitle}</div>
                        <span style={{ fontSize: 11, fontWeight: 700, color: P.inkMuted }}>{!s.from ? '' : N === 0 ? '0 days' : daysLabel(N)}</span>
                    </div>
                    {!isView && <div style={{ marginBottom: 13 }}><TypeSelector /></div>}
                    <div style={{ display: isView ? 'none' : 'flex', gap: 8, marginBottom: 10 }}>
                        {[{ label: 'Today', iso: today }, { label: 'Tomorrow', iso: tomorrow }].map(({ label, iso }) => {
                            const active = s.from === iso && s.to === iso;
                            const off = blockedDates.has(iso) || (iso === today && todayDone);
                            return (
                                <button key={label} aria-pressed={active} onClick={() => pickQuick(iso)} disabled={off}
                                    style={{ padding: '6px 16px', borderRadius: 99, border: `1.5px solid ${active ? ACCENT : P.line}`, background: active ? rgba(ACCENT, 0.10) : P.surface, color: active ? ACCENT : off ? P.inkDisabled : P.inkBody, fontSize: 13, fontWeight: active ? 700 : 500, cursor: off ? 'not-allowed' : 'pointer', opacity: off ? 0.5 : 1 }}>
                                    {label}
                                </button>
                            );
                        })}
                    </div>
                    <LeaveCalendar {...calendarProps} small />
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 11, padding: '10px 12px', border: `1px solid ${P.line}`, borderRadius: 11 }}>
                        <span style={{ fontSize: 12.5, color: P.inkBody }}><span style={{ color: P.inkFaint }}>Dates: </span><strong>{!s.from ? 'None' : s.to && s.to !== s.from ? `${fmt(s.from)} → ${fmt(s.to)}` : fmt(s.from)}</strong></span>
                        <span style={{ fontSize: 13, fontWeight: 700, color: P.ink }}>{!s.from ? '—' : N === 0 ? '0 days' : daysLabel(N)}</span>
                    </div>
                    <HalfDay />
                    <div style={{ marginTop: 11 }}>{isView ? <ViewBreakdown /> : <Allocation compact />}</div>
                    <div style={{ marginTop: 11 }}><SickConfirm /></div>
                    {isPenaltyActive && sameDayPenalty && (
                        <div style={{ marginTop: 11, padding: '11px 13px', borderRadius: 11, border: '1px solid #f5c518', background: '#fffbea' }}>
                            <div style={{ fontSize: 13, fontWeight: 700, color: '#7a5c00', marginBottom: 5 }}>Late Leave Apply Notice</div>
                            <p style={{ fontSize: 12, color: P.inkBody, margin: '0 0 8px' }}>
                                This leave request is being submitted after the{' '}
                                <strong>{fmtCutoff(sameDayPenalty.cutoffTime)}</strong> same-day deadline.
                                As per company policy, a{' '}
                                <strong>
                                    {sameDayPenalty.penaltyType === 'halfDaySalaryDeduction'
                                        ? `${penaltyDayWord} salary deduction (Loss of Pay)`
                                        : sameDayPenalty.penaltyType === 'halfPaidLeave'
                                        ? `${penaltyDayWord} paid leave deduction`
                                        : `${currencyPrefix()}${(sameDayPenalty.fixedDeductionAmount ?? 0).toLocaleString(getCurrencyLocale())} salary deduction`}
                                </strong>{' '}
                                will be automatically applied to this request.
                            </p>
                            <button role="checkbox" aria-checked={penaltyAck} onClick={() => setPenaltyAck(v => !v)}
                                style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                                <span style={{ width: 18, height: 18, borderRadius: 4, border: penaltyAck ? 'none' : '1.5px solid #c9a100', background: penaltyAck ? '#c9a100' : '#fff', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
                                    {penaltyAck ? '✓' : ''}
                                </span>
                                <span style={{ fontSize: 12, fontWeight: 600, color: '#7a5c00' }}>I acknowledge the late apply penalty</span>
                            </button>
                        </div>
                    )}
                    {!isView && (
                        <textarea value={s.reason} onChange={e => setS(p => ({ ...p, reason: e.target.value }))} placeholder="Reason (optional)…"
                            style={{ width: '100%', minHeight: 48, resize: 'none', border: `1px solid ${P.line}`, borderRadius: 11, padding: '10px 12px', fontSize: 13, outline: 'none', marginTop: 11, lineHeight: 1.5 }} />
                    )}
                    <div style={{ marginTop: 8 }}><Attachments idSuffix="m" /></div>
                    <div style={{ marginTop: 12 }}><ApprovalFlowView compact /></div>
                </div>
                <div style={{ flexShrink: 0, padding: '11px 16px 16px', borderTop: `1px solid ${P.lineSoft}`, background: P.surface }}>
                    <div style={{ marginBottom: 10 }}><Financial compact /></div>
                    {/* Blocking reasons — mobile parity with the desktop rail. Without these, the
                        Submit button just disabled silently on an overlap with no explanation. */}
                    <BlockingAlerts spaced />
                    {isView && reviewActions && <div style={{ marginBottom: 10 }}>{reviewActions}</div>}
                    {error && <div style={{ ...errBoxOf(P.dark), marginBottom: 10 }}>{error}</div>}
                    <Button size="lg" className="w-full" disabled={primaryDisabled} onClick={onPrimary}>
                        {primaryLabel}
                    </Button>
                </div>
            </div>
        );
    }

    // ── Desktop layout ────────────────────────────────────────────────────────
    const card: React.CSSProperties = { width: 960, maxWidth: '100%', background: P.surface, borderRadius: 16, overflow: 'hidden', boxShadow: P.shadow, position: 'relative' };
    if (loading) return <div style={card}><Header /><div style={{ padding: 48, textAlign: 'center', color: P.inkMuted }}>Loading…</div></div>;
    if (result)  return <div style={card}><Header /><Success /></div>;
    return (
        <div style={card}>
            <Header />
            <Lightbox />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 332px' }}>
                {/* Left — form */}
                <div style={{ padding: '22px 24px', maxHeight: '78vh', overflowY: 'auto' }}>
                    {/* "Apply using" is the allocation-strategy chooser for a NEW request. In view
                        mode there is nothing to allocate — the ViewBreakdown on the right shows what
                        was actually booked — so it (and the applicant chrome below) is hidden. */}
                    {!isView && (
                        <>
                            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', color: P.inkFaint, marginBottom: 10, fontFamily: PJK }}>Apply using</div>
                            <TypeSelector />
                        </>
                    )}
                    <div style={{ display: isView ? 'none' : 'flex', gap: 8, marginTop: 16, marginBottom: 4 }}>
                        {[{ label: 'Today', iso: today }, { label: 'Tomorrow', iso: tomorrow }].map(({ label, iso }) => {
                            const active = s.from === iso && s.to === iso;
                            const off = blockedDates.has(iso) || (iso === today && todayDone);
                            return (
                                <button key={label} aria-pressed={active} onClick={() => pickQuick(iso)} disabled={off}
                                    style={{ padding: '6px 16px', borderRadius: 99, border: `1.5px solid ${active ? ACCENT : P.line}`, background: active ? rgba(ACCENT, 0.10) : P.surface, color: active ? ACCENT : off ? P.inkDisabled : P.inkBody, fontSize: 13, fontWeight: active ? 700 : 500, cursor: off ? 'not-allowed' : 'pointer', opacity: off ? 0.5 : 1 }}>
                                    {label}
                                </button>
                            );
                        })}
                    </div>
                    <div style={{ marginTop: 8 }}><LeaveCalendar {...calendarProps} /></div>
                    <HalfDay />
                    {/* Sick confirm — appears in left column below calendar (matches design) */}
                    {sickPromptShow && <div style={{ marginTop: 12 }}><SickConfirm /></div>}
                    {/* Late leave penalty warning */}
                    {isPenaltyActive && sameDayPenalty && (
                        <div style={{ marginTop: 12, padding: '12px 14px', borderRadius: 11, border: '1px solid #f5c518', background: '#fffbea' }}>
                            <div style={{ fontSize: 13, fontWeight: 700, color: '#7a5c00', marginBottom: 5 }}>Late Leave Apply Notice</div>
                            <p style={{ fontSize: 12.5, color: P.inkBody, margin: '0 0 9px' }}>
                                This leave request is being submitted after the{' '}
                                <strong>{fmtCutoff(sameDayPenalty.cutoffTime)}</strong> same-day deadline.
                                As per company policy, a{' '}
                                <strong>
                                    {sameDayPenalty.penaltyType === 'halfDaySalaryDeduction'
                                        ? `${penaltyDayWord} salary deduction (Loss of Pay)`
                                        : sameDayPenalty.penaltyType === 'halfPaidLeave'
                                        ? `${penaltyDayWord} paid leave deduction`
                                        : `${currencyPrefix()}${(sameDayPenalty.fixedDeductionAmount ?? 0).toLocaleString(getCurrencyLocale())} salary deduction`}
                                </strong>{' '}
                                will be automatically applied to this request.
                            </p>
                            <button role="checkbox" aria-checked={penaltyAck} onClick={() => setPenaltyAck(v => !v)}
                                style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                                <span style={{ width: 18, height: 18, borderRadius: 4, border: penaltyAck ? 'none' : '1.5px solid #c9a100', background: penaltyAck ? '#c9a100' : '#fff', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
                                    {penaltyAck ? '✓' : ''}
                                </span>
                                <span style={{ fontSize: 12, fontWeight: 600, color: '#7a5c00' }}>I acknowledge the late apply penalty</span>
                            </button>
                        </div>
                    )}
                    {/* Remarks — an applicant input; view mode shows the persisted remark inside
                        the ViewBreakdown instead. */}
                    {!isView && (
                        <div style={{ marginTop: 14 }}>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: P.inkBody, marginBottom: 6 }}>Remarks</label>
                            <textarea value={s.reason} onChange={e => setS(p => ({ ...p, reason: e.target.value }))} placeholder="Add a note for your manager (optional)…"
                                style={{ width: '100%', minHeight: 58, resize: 'none', border: `1px solid ${P.line}`, borderRadius: 11, padding: '10px 13px', fontSize: 13.5, color: P.ink, outline: 'none', lineHeight: 1.5 }} />
                        </div>
                    )}
                    <div style={{ marginTop: 12 }}><Attachments idSuffix="d" /></div>
                </div>

                {/* Right — summary rail */}
                <div style={{ background: '#f6f7f9', borderLeft: '1px solid #ececed', padding: 20, display: 'flex', flexDirection: 'column', gap: 13, maxHeight: '78vh', overflowY: 'auto' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', color: P.inkFaint, fontFamily: PJK }}>Leave summary</div>

                    {/* Dates + sandwich note */}
                    <div style={railCardSt()}>
                        <CardHead icon="📅" title="Dates & Duration" tint={ACCENT} />
                        <DRow label="Dates" value={!s.from ? 'None' : s.to && s.to !== s.from ? `${fmt(s.from)} → ${fmt(s.to)}` : fmt(s.from)} />
                        <DRow label="Chargeable days" value={!s.from ? '—' : N === 0 ? '0 days' : daysLabel(N)} mt />
                        {sandwichDays > 0 && (
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 7, marginTop: 9, paddingTop: 9, borderTop: `1px solid ${P.lineSoft}` }}>
                                <span style={{ width: 12, height: 12, borderRadius: 3, background: 'repeating-linear-gradient(45deg,#fbf0d9 0 3px,#f6e4be 3px 6px)', flexShrink: 0, marginTop: 1 }} />
                                <span style={{ fontSize: 11.5, color: '#8a5a1e', fontWeight: 500, lineHeight: 1.4 }}>{daysLabel(sandwichDays)} of weekend/holiday between your dates — excluded from salary (sandwich rule). Not added to your leave balance.</span>
                            </div>
                        )}
                    </div>

                    {/* Allocation */}
                    {isView ? <ViewBreakdown /> : <Allocation />}
                    {/* Financial impact */}
                    <Financial />
                    {/* Overlap / block errors */}
                    <BlockingAlerts />
                    {/* Approval flow */}
                    <ApprovalFlowView />
                    {error && <div style={errBoxOf(P.dark)}>{error}</div>}

                    {/* Primary action — sticky so it's always visible without scrolling the rail. */}
                    <div style={{ position: 'sticky', bottom: 0, zIndex: 2, marginTop: 'auto', paddingTop: 12, paddingBottom: 2, background: '#f6f7f9', borderTop: '1px solid #ececed' }}>
                        {isView && reviewActions && <div style={{ marginBottom: 10 }}>{reviewActions}</div>}
                        <Button size="lg" className="w-full" disabled={primaryDisabled} onClick={onPrimary}>
                            {primaryLabel}
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ── Tiny shared atoms ─────────────────────────────────────────────────────────
/** `P` is passed rather than read from a hook: this is a module-scope style helper, not a component. */
const pillSt = (sel: boolean, color: string, P: LeavePalette): React.CSSProperties => ({
    display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 13px', borderRadius: 999,
    cursor: 'pointer', fontSize: 12.5, fontWeight: 700, whiteSpace: 'nowrap',
    border: sel ? `1.5px solid ${color}` : `1px solid ${P.line}`,
    background: sel ? `rgba(${parseInt(color.slice(1,3),16)},${parseInt(color.slice(3,5),16)},${parseInt(color.slice(5,7),16)},0.08)` : P.surface,
    color: sel ? color : P.inkBody,
});

