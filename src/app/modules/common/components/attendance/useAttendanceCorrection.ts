import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dayjs from 'dayjs';
import { useSelector } from 'react-redux';

import type { RootState } from '@/redux/store';
import { createUpdateAttendanceRequest } from '@/services/employee';
import { fetchWorkingMethods } from '@/services/options';
import { useAttendanceCalendar } from '@/hooks/useAttendanceCalendar';
import { validatePreviousDaysAttendance } from '@/utils/attendanceValidation';
import { parseWorkingDays } from '@/utils/workingDays';
import { errorConfirmation, successConfirmation } from '@/utils/modal';
import { apiErrorMessage } from '@/utils/apiError';
import { MUMBAI_TZ, formatTimeString } from '@/utils/date';
import {
  applyKind,
  correctionContextFromDay,
  correctionRefusal,
  emptyDraft,
  firstOpenKind,
  kindBlockedReason,
  nothingLeftToRaise,
  recordedOrderProblem,
  seedDraft,
  validateAttendanceRequest,
  type AttendanceRequestDraft,
  type RequestKind,
} from './attendanceRequest';
import { buildCorrectionPayload, calendarMonthKey, draftFromRequest, type CorrectionMode } from './correctionPayload';

export const CORRECTION_KINDS: readonly RequestKind[] = ['checkin', 'checkout', 'both'];

/** Stored instants only, never display strings. */
export interface EditableAttendanceRequest {
  id: string;
  checkIn?: string | null;
  checkOut?: string | null;
  workingMethodId?: string | null;
  remarks?: string | null;
  status?: number | string | null;
}

export interface CorrectionSaveResult {
  id: string;
  employeeId: string;
  status: number;
  mode: CorrectionMode;
}

export interface UseAttendanceCorrectionArgs {
  open: boolean;
  /** `YYYY-MM-DD` */
  date: string;
  /** Empty until an admin has picked someone. */
  employeeId: string;
  /** Left out to raise a new request. */
  request?: EditableAttendanceRequest | null;
  /** For someone else: the status is chosen and the earlier-days check is skipped. The server decides what is allowed. */
  asAdmin?: boolean;
  preferredKind?: RequestKind;
  location?: { latitude?: number | null; longitude?: number | null } | null;
  successMessage?: string;
  onSaved?: (result: CorrectionSaveResult) => void | Promise<void>;
}

interface GateState {
  checking: boolean;
  blocked: boolean;
  blockingDate: string;
}

const OPEN_GATE: GateState = { checking: false, blocked: false, blockingDate: '' };

export function useAttendanceCorrection(args: UseAttendanceCorrectionArgs) {
  const { open, date, employeeId, request, asAdmin = false, preferredKind, location, successMessage, onSaved } = args;
  const mode: CorrectionMode = request ? 'edit' : 'raise';

  const me = useSelector((s: RootState) => s.employee?.currentEmployee);
  const companyId = me?.companyId ?? '';

  const [methods, setMethods] = useState<Array<{ value: string; label: string }>>([]);
  const [draft, setDraft] = useState<AttendanceRequestDraft>(() => emptyDraft('checkin'));
  const [status, setStatus] = useState<string>('0');
  const [gate, setGate] = useState<GateState>(OPEN_GATE);
  const [attempted, setAttempted] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  // Only while open: without a day this asked the server for `month=Invalid Date`.
  const month = useMemo(() => (open ? calendarMonthKey(date) : ''), [open, date]);
  const { data: calendar, isLoading: loadingDay } = useAttendanceCalendar(month ? employeeId : '', month);
  const day = useMemo(() => calendar?.days?.find((d) => d.date === date) ?? null, [calendar, date]);
  const timezone = calendar?.timezone || me?.branches?.timezone || MUMBAI_TZ;

  const context = useMemo(() => correctionContextFromDay(day, request?.id), [day, request?.id]);
  // The server exempts an admin from the window, so the form must not refuse first.
  const refusal = useMemo(
    () => correctionRefusal(day, (iso) => dayjs(iso).format('D MMM YYYY'), { exemptFromWindow: asAdmin }),
    [day, asAdmin],
  );
  // The halves on an edited request are its own.
  const nothingLeft = mode === 'raise' && nothingLeftToRaise(context);
  const kindBlocked = useCallback((k: RequestKind) => kindBlockedReason(k, context), [context]);

  const record = useMemo(() => (day ? { ...day.actual, workMode: day.workMode } : null), [day]);

  useEffect(() => {
    if (!open || methods.length) return;
    (async () => {
      try {
        const { data: { workingMethods } } = await fetchWorkingMethods();
        setMethods((workingMethods ?? []).map((m: { id: string; type: string }) => ({ value: m.id, label: m.type })));
      } catch {
        // The empty dropdown blocks the form, which is better than a wrong value.
      }
    })();
  }, [open, methods.length]);

  useEffect(() => {
    if (!open) return;
    setAttempted(false);
    setGate(OPEN_GATE);
    setStatus(String(request?.status ?? 0));
  }, [open, date, employeeId, request?.id, request?.status]);

  // Once per opening: seeding again would overwrite a time already typed.
  const seededFor = useRef<string | null>(null);
  useEffect(() => {
    if (!open) {
      seededFor.current = null;
      return;
    }
    if (!employeeId || loadingDay || !methods.length) return;
    const key = `${employeeId}:${date}:${request?.id ?? 'new'}`;
    if (seededFor.current === key) return;
    seededFor.current = key;

    if (request) {
      const fromRequest = draftFromRequest(request, timezone);
      setDraft(seedDraft(fromRequest, fromRequest.kind, { ...record, ...pickTimes(fromRequest) }, methods));
      return;
    }
    const kind = firstOpenKind(CORRECTION_KINDS, context, preferredKind);
    setDraft(seedDraft(emptyDraft(kind), kind, record, methods));
  }, [open, employeeId, date, request, loadingDay, methods, record, context, preferredKind, timezone]);

  // Another kind fills in the half it brings back; every other edit passes through.
  const onDraftChange = useCallback(
    (next: AttendanceRequestDraft) => {
      if (next.kind === draft.kind) return setDraft(next);
      const own = request ? pickTimes(draftFromRequest(request, timezone)) : {};
      setDraft(seedDraft(applyKind(next, next.kind), next.kind, { ...record, ...own }, methods));
    },
    [draft.kind, request, timezone, record, methods],
  );

  // The employee's own obligation, never an admin's.
  useEffect(() => {
    if (!open || asAdmin || !employeeId || employeeId !== me?.id) return;
    let cancelled = false;
    setGate({ checking: true, blocked: false, blockingDate: '' });
    (async () => {
      try {
        const result = await validatePreviousDaysAttendance({
          employeeId,
          selectedDate: date,
          dateOfJoining: String(me?.dateOfJoining ?? ''),
          workingAndOfDays: parseWorkingDays(me?.branches?.workingAndOffDays) || {},
          offDaysForTheBranch: [],
        });
        if (!cancelled) setGate({ checking: false, blocked: !result.canRaiseRequest, blockingDate: result.blockingDate });
      } catch {
        // A failed check must not stop anyone from correcting their attendance.
        if (!cancelled) setGate(OPEN_GATE);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, asAdmin, employeeId, date, me?.id, me?.dateOfJoining, me?.branches?.workingAndOffDays]);

  const blocked = Boolean(refusal) || gate.blocked || nothingLeft;
  const canSubmit = Boolean(employeeId) && !saving && !loadingDay && !gate.checking && !blocked;

  const submit = useCallback(async () => {
    setAttempted(true);

    if (!employeeId) return errorConfirmation('Select who this request is for.');
    if (!companyId) return errorConfirmation('Company ID is missing. Please refresh and try again.');
    if (refusal) return errorConfirmation(refusal);
    if (gate.blocked) return undefined;

    const problem =
      validateAttendanceRequest(draft) ??
      kindBlockedReason(draft.kind, context) ??
      recordedOrderProblem(draft, context, (t) => formatTimeString(t));
    if (problem) return errorConfirmation(problem);

    const effectiveStatus = asAdmin ? Number(status) || 0 : 0;
    let message = 'Attendance request failed. Please try again later.';
    let isError = true;
    setSaving(true);
    try {
      const payload = buildCorrectionPayload({
        mode,
        requestId: request?.id,
        draft,
        date,
        timezone,
        employeeId,
        companyId,
        status: effectiveStatus,
        location,
        updatedById: asAdmin ? me?.id : undefined,
      });
      const res = await createUpdateAttendanceRequest(payload as never, asAdmin);
      isError = false;
      message = successMessage ?? (mode === 'edit' ? 'Attendance request updated.' : 'Attendance request raised.');
      await onSaved?.({
        id: (res as { data?: { id?: string } })?.data?.id || request?.id || '',
        employeeId,
        status: effectiveStatus,
        mode,
      });
    } catch (err) {
      // Once the request is saved, a failed refresh must not read as a failed request.
      if (isError) message = apiErrorMessage(err, message);
    } finally {
      if (isError) {
        errorConfirmation(message);
      } else {
        successConfirmation(message);
      }
      setSaving(false);
    }
    return undefined;
  }, [employeeId, companyId, refusal, gate.blocked, draft, context, asAdmin, status, mode, request?.id, date, timezone, location, me?.id, successMessage, onSaved]);

  return {
    mode,
    asAdmin,
    date,
    employeeId,
    day,
    loadingDay: Boolean(employeeId) && loadingDay,
    timezone,
    methods,
    draft,
    onDraftChange,
    kinds: CORRECTION_KINDS,
    kindBlocked,
    context,
    refusal,
    nothingLeft,
    gate,
    blocked,
    status,
    setStatus,
    attempted,
    saving,
    canSubmit,
    submit,
  };
}

export type AttendanceCorrection = ReturnType<typeof useAttendanceCorrection>;

function pickTimes(d: AttendanceRequestDraft) {
  return {
    ...(d.checkIn ? { checkIn: d.checkIn } : {}),
    ...(d.checkOut ? { checkOut: d.checkOut } : {}),
  };
}
