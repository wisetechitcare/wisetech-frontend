import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import type { CSSProperties } from 'react';
import { X } from 'lucide-react';

import ApprovalStatusTracker from '@/app/pages/approvals/ApprovalStatusTracker';
import {
    ACCENT, AMBER, RED, RED_DARK, GREEN, PJK,
    isoOf, expandRange, errBoxOf, LockGlyph, Toggle, DRow,
} from './apply-leave/tokens';
import ApplyLeaveCalendar, { type ApplyLeaveCalendarProps } from './apply-leave-calendar/ApplyLeaveCalendar';
import Button from '@/components/common/button/Button';
import IconButton from '@/components/common/button/IconButton';
import { Item } from '@/ds/ui/item';
import { SmartAvatar } from '@/ds/ui/smart-avatar';

import { RootState } from '@/redux/store';
import {
  type ApplyLeaveState, LatePenalty, type LeaveResult, type RawLeave, TodayPunch, useApplyLeave,
} from './useApplyLeave';
import type { ApprovalChainLevel, LeaveApprovalStatus } from '@/services/employee';
import { fetchSandwichPreview } from '@/services/sandwichRule';
import { getSocket } from '@/utils/socketClient';
import { parseWorkingDays } from '@/utils/workingDays';
import { formatCurrencyDecimal, getCurrencyLocale, currencyPrefix } from '@/utils/currency';
import { rgba, resolveLeaveTypeColor } from '@/utils/leaveTypeColors';
import { accrualWindowAsOf, fiscalStartYearOfDay, poolAllowanceTillNow } from '@/utils/balanceProgressUtils';
import { pressableProps } from '@/app/modules/common/components/ui/a11y';
import { resolveCalendarAppearance } from '@/app/pages/employee/attendance/personal/views/overview/calendar/appearance';
import {
  type ApplyLeaveProps, type AttachmentsProps, type BlockingAlertsProps, type BoundaryHalfProps, type CardHeadProps, type CompactProps, LeaveDialogMode, type SessionButtonsProps, type SuccessProps,
} from './apply-leave/apply-leave-types';
import { useLeavePalette, type LeavePalette } from './apply-leave/theme';
import { HalfDaySession } from '@/models/employee';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';
import { LeaveTypes } from '@/constants/attendance';

const DANGER_TINT = { '--tint': 'var(--cta-danger)' } as CSSProperties;
const ON_HEADER_TINT = { '--tint': 'white', '--tint-ink': 'white' } as CSSProperties;

const BLANK: ApplyLeaveState = {
    from: null, to: null, isHalfDay: false, halfDaySession: null, firstDayHalf: null, lastDayHalf: null,
    leaveTypeId: undefined, leaveTypeName: undefined, excludeSick: false, reason: '', files: [],
};

const UNPAID_EDGE = '#eccdd2';
const UNPAID_TINT = (P: { dark: boolean }) => (P.dark ? 'rgba(166,70,82,.16)' : '#fbeef0');

const HALF_RESET: Partial<ApplyLeaveState> = { isHalfDay: false, halfDaySession: null, firstDayHalf: null, lastDayHalf: null };

const fmt       = (iso?: string | null) => iso ? new Date(String(iso).slice(0, 10) + 'T00:00:00').toLocaleString('en-US', { month: 'short', day: 'numeric' }) : '—';
const daysLabel = (n: number) => n === 1 ? '1 day' : `${n} days`;

function useIsMobile(bp = 768) {
    const [m, setM] = useState<boolean>(() => typeof window !== 'undefined' ? window.innerWidth < bp : false);
    useEffect(() => { const f = () => setM(window.innerWidth < bp); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, [bp]);
    return m;
}

const fmtCutoff = (hhmm: string): string => {
    const [h, m] = hhmm.split(':').map(Number);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
};

export default function ApplyLeave({ onClose, mode = LeaveDialogMode.APPLY, existing, onEdit, onDeleteSegment, initialDate, target, reviewActions, approvalInstanceId }: ApplyLeaveProps) {
    useEffect(() => {
        if (!document.getElementById('__pjs-font')) {
            const l = document.createElement('link');
            l.id = '__pjs-font'; l.rel = 'stylesheet';
            l.href = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap';
            document.head.appendChild(l);
        }
    }, []);

    const ceId                 = useSelector((s: RootState) => s.employee.currentEmployee?.id) || '';
    const ceBranchId           = useSelector((s: RootState) => s.employee.currentEmployee?.branchId) || undefined;
    const ceDoj                = useSelector((s: RootState) => s.employee.currentEmployee?.dateOfJoining) || undefined;
    const ceWod                = useSelector((s: RootState) => s.employee.currentEmployee?.branches?.workingAndOffDays);
    const employeeId           = target?.employeeId || ceId;
    const branchId             = target?.branchId ?? ceBranchId;
    // Never fall back to the admin's own joining date: it drives the probation rule, which forces leave to Unpaid.
    const isSelfTarget         = !target?.employeeId || target.employeeId === ceId;
    const dateOfJoiningRaw     = isSelfTarget ? (target?.dateOfJoining ?? ceDoj) : target?.dateOfJoining;
    const workingAndOffDaysRaw = target?.workingAndOffDays ?? ceWod;
    const publicHolidays       = useSelector((s: RootState) => s.attendanceStats?.publicHolidays);
    const personalLeaves       = useSelector((s: RootState) => s.leaves.personalLeaves);
    const customColors = useSelector((s: RootState) => s.customColors);
    const calendarAppearance = useMemo(() => resolveCalendarAppearance(customColors), [customColors]);

    const dateOfJoining = dateOfJoiningRaw ? String(dateOfJoiningRaw).slice(0, 10) : null;
    const workingAndOffDays = useMemo<Record<string, string>>(
        () => parseWorkingDays(workingAndOffDaysRaw),
        [workingAndOffDaysRaw],
    );
    const holidays = useMemo(
        () => (publicHolidays || []).map((h) => String(h?.date ?? '').slice(0, 10)).filter(Boolean),
        [publicHolidays],
    );
    const colorOf = (name: string): string => resolveLeaveTypeColor(name, customColors?.leaveTypes);
    const autoSwatch = `linear-gradient(135deg, ${colorOf(LeaveTypes.CASUAL_LEAVE)}, ${colorOf(LeaveTypes.SICK_LEAVE)}, ${colorOf(LeaveTypes.ANNUAL_LEAVE)})`;

    const isMobile  = useIsMobile();
    const P = useLeavePalette();
    const { loading, submitting, refresh, loadLopEstimate, lopLoading, todayPunch, types, balances, priority, chain, myLeaves, holidayInfo, preview, submit, update, fetchStatus, lopPerDay, sameDayPenalty, accrualWindow, totalPaidAllocated, carriedForwardPaid, usedPaidLeaves, probationActive } = useApplyLeave({
        employeeId, branchId, dateOfJoining, workingAndOffDays, holidays,
    });

    // Hides the figures only; the server applies the probation rule.
    const hidePaidFigures = probationActive;

    const blockedDates = useMemo(() => {
        const s = new Set<string>();
        [...(personalLeaves || []), ...(myLeaves || [])].forEach((l: RawLeave) => {
            if (Number(l?.status ?? l?.leaveStatus ?? 0) === 2) return;
            const from = String(l?.dateFrom ?? l?.fromDate ?? '').slice(0, 10);
            const to   = String(l?.dateTo   ?? l?.toDate   ?? from).slice(0, 10);
            if (/^\d{4}-\d{2}-\d{2}$/.test(from)) expandRange(from, /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : from).forEach(d => s.add(d));
        });
        // A request never overlaps itself.
        if (existing?.dateFrom) {
            const ef = existing.dateFrom.slice(0, 10);
            const et = (existing.dateTo || existing.dateFrom).slice(0, 10);
            if (/^\d{4}-\d{2}-\d{2}$/.test(ef)) expandRange(ef, /^\d{4}-\d{2}-\d{2}$/.test(et) ? et : ef).forEach(d => s.delete(d));
        }
        return s;
    }, [personalLeaves, myLeaves, existing]);

    const [s,             setS]             = useState<ApplyLeaveState>(BLANK);
    const [month,         setMonth]         = useState<string>(() => isoOf(new Date()).slice(0, 7));
    const [sickConfirmed, setSickConfirmed] = useState<null | boolean>(null);
    const [lopAck,        setLopAck]        = useState<boolean>(false);
    const [penaltyAck,    setPenaltyAck]    = useState<boolean>(false);
    const [priorityOpen,  setPriorityOpen]  = useState<boolean>(false);
    const [editing,       setEditing]       = useState<boolean>(mode === LeaveDialogMode.EDIT);
    const isView = mode === LeaveDialogMode.VIEW && !editing;
    const isEdit = mode === LeaveDialogMode.EDIT || editing;
    const canEditExisting = existing?.status === undefined || existing.status === 0;
    const [result,        setResult]        = useState<LeaveResult | null>(null);
    const [status,        setStatus]        = useState<LeaveApprovalStatus | null>(null);
    const [error,         setError]         = useState<string | null>(null);
    const [pv,            setPv]            = useState<{ url: string; name: string; isImage: boolean } | null>(null);

    const reshape = (patch: Partial<ApplyLeaveState>) => { if (isView) return; setS(p => ({ ...p, ...patch })); setSickConfirmed(null); setLopAck(false); setPenaltyAck(false); };
    useEffect(() => {
        if ((mode === LeaveDialogMode.VIEW || mode === LeaveDialogMode.EDIT) && existing?.dateFrom) {
            // The form shows, and books again, the half days the request was saved with.
            const segs = existing.segments ?? [];
            const firstHalfSeg = segs.find(sg => sg.isHalfDay && sg.dateFrom === existing.dateFrom);
            const lastHalfSeg = segs.find(sg => sg.isHalfDay && (sg.dateTo ?? sg.dateFrom) === (existing.dateTo || existing.dateFrom));
            setS(p => ({
                ...p, from: existing.dateFrom, to: existing.dateTo || existing.dateFrom, reason: existing.reason ?? '',
                isHalfDay: !!existing.isHalfDay, halfDaySession: existing.halfDaySession ?? null,
                firstDayHalf: firstHalfSeg?.halfDaySession ?? null,
                lastDayHalf: lastHalfSeg?.halfDaySession ?? null,
            }));
            setMonth(existing.dateFrom.slice(0, 7));
        } else if (mode === LeaveDialogMode.APPLY && initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)) {
            setS(p => ({ ...p, from: initialDate, to: initialDate }));
            setMonth(initialDate.slice(0, 7));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const holidayNameByDate = useMemo(
        () => new Map([...holidays, ...holidayInfo.dates].map((iso) => [iso, holidayInfo.names[iso] ?? ''])),
        [holidays, holidayInfo],
    );
    const unpaidLabel = useMemo(() => balances.find(b => !b.isPaid)?.leaveType ?? 'Unpaid', [balances]);
    const allocSubtitle = useMemo(
        () => (priority.length ? [...priority, unpaidLabel] : ['Unpaid']).join(' → '),
        [priority, unpaidLabel],
    );
    const allowedThrough = useMemo(() => {
        const effIso = s.to || s.from;
        const d = effIso ? new Date(effIso + 'T00:00:00') : new Date();
        const dayIso = effIso || isoOf(d);
        // Mirrors the server: only the paid leave accrued by the leave's last day can be booked.
        const accrual = accrualWindowAsOf(accrualWindow, fiscalStartYearOfDay(dayIso), dayIso);
        // Carried-forward days are open from day one.
        const days = poolAllowanceTillNow({ totalPaidAllocated, carriedForwardPaid }, accrual);
        return {
            days,
            used: usedPaidLeaves,
            remaining: Math.max(0, days - usedPaidLeaves),
            monthLabel: d.toLocaleString('en-US', { month: 'short' }),
            monthLong: d.toLocaleString('en-US', { month: 'long', year: 'numeric' }),
            dated: !!effIso,
        };
    }, [s.from, s.to, totalPaidAllocated, carriedForwardPaid, usedPaidLeaves, accrualWindow]);
    const today      = isoOf(new Date());
    // Backdating reaches the start of the fiscal year; the late-apply penalty covers it.
    const fyStart = useMemo(() => {
        const n = new Date();
        return `${n.getMonth() >= 3 ? n.getFullYear() : n.getFullYear() - 1}-04-01`;
    }, []);
    // Checked in: only the PM half is left. Checked in and out: nothing is left to take.
    const todayDone   = mode === LeaveDialogMode.APPLY && todayPunch === TodayPunch.DONE;
    const todayHalfPM = mode === LeaveDialogMode.APPLY && todayPunch === TodayPunch.IN && s.from === today;
    useEffect(() => {
        if (!todayHalfPM) return;
        setS(p => p.to && p.to !== p.from
            ? (p.firstDayHalf === HalfDaySession.PM ? p : { ...p, firstDayHalf: HalfDaySession.PM })
            : (p.isHalfDay && p.halfDaySession === HalfDaySession.PM ? p : { ...p, isHalfDay: true, halfDaySession: HalfDaySession.PM }));
    }, [todayHalfPM, s.from, s.to]);

    const isPenaltyActive = useMemo(() => {
        if (!sameDayPenalty?.enabled || s.isHalfDay || !s.from) return false;
        if (s.from < today) return true;
        if (s.from !== today) return false;
        // Mirrors the late-apply rule of the server.
        const [cutH, cutM] = sameDayPenalty.cutoffTime.split(':').map(Number);
        const now = new Date();
        return now.getHours() > cutH || (now.getHours() === cutH && now.getMinutes() >= cutM);
    }, [sameDayPenalty, s.from, s.isHalfDay, today]);
    useEffect(() => { if (!isPenaltyActive) setPenaltyAck(false); }, [isPenaltyActive]);
    const penaltyDayWord = sameDayPenalty?.penaltyDays === 1 ? 'full-day' : 'half-day';

    // The rule engine of the server decides which days between are docked.
    const [sandwichExcluded, setSandwichExcluded] = useState<string[]>([]);
    useEffect(() => {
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
    }, [isView, s.from, s.to, s.isHalfDay, employeeId]);

    // The edited request's own days are credited back first, or its leave type looks used up.
    const creditBack = useMemo(
        () => (isEdit && existing?.segments?.length
            ? existing.segments.map(seg => ({ leaveType: seg.leaveType, days: seg.days, isPaid: seg.isPaid }))
            : []),
        [isEdit, existing],
    );
    const alloc = useMemo(
        () => (isView && existing?.segments?.length)
            ? null
            : preview({ ...s, excludeSick: sickConfirmed === false }, sandwichExcluded, creditBack),
        [isView, existing, s, sickConfirmed, preview, sandwichExcluded, creditBack],
    );
    const segByDate = useMemo(() => {
        const map = new Map<string, { leaveType: string; isPaid: boolean }>();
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
    // The server accepts a half day at the edge of a range only with automatic allocation.
    const boundaryHalfNeedsAuto = !isSingleDay && !!(s.firstDayHalf || s.lastDayHalf) && !!s.leaveTypeId;
    const canSubmit = !!s.from && N > 0 && !alloc?.blocked && !overlapConflict &&
        !(s.isHalfDay && !s.halfDaySession) && !sickPromptShow && !(unpaidDays > 0 && !lopAck) &&
        !boundaryHalfNeedsAuto && (!isPenaltyActive || penaltyAck);

    const sandwichDateSet = useMemo(() => new Set(sandwichExcluded), [sandwichExcluded]);

    const onSubmit = async () => {
        if (!canSubmit) return; setError(null);
        try {
            const editId = existing?.id ?? existing?.requestGroupId;
            const r = (isEdit && editId)
                ? await update(editId, { ...s, excludeSick: sickConfirmed === false })
                : await submit({ ...s, excludeSick: sickConfirmed === false });
            setResult(r ?? null);
            const reqId = r?.requestGroupId ?? r?.id ?? existing?.requestGroupId;
            if (reqId) fetchStatus(reqId).then(setStatus).catch(() => {});
            // "Apply Another" has to start from balances that include the leave just booked.
            refresh();
        } catch (e) { setError(e instanceof Error ? e.message : (isEdit ? 'Failed to update leave' : 'Failed to apply for leave')); }
    };
    const applyAnother = () => { setResult(null); setStatus(null); setS(BLANK); setSickConfirmed(null); setLopAck(false); setPenaltyAck(false); setError(null); };

    const headerTitle  = isView ? 'Leave Request' : isEdit ? 'Edit Leave Request' : 'Apply for Leave';
    const primaryLabel = submitting ? (isEdit ? 'Updating…' : 'Submitting…')
        : isView ? (canEditExisting ? 'Edit Request' : 'Close')
        : isEdit ? 'Update Request' : 'Submit Request';
    const primaryDisabled = isView ? false : (!canSubmit || submitting);
    const primaryActive   = isView ? true : canSubmit;
    const onPrimary = () => {
        if (isView) { if (canEditExisting) startEditing(); else onClose(); return; }
        onSubmit();
    };

    const TypeSelector = ({ compact }: CompactProps) => compact ? (
        <button aria-pressed onClick={() => reshape({ leaveTypeId: undefined, leaveTypeName: undefined })} style={pillSt(true, ACCENT, P)}>
            <span style={{ width: 11, height: 11, borderRadius: '50%', background: autoSwatch }} />Auto · paid first
        </button>
    ) : (
        <div style={{ borderRadius: 13, border: `1.5px solid ${ACCENT}`, background: rgba(ACCENT, 0.06), overflow: 'hidden' }}>
            <Item render={<button type="button" />} onClick={() => setPriorityOpen((o) => !o)} className="flex-nowrap"
                style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '13px 14px', cursor: 'pointer', width: '100%', boxSizing: 'border-box', border: 'none', background: 'transparent' }}>
                <span style={{ width: 13, height: 13, borderRadius: '50%', background: autoSwatch, flexShrink: 0 }} />
                <span style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 14.5, fontWeight: 700, color: P.ink }}>Auto · paid first</span>
                    <span style={{ display: 'block', fontSize: 12, color: P.inkFaint, marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {hidePaidFigures ? 'Books as Unpaid during probation' : `Fills ${allocSubtitle}`}
                    </span>
                </span>
                {hidePaidFigures ? (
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
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                                <span style={{ width: 8, height: 8, borderRadius: '50%', background: ACCENT, flexShrink: 0 }} />
                                <span style={{ fontSize: 13.5, fontWeight: 800, color: P.ink, fontFamily: PJK }}>Cumulative Leave Allowance</span>
                            </div>
                            <p style={{ margin: '0 0 12px', fontSize: 12, color: '#7c8085', lineHeight: 1.5 }}>
                                Leaves are distributed across the fiscal year. Allowed usage grows each month — you can use what is allowed till the {allowedThrough.dated ? 'selected' : 'current'} period ({allowedThrough.monthLong}).
                            </p>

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

    const startEditing = () => { if (onEdit) onEdit(); else setEditing(true); };
    const calendarProps: ApplyLeaveCalendarProps = {
        month,
        onMonthChange: setMonth,
        selection: { from: s.from, to: s.to },
        onSelectionChange: isView ? undefined : (selection) => reshape({ ...selection, ...HALF_RESET }),
        onEditRequest: isView && canEditExisting ? startEditing : undefined,
        leaveTypeColors: customColors?.leaveTypes,
        appearance: calendarAppearance,
        today,
        fiscalYearStart: fyStart,
        dateOfJoining,
        isTodayWorked: todayDone,
        isTodayCheckedIn: mode === LeaveDialogMode.APPLY && todayPunch === TodayPunch.IN,
        blockedDates,
        leaveByDate: segByDate,
        sandwichDates: sandwichDateSet,
        holidays: holidayNameByDate,
        workingAndOffDays,
    };

    const SessionButtons = ({ value, onPick, lockPM }: SessionButtonsProps) => (
        <div style={{ display: 'flex', gap: isMobile ? 7 : 8, marginTop: isMobile ? 9 : 8 }}>
            {Object.values(HalfDaySession).map(ss => {
                const off = !!lockPM && ss === HalfDaySession.AM;
                return (
                    <button key={ss} aria-pressed={value === ss} onClick={() => { if (!off) onPick(ss); }} disabled={off}
                        style={{ flex: 1, padding: 9, borderRadius: 9, fontSize: 12, fontWeight: 700, cursor: off ? 'not-allowed' : 'pointer', opacity: off ? 0.45 : 1, border: value === ss ? `1.5px solid ${ACCENT}` : `1px solid ${P.line}`, background: value === ss ? rgba(ACCENT, 0.08) : P.surface, color: value === ss ? ACCENT : P.inkBody }}>
                        {ss === HalfDaySession.AM ? 'First half · AM' : 'Second half · PM'}
                    </button>
                );
            })}
        </div>
    );

    const BoundaryHalf = ({ label, value, onChange, lockPM }: BoundaryHalfProps) => (
        <div style={{ marginTop: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: isMobile ? 12.5 : 13, fontWeight: 600, color: P.ink }}>{label} half <span style={{ color: P.inkFaint, fontWeight: 500 }}>· 0.5 day</span></span>
                <Toggle on={!!value} color={ACCENT} disabled={lockPM} onClick={() => onChange(value ? null : HalfDaySession.AM)} />
            </div>
            {value && <SessionButtons value={value} lockPM={lockPM} onPick={onChange} />}
        </div>
    );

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

    const Allocation = ({ compact }: CompactProps) => (N <= 0 || !alloc) ? null : (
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
        <div className="bg-muted" style={{ border: '1px solid #e3e7ed', borderRadius: isMobile ? 12 : 13, padding: isMobile ? '12px 13px' : '13px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: RED, flexShrink: 0 }} />
                <span style={{ fontSize: 12.5, fontWeight: 700, color: P.ink }}>Includes {daysLabel(sickDays)} of Sick{isMobile ? '' : ' Leave'}</span>
            </div>
            {!isMobile && <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4, lineHeight: 1.45 }}>Sick leave is meant for illness. Use it for these days?</div>}
            <div style={{ display: 'flex', gap: 7, marginTop: isMobile ? 9 : 10 }}>
                <Button size={ButtonSize.SM} className="flex-1" onClick={() => setSickConfirmed(true)}>Yes, sick</Button>
                <Button variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} className="flex-1" onClick={() => setSickConfirmed(false)}>Use other</Button>
            </div>
        </div>
    );

    const CardHead = ({ icon, title, tint, right }: CardHeadProps) => (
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
                                <IconButton icon={<X />} label="Remove this segment" tooltip variant={ButtonVariant.TINTED} size={ButtonSize.XS} style={DANGER_TINT}
                                    onClick={() => onDeleteSegment(seg.id!)} />
                            )}
                        </div>
                    ))}
                </div>
                {existing?.reason && <div style={{ marginTop: 10, fontSize: 12, color: P.inkBody }}><span style={{ fontWeight: 700, color: P.inkFaint }}>Remark: </span>{existing.reason}</div>}
            </div>
        );
    };

    const Financial = ({ compact }: CompactProps) => {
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

    const Attachments = ({ idSuffix }: AttachmentsProps) => isView ? null : (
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
                            <Item render={<button type="button" />} onClick={() => setPv({ url, name: f.name, isImage })} aria-label={`Preview ${f.name}`} className="flex-nowrap border-0 p-0 text-start" style={{ display: 'flex', alignItems: 'center', gap: 9, flex: 1, minWidth: 0, cursor: 'pointer' }}>
                                {isImage
                                    ? <img src={url} alt={f.name} style={{ width: isMobile ? 28 : 30, height: isMobile ? 28 : 30, borderRadius: 7, objectFit: 'cover', border: `1px solid ${P.line}` }} />
                                    : <span style={{ width: isMobile ? 28 : 30, height: isMobile ? 28 : 30, borderRadius: 7, background: rgba(ACCENT, 0.1), color: ACCENT, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>📄</span>}
                                <span style={{ flex: 1, minWidth: 0, fontSize: isMobile ? 12.5 : 13, fontWeight: 600, color: P.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.name}</span>
                                <span style={{ fontSize: 11.5, color: P.inkSubtle, flexShrink: 0 }}>{Math.round(f.size / 1024)} KB</span>
                                {!isMobile && <span style={{ fontSize: 11, color: '#2F5E8C', fontWeight: 700, flexShrink: 0 }}>Preview</span>}
                            </Item>
                            <IconButton icon={<X />} label={`Remove ${f.name}`} variant={ButtonVariant.TINTED} size={ButtonSize.XS} style={DANGER_TINT}
                                onClick={() => setS(p => ({ ...p, files: p.files.filter((_, j) => j !== i) }))} />
                        </div>
                    );
                })}
                <label htmlFor={`leave-files-${idSuffix}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: isMobile ? '9px 12px' : '9px 13px', borderRadius: 10, border: '1px dashed #cdd0d4', color: P.inkMuted, fontSize: isMobile ? 12.5 : 13, fontWeight: 600, cursor: 'pointer', width: 'max-content', marginTop: isMobile ? 8 : 0 }}>
                    ＋ {s.files.length ? 'Add another document' : 'Attach document'}
                </label>
            </div>
        </div>
    );

    const ApprovalChain = ({ compact }: CompactProps) => {
        const displayChain: ApprovalChainLevel[] = chain.length ? chain : [{ level: 1, approverName: 'Reporting manager', approverRole: '', approverId: '', isActive: true }];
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
                                    {!last && <div style={{ width: 2, flexGrow: 1, minHeight: 14, background: P.line, margin: '3px 0' }} />}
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

    const ApprovalFlowView = ({ compact }: CompactProps) =>
        (isView && approvalInstanceId)
            ? <div style={railCardSt()}><ApprovalStatusTracker instanceId={approvalInstanceId} compact /></div>
            : <ApprovalChain compact={compact} />;

    const BlockingAlerts = ({ spaced }: BlockingAlertsProps) => {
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
                <IconButton icon={<X />} label="Close preview" variant={ButtonVariant.TINTED} size={ButtonSize.SM} style={ON_HEADER_TINT} onClick={() => setPv(null)} />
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
        <div className="bg-linear-120/srgb from-(--brand-deep) to-(--brand)" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '15px 22px', borderBottom: '3px solid #3B82F6' }}>
            <div style={{ color: '#fff', fontSize: 16.5, fontWeight: 700, fontFamily: PJK }}>{headerTitle}</div>
            <IconButton icon={<X />} label="Close" variant={ButtonVariant.TINTED} size={ButtonSize.SM} style={ON_HEADER_TINT} onClick={onClose} />
        </div>
    );

    const Success = ({ sheet, result }: SuccessProps) => {
        const unpaidDays = result.unpaidDays ?? 0;
        const segs = (result.segments ?? []).map((x) => `${x.leaveType} ${x.days}`).join(' · ');
        return (
            <div style={{ padding: sheet ? '30px 26px 40px' : '48px 32px 44px', textAlign: 'center' }}>
                <div style={{ width: sheet ? 56 : 58, height: sheet ? 56 : 58, borderRadius: '50%', background: rgba(ACCENT, 0.1), color: ACCENT, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: sheet ? 28 : 30, fontWeight: 700, margin: '0 auto 14px' }}>✓</div>
                <div style={{ fontSize: sheet ? 18 : 21, fontWeight: 800, color: P.ink, fontFamily: PJK }}>Leave request submitted</div>
                <div style={{ color: P.inkMuted, marginTop: 7, fontSize: sheet ? 13 : 14 }}>Routed through {chain.length || 1} approval level(s){chain[0]?.approverName ? ` — starting with ${chain[0].approverName}` : ''}.</div>
                <div style={{ marginTop: 12, fontWeight: 600, color: P.inkBody, fontSize: 13 }}>{segs}</div>
                {unpaidDays > 0 && (
                    <div style={{ color: RED_DARK, marginTop: 6, fontWeight: 600, fontSize: 13 }}>
                        Includes {unpaidDays} unpaid day(s){lopPerDay > 0 ? ` · est. ${formatCurrencyDecimal(unpaidDays * lopPerDay)}` : ''}.
                    </div>
                )}
                {status?.levels && !sheet && (
                    <div style={{ marginTop: 18, textAlign: 'left', maxWidth: 360, margin: '18px auto 0' }}>
                        {status.levels.map((l) => (
                            <div key={l.level} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '6px 0', borderBottom: `1px solid ${P.lineSoft}` }}>
                                <span>{l.level}. {l.approverName ?? chain.find(c => c.level === l.level)?.approverName ?? l.approverId}</span>
                                <span style={{ fontWeight: 700, color: l.status === 'approved' ? GREEN : l.status === 'rejected' ? RED : P.inkSubtle }}>{l.status ?? 'pending'}</span>
                            </div>
                        ))}
                    </div>
                )}
                <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 20 }}>
                    <Button variant={ButtonVariant.OUTLINE} onClick={applyAnother}>Apply Another</Button>
                    <Button onClick={onClose}>Done</Button>
                </div>
            </div>
        );
    };

    if (isMobile) {
        const sheet: React.CSSProperties = { background: P.surface, borderRadius: '24px 24px 0 0', display: 'flex', flexDirection: 'column', maxHeight: '92vh', width: '100%', overflow: 'hidden', position: 'relative' };
        const grab = <div style={{ padding: '11px 0 4px', flexShrink: 0 }}><div style={{ width: 38, height: 4, borderRadius: 99, background: P.line, margin: '0 auto' }} /></div>;
        if (loading) return <div style={sheet}>{grab}<div style={{ padding: 40, textAlign: 'center', color: P.inkMuted }}>Loading…</div></div>;
        if (result)  return <div style={sheet}>{grab}<Success sheet result={result} /></div>;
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
                    <ApplyLeaveCalendar {...calendarProps} />
                    <HalfDay />
                    <div style={{ marginTop: 11 }}>{isView ? <ViewBreakdown /> : <Allocation compact />}</div>
                    <div style={{ marginTop: 11 }}><SickConfirm /></div>
                    {isPenaltyActive && sameDayPenalty && (
                        <div className="bg-warning-soft" style={{ marginTop: 11, padding: '11px 13px', borderRadius: 11, border: '1px solid #f5c518' }}>
                            <div style={{ fontSize: 13, fontWeight: 700, color: '#7a5c00', marginBottom: 5 }}>Late Leave Apply Notice</div>
                            <p style={{ fontSize: 12, color: P.inkBody, margin: '0 0 8px' }}>
                                This leave request is being submitted after the{' '}
                                <strong>{fmtCutoff(sameDayPenalty.cutoffTime)}</strong> same-day deadline.
                                As per company policy, a{' '}
                                <strong>
                                    {sameDayPenalty.penaltyType === LatePenalty.HALF_DAY_SALARY
                                        ? `${penaltyDayWord} salary deduction (Loss of Pay)`
                                        : sameDayPenalty.penaltyType === LatePenalty.HALF_PAID_LEAVE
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
                    <BlockingAlerts spaced />
                    {isView && reviewActions && <div style={{ marginBottom: 10 }}>{reviewActions}</div>}
                    {error && <div style={{ ...errBoxOf(P.dark), marginBottom: 10 }}>{error}</div>}
                    <Button size={ButtonSize.LG} className="w-full" disabled={primaryDisabled} onClick={onPrimary}>
                        {primaryLabel}
                    </Button>
                </div>
            </div>
        );
    }

    const card: React.CSSProperties = { width: 960, maxWidth: '100%', background: P.surface, borderRadius: 16, overflow: 'hidden', boxShadow: P.shadow, position: 'relative' };
    if (loading) return <div style={card}><Header /><div style={{ padding: 48, textAlign: 'center', color: P.inkMuted }}>Loading…</div></div>;
    if (result)  return <div style={card}><Header /><Success result={result} /></div>;
    return (
        <div style={card}>
            <Header />
            <Lightbox />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 332px' }}>
                <div style={{ padding: '22px 24px', maxHeight: '78vh', overflowY: 'auto' }}>
                    {!isView && (
                        <>
                            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', color: P.inkFaint, marginBottom: 10, fontFamily: PJK }}>Apply using</div>
                            <TypeSelector />
                        </>
                    )}
                    <div style={{ marginTop: isView ? 0 : 16 }}><ApplyLeaveCalendar {...calendarProps} /></div>
                    <HalfDay />
                    {sickPromptShow && <div style={{ marginTop: 12 }}><SickConfirm /></div>}
                    {isPenaltyActive && sameDayPenalty && (
                        <div className="bg-warning-soft" style={{ marginTop: 12, padding: '12px 14px', borderRadius: 11, border: '1px solid #f5c518' }}>
                            <div style={{ fontSize: 13, fontWeight: 700, color: '#7a5c00', marginBottom: 5 }}>Late Leave Apply Notice</div>
                            <p style={{ fontSize: 12.5, color: P.inkBody, margin: '0 0 9px' }}>
                                This leave request is being submitted after the{' '}
                                <strong>{fmtCutoff(sameDayPenalty.cutoffTime)}</strong> same-day deadline.
                                As per company policy, a{' '}
                                <strong>
                                    {sameDayPenalty.penaltyType === LatePenalty.HALF_DAY_SALARY
                                        ? `${penaltyDayWord} salary deduction (Loss of Pay)`
                                        : sameDayPenalty.penaltyType === LatePenalty.HALF_PAID_LEAVE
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
                        <div style={{ marginTop: 14 }}>
                            <label htmlFor="leave-remarks" style={{ display: 'block', fontSize: 13, fontWeight: 600, color: P.inkBody, marginBottom: 6 }}>Remarks</label>
                            <textarea id="leave-remarks" value={s.reason} onChange={e => setS(p => ({ ...p, reason: e.target.value }))} placeholder="Add a note for your manager (optional)…"
                                style={{ width: '100%', minHeight: 58, resize: 'none', border: `1px solid ${P.line}`, borderRadius: 11, padding: '10px 13px', fontSize: 13.5, color: P.ink, outline: 'none', lineHeight: 1.5 }} />
                        </div>
                    )}
                    <div style={{ marginTop: 12 }}><Attachments idSuffix="d" /></div>
                </div>

                <div className="bg-background" style={{ borderLeft: '1px solid #ececed', padding: 20, display: 'flex', flexDirection: 'column', gap: 13, maxHeight: '78vh', overflowY: 'auto' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', color: P.inkFaint, fontFamily: PJK }}>Leave summary</div>

                    <div style={railCardSt()}>
                        <CardHead icon="📅" title="Dates & Duration" tint={ACCENT} />
                        <DRow label="Dates" value={!s.from ? 'None' : s.to && s.to !== s.from ? `${fmt(s.from)} → ${fmt(s.to)}` : fmt(s.from)} />
                        <DRow label="Chargeable days" value={!s.from ? '—' : N === 0 ? '0 days' : daysLabel(N)} mt />
                    </div>

                    {isView ? <ViewBreakdown /> : <Allocation />}
                    <Financial />
                    <BlockingAlerts />
                    <ApprovalFlowView />
                    {error && <div style={errBoxOf(P.dark)}>{error}</div>}

                    <div className="bg-background" style={{ position: 'sticky', bottom: 0, zIndex: 2, marginTop: 'auto', paddingTop: 12, paddingBottom: 2, borderTop: '1px solid #ececed' }}>
                        {isView && reviewActions && <div style={{ marginBottom: 10 }}>{reviewActions}</div>}
                        <Button size={ButtonSize.LG} className="w-full" disabled={primaryDisabled} onClick={onPrimary}>
                            {primaryLabel}
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}

const pillSt = (sel: boolean, color: string, P: LeavePalette): React.CSSProperties => ({
    display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 13px', borderRadius: 999,
    cursor: 'pointer', fontSize: 12.5, fontWeight: 700, whiteSpace: 'nowrap',
    border: sel ? `1.5px solid ${color}` : `1px solid ${P.line}`,
    background: sel ? `rgba(${parseInt(color.slice(1,3),16)},${parseInt(color.slice(3,5),16)},${parseInt(color.slice(5,7),16)},0.08)` : P.surface,
    color: sel ? color : P.inkBody,
});

