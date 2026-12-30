import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import dayjs from 'dayjs';
import { useQueryClient } from '@tanstack/react-query';
import { TrendingUp, TriangleAlert } from 'lucide-react';
import { FormDialog } from '@/ds/patterns/form-dialog';
import { RateField } from '@/ds/patterns/rate-field';
import { MonthPickerField } from '@/ds/ui/month-picker-field';
import { Alert, AlertDescription, AlertTitle } from '@/ds/ui/alert';
import { queryKeys } from '@/lib/queryKeys';
import { incrementService, IncrementRecord } from '@services/incrementService';
import { useCurrencyCode } from '@hooks/useCurrency';
import { formatCurrencyRounded, formatPayRate } from '@utils/currency';
import { MIN_VALID_ANNUAL_CTC } from '@utils/ctc';
import { PAY_BASIS_UNIT_OPTIONS, payRateHint, type PayBasis } from '@modules/payroll/payBasis';
import { useDefaultPayBasis } from '@modules/payroll/hooks/useDefaultPayBasis';
import { toast } from '@app/modules/common/components/ui/feedback';
import { PayComparison } from './IncrementSummary';

export interface AddEditIncrementDialogProps {
    open: boolean;
    onClose: () => void;
    employeeId: string;
    employeeName: string;
    /** When set, the dialog edits this record instead of creating a new one. */
    record?: IncrementRecord | null;
    /** Preloaded history for the previous-salary preview. When omitted, the dialog fetches it on open. */
    history?: IncrementRecord[];
    /** Employee's joining date — the picker starts there (nothing can take effect before it). */
    joiningDate?: string | null;
    /** Called after a successful create/update — caller refetches its own data. */
    onSuccess?: () => void;
}

/** Shown under the date while the chosen unit differs from the revision before it (the server enforces it). */
export const BASIS_SWITCH_HINT = 'A pay-type change starts on the 1st of a month';

/**
 * A revision is month-granular: the API stores the 1st of the month (create normalises to it, and this
 * dialog has always sent the 1st). The date is read off the wire string, not through a time zone.
 */
const toMonthStart = (value: string): string => dayjs(String(value).slice(0, 10)).startOf('month').format('YYYY-MM-DD');

const basisOf = (r: IncrementRecord): PayBasis => r.payBasis ?? 'ANNUAL';

/** A row's annual figure: the server's projection, else the legacy monthly x 12. */
const annualOf = (r: IncrementRecord): number => r.annualProjection ?? r.newSalary * 12;

/** A row's rate in its own basis (legacy rows are ANNUAL at their annual CTC). */
const rateOf = (r: IncrementRecord): number => r.rateAmount ?? annualOf(r);

/** A row's pay expressed in `basis`, or null when the browser cannot derive it (hourly/daily need working time). */
const rateIn = (r: IncrementRecord, basis: PayBasis): number | null => {
    if (basisOf(r) === basis) return rateOf(r);
    if (basis === 'ANNUAL') return annualOf(r);
    if (basis === 'MONTHLY') return annualOf(r) / 12;
    return null;
};

/** The same pay in the other unit ("₹18,000 / month" for a yearly figure), so it reads in whichever the admin thinks in. */
const otherUnit = (r: IncrementRecord, currency?: string): string | null => {
    if (basisOf(r) === 'ANNUAL') return formatPayRate('MONTHLY', annualOf(r) / 12, currency);
    if (basisOf(r) === 'MONTHLY') return formatPayRate('ANNUAL', annualOf(r), currency);
    return null;
};

/** The server's reason for a refused write: field errors (422), else its `detail`, else the status text. */
const serverReason = (error: any): string => {
    const data = error?.response?.data;
    const fieldErrors: string = (data?.validationError ?? [])
        .flatMap((v: any) => v?.errors ?? [])
        .join('\n');
    return fieldErrors || data?.detail || data?.message || error?.message || 'Something went wrong. Please try again.';
};

const AddEditIncrementDialog: React.FC<AddEditIncrementDialogProps> = ({
    open,
    onClose,
    employeeId,
    employeeName,
    record = null,
    history,
    joiningDate,
    onSuccess,
}) => {
    const isEdit = !!record;
    const formId = useId();
    const queryClient = useQueryClient();
    const currency = useCurrencyCode();
    const defaultBasis = useDefaultPayBasis(open && !isEdit);

    const initialAmount = record ? rateOf(record) : null;
    const initialDate = toMonthStart(record ? record.effectiveDate : dayjs().format('YYYY-MM-DD'));

    // `null` = the admin has not picked a unit, so it follows the revision (edit) or the org default (new).
    const [basisChoice, setBasisChoice] = useState<PayBasis | null>(null);
    const rateFieldTouched = useRef(false);
    const prevDefaultBasis = useRef(defaultBasis);
    const [amount, setAmount] = useState<number | null>(initialAmount);
    const [effectiveDate, setEffectiveDate] = useState<string>(initialDate);
    const [attempted, setAttempted] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [serverError, setServerError] = useState<string | null>(null);
    const [fetchedHistory, setFetchedHistory] = useState<IncrementRecord[]>([]);

    // Reset the form each time the dialog opens
    useEffect(() => {
        if (open) {
            setBasisChoice(null);
            rateFieldTouched.current = false;
            prevDefaultBasis.current = defaultBasis;
            setAmount(record ? rateOf(record) : null);
            setEffectiveDate(toMonthStart(record ? record.effectiveDate : dayjs().format('YYYY-MM-DD')));
            setAttempted(false);
            setSubmitting(false);
            setServerError(null);
        }
    }, [open, record]);

    // Pin the visible basis if the org default resolves after the admin has started entering a figure.
    // React Aria NumberField commits on blur, so amount state alone is not enough — the focus ref catches
    // the mid-typing case where the state hasn't changed yet.
    useEffect(() => {
        if (prevDefaultBasis.current !== defaultBasis) {
            if (basisChoice === null && rateFieldTouched.current) {
                setBasisChoice(prevDefaultBasis.current);
            }
            prevDefaultBasis.current = defaultBasis;
        }
    }, [defaultBasis, basisChoice]);

    // Only fetch history when the caller didn't preload it (SalaryReport path)
    useEffect(() => {
        if (open && !history && employeeId) {
            incrementService
                .fetchIncrementHistory(employeeId)
                .then(setFetchedHistory)
                .catch(() => setFetchedHistory([]));
        }
    }, [open, history, employeeId]);

    const effectiveHistory = history ?? fetchedHistory;
    const recordBasis = record ? basisOf(record) : null;
    const basis: PayBasis = basisChoice ?? recordBasis ?? defaultBasis;

    /** The revision active in the selected month, excluding the record being edited. */
    const previous = useMemo(() => {
        if (!effectiveDate) return null;
        const target = dayjs(effectiveDate).endOf('month').valueOf();
        return (
            effectiveHistory
                .filter(r => r.id !== record?.id)
                .filter(r => dayjs(r.effectiveDate).startOf('day').valueOf() <= target)
                .sort((a, b) => dayjs(b.effectiveDate).valueOf() - dayjs(a.effectiveDate).valueOf())[0] ?? null
        );
    }, [effectiveHistory, effectiveDate, record]);

    /** The salary in force today, whatever month the new revision is for: the answer to "what are they paid now?" */
    const current = useMemo(() => {
        const today = dayjs().endOf('day').valueOf();
        return (
            effectiveHistory
                .filter(r => r.id !== record?.id)
                .filter(r => dayjs(r.effectiveDate).startOf('day').valueOf() <= today)
                .sort((a, b) => dayjs(b.effectiveDate).valueOf() - dayjs(a.effectiveDate).valueOf())[0] ?? null
        );
    }, [effectiveHistory, record]);

    const basisSwitch = !!previous && basisOf(previous) !== basis;

    // Increments start at the joining month; fall back to 5 years back when it's unknown.
    const joined = joiningDate ? dayjs(String(joiningDate).slice(0, 10)) : null;
    const minDate = (joined?.isValid() ? joined : dayjs().subtract(5, 'year')).startOf('month').format('YYYY-MM-DD');
    const selectedMonth = effectiveDate ? dayjs(effectiveDate) : null;
    const isBackdated = !!selectedMonth && selectedMonth.isBefore(dayjs().startOf('month'), 'month');
    const isFuture = !!selectedMonth && selectedMonth.isAfter(dayjs().endOf('month'), 'month');

    const amountProblem =
        amount == null || !Number.isFinite(amount) || amount <= 0
            ? 'Enter an amount greater than zero.'
            : basis === 'ANNUAL' && amount < MIN_VALID_ANNUAL_CTC
                ? `Annual CTC must be at least ${formatCurrencyRounded(MIN_VALID_ANNUAL_CTC, currency)}.`
                : basis === 'MONTHLY' && amount * 12 < MIN_VALID_ANNUAL_CTC
                    ? `Monthly salary must be at least ${formatCurrencyRounded(Math.ceil(MIN_VALID_ANNUAL_CTC / 12), currency)}.`
                    : null;
    const dateProblem = !effectiveDate ? 'Select the effective month.' : null;

    // Working hours / days per month are not available to this screen, so hourly and daily get no
    // projection (never an assumed 8 h x 26 days); annual still shows its monthly equivalent.
    const hint = payRateHint(basis, amount, null, null, currency);

    const previousInBasis = previous ? rateIn(previous, basis) : null;
    const delta = !amountProblem && amount != null && previousInBasis != null ? amount - previousInBasis : null;
    const deltaPct = delta != null && previousInBasis ? Number(((delta / previousInBasis) * 100).toFixed(2)) : null;

    const hasUnsavedChanges =
        basisChoice != null && basisChoice !== (recordBasis ?? defaultBasis)
        || amount !== initialAmount
        || effectiveDate !== initialDate;

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setAttempted(true);
        if (amountProblem || dateProblem || amount == null) return;

        setSubmitting(true);
        setServerError(null);
        const payload: Partial<IncrementRecord> = { effectiveDate, payBasis: basis, rateAmount: amount };

        try {
            if (isEdit && record) {
                await incrementService.updateIncrement(employeeId, record.id, payload);
            } else {
                await incrementService.createIncrement(employeeId, payload);
            }
            void queryClient.invalidateQueries({ queryKey: queryKeys.salary.incrementHistory(employeeId) });
            toast({ icon: 'success', title: isEdit ? 'Increment updated' : 'Increment added' });
            onSuccess?.();
            onClose();
        } catch (error: any) {
            // The server owns the rules (basis switch on the 1st, hourly needs Hour Based, locked months):
            // its reason is shown in the form, where the admin can act on it.
            setServerError(serverReason(error));
        } finally {
            setSubmitting(false);
        }
    };

    // Today's pay in the unit being entered when it can be converted, so the two sides compare like for like.
    const currentIn = current ? rateIn(current, basis) : null;
    const currentView = current
        ? {
            rate: currentIn != null ? formatPayRate(basis, currentIn, currency) : formatPayRate(basisOf(current), rateOf(current), currency),
            detail: [
                currentIn != null && basisOf(current) !== basis ? formatPayRate(basisOf(current), rateOf(current), currency) : otherUnit(current, currency),
                `since ${dayjs(String(current.effectiveDate).slice(0, 10)).format('MMM YYYY')}`,
            ].filter(Boolean).join(' · '),
        }
        : null;
    const nextView = !amountProblem && amount != null ? { rate: formatPayRate(basis, amount, currency) } : null;
    // The change is measured against the pay in force in the chosen month; say so when that is not today's pay.
    const comparisonNote =
        nextView && previous && selectedMonth && previous.id !== current?.id
            ? `Compared with the pay from ${selectedMonth.format('MMM YYYY')}: ${previousInBasis != null ? formatPayRate(basis, previousInBasis, currency) : formatPayRate(basisOf(previous), rateOf(previous), currency)}.`
            : null;

    return (
        <FormDialog
            open={open}
            onOpenChange={(next) => { if (!next) onClose(); }}
            title={isEdit ? 'Edit Increment' : 'Add Increment'}
            description={employeeName}
            icon={<TrendingUp />}
            formId={formId}
            submitLabel={isEdit ? 'Save Changes' : 'Create Increment'}
            submitting={submitting}
            hasUnsavedChanges={hasUnsavedChanges}
        >
            <form id={formId} noValidate onSubmit={handleSubmit} className="space-y-5">
                {serverError && (
                    <Alert variant="danger">
                        <TriangleAlert aria-hidden />
                        <AlertTitle>{isEdit ? 'Could Not Update Increment' : 'Could Not Add Increment'}</AlertTitle>
                        <AlertDescription className="whitespace-pre-line">{serverError}</AlertDescription>
                    </Alert>
                )}

                <PayComparison
                    current={currentView}
                    next={nextView}
                    delta={delta}
                    deltaText={delta != null ? formatCurrencyRounded(Math.abs(delta), currency) : undefined}
                    percent={deltaPct}
                    note={comparisonNote}
                />

                <MonthPickerField
                    label="Effective From"
                    value={effectiveDate}
                    onChange={setEffectiveDate}
                    minValue={minDate}
                    isInvalid={attempted && !!dateProblem}
                    errorMessage={dateProblem ?? undefined}
                    description={basisSwitch ? BASIS_SWITCH_HINT : isFuture ? 'Applies automatically when this month arrives' : isBackdated ? 'Revisions take effect from the 1st of the month' : 'Takes effect immediately, from the 1st of this month'}
                />

                {isBackdated ? (
                    <Alert variant="warning">
                        <TriangleAlert aria-hidden />
                        <AlertTitle>Backdated Increment</AlertTitle>
                        <AlertDescription>
                            Salary for previous months from the selected date will be updated automatically, and
                            affected salary records will reflect the revised amount.
                        </AlertDescription>
                    </Alert>
                ) : null}

                <div onFocusCapture={() => { rateFieldTouched.current = true; }}>
                    <RateField
                        unitLabel="Paid Per"
                        units={PAY_BASIS_UNIT_OPTIONS}
                        unit={basis}
                        amount={amount}
                        currency={currency}
                        hint={hint}
                        error={attempted && amountProblem ? amountProblem : undefined}
                        onChange={(next) => {
                            setBasisChoice(next.unit as PayBasis);
                            setAmount(next.amount);
                        }}
                    />
                </div>

            </form>
        </FormDialog>
    );
};

export default AddEditIncrementDialog;
