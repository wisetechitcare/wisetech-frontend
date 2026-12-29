import dayjs from 'dayjs';

import type { PunchLocation } from '@/components/common/punch-location/PunchLocationCard';
import type { PunchPurpose } from '@/components/common/punch-purpose/PunchPurposeCard';
import type { SemanticTone } from '@app/theme/tokens';
import { PUNCH_PURPOSE_LABEL, PunchPurposeType, WORKING_METHOD_TYPE } from '@constants/attendance';
import { formatDate, formatDateRange, formatTime } from '@utils/dateFormats';
import type { ItemSummary } from '../InboxItem';

/** What the inbox API sends for one attendance request (approvalService.mapAttendanceDetail). */
export interface AttendanceRequestDetails {
    subType?: 'Check-In' | 'Check-Out' | 'Regularization' | null;
    dateFrom?: string | null;
    checkIn?: string | null;
    checkOut?: string | null;
    reason?: string | null;
    description?: string | null;
    checkInLocation?: string | null;
    checkOutLocation?: string | null;
    checkInCoords?: PunchLocation['coords'];
    checkOutCoords?: PunchLocation['coords'];
    checkInMethod?: string | null;
    checkOutMethod?: string | null;
    isPunchApproval?: boolean;
    isAdminRaised?: boolean;
    purposeType?: PunchPurposeType | null;
    purposeLabel?: string | null;
    purposeLeadId?: string | null;
    purposeNote?: string | null;
}

/**
 * `subType` is not something the employee typed — the backend derives it from which punches the
 * request carries (checkIn only / checkOut only / both). "Regularization" is the word the HR
 * system uses for that; it is not a word most people know, and the approver reading the card is
 * being asked to decide on it. These say what is actually being asked for.
 */
const CORRECTION_TITLES: Record<string, string> = {
    'Check-In': 'Check-in Correction',
    'Check-Out': 'Check-out Correction',
    Regularization: 'Attendance Correction',
};

const PUNCH_TITLES: Record<string, string> = {
    'Check-In': 'Check-in',
    'Check-Out': 'Check-out',
    Regularization: 'Attendance',
};

const METHOD_TONE: Record<string, SemanticTone> = {
    [WORKING_METHOD_TYPE.OFFICE]: 'neutral',
    [WORKING_METHOD_TYPE.ON_SITE]: 'cyan',
    [WORKING_METHOD_TYPE.REMOTE]: 'indigo',
};

const workedSpan = (from?: string | null, to?: string | null): string | null => {
    if (!from || !to) return null;
    const mins = dayjs(to).diff(dayjs(from), 'minute');
    if (!Number.isFinite(mins) || mins <= 0) return null;
    const [h, m] = [Math.floor(mins / 60), mins % 60];
    return m ? `${h}h ${m}m` : `${h}h`;
};

const punchLocation = (label: string, place?: string | null, coords?: PunchLocation['coords']): PunchLocation | null =>
    place?.trim() || coords ? { label, place, coords: coords ?? null } : null;

/** "On-site", or "On-site → Hybrid" when the day ended in a different mode than it started. */
const workMode = (checkInMethod?: string | null, checkOutMethod?: string | null): string | null => {
    const modes = [checkInMethod, checkOutMethod].filter((m): m is string => Boolean(m));
    const distinct = Array.from(new Set(modes));
    return distinct.length ? distinct.join(' → ') : null;
};

const titleOf = (d: AttendanceRequestDetails): string => {
    const subType = d.subType ?? 'Regularization';
    if (!d.isPunchApproval) return CORRECTION_TITLES[subType] ?? 'Attendance Correction';
    const method = subType === 'Check-Out' ? d.checkOutMethod : d.checkInMethod;
    return [method, PUNCH_TITLES[subType]].filter(Boolean).join(' ');
};

const purposeOf = (d: AttendanceRequestDetails): PunchPurpose | undefined =>
    d.purposeType
        ? { type: d.purposeType, label: d.purposeLabel ?? null, leadId: d.purposeLeadId ?? null, note: d.purposeNote ?? null }
        : undefined;

/** One attendance request as the inbox card and the detail dialog show it. */
export function summariseAttendance(d: AttendanceRequestDetails): ItemSummary {
    // `checkIn`/`checkOut` are full ISO instants; printed as-is they repeat the date in the wrong format.
    const day = d.dateFrom ?? d.checkIn ?? d.checkOut;
    const inAt = d.checkIn ? formatTime(d.checkIn) : null;
    const outAt = d.checkOut ? formatTime(d.checkOut) : null;
    const worked = workedSpan(d.checkIn, d.checkOut);
    const mode = workMode(d.checkInMethod, d.checkOutMethod);
    const purpose = purposeOf(d);

    const facts = [
        day ? formatDateRange(dayjs(day), dayjs(day), true) : null,
        inAt ? `In ${inAt}` : null,
        outAt ? `Out ${outAt}` : null,
        worked ? `${worked} total` : null,
    ].filter((f): f is string => Boolean(f));

    const rows = [
        day ? { label: 'Date', value: formatDate(day) } : null,
        { label: 'Check-in', value: inAt ?? 'Not requested' },
        { label: 'Check-out', value: outAt ?? 'Not requested' },
        worked ? { label: 'Hours', value: worked } : null,
        mode ? { label: 'Work mode', value: mode } : null,
    ].filter((r): r is { label: string; value: string } => r !== null);

    const chips: NonNullable<ItemSummary['chips']> = [];
    if (mode) chips.push({ label: mode, tone: METHOD_TONE[d.checkInMethod ?? d.checkOutMethod ?? ''] ?? 'neutral' });
    if (purpose && purpose.type !== PunchPurposeType.OTHER) chips.push({ label: PUNCH_PURPOSE_LABEL[purpose.type], tone: 'brand' });
    if (d.isAdminRaised) chips.push({ label: 'Raised by admin', tone: 'warning' });

    const locations = [
        d.checkIn ? punchLocation('Check-in location', d.checkInLocation, d.checkInCoords) : null,
        d.checkOut ? punchLocation('Check-out location', d.checkOutLocation, d.checkOutCoords) : null,
    ].filter((l): l is PunchLocation => l !== null);

    return {
        title: titleOf(d),
        facts,
        rows,
        chips,
        locations,
        purpose,
        note: d.reason || d.description,
    };
}
