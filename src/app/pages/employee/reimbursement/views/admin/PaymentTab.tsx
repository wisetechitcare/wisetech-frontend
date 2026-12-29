import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Tabs } from '@/ds/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ds/ui/select';
import dayjs, { Dayjs } from 'dayjs';
import { useEventBus } from '@hooks/useEventBus';
import { EVENT_KEYS } from '@constants/eventKeys';
import { canSection } from '@utils/can';
import { toast, alertDialog } from '@app/modules/common/components/ui/feedback';
import { escapeHtml } from '@app/modules/common/components/ui/safeHtml';
import { Button } from '@/ds/ui/button';
import PeriodTabs from '@app/modules/common/components/PeriodTabs';
import { PeriodNavigator } from '@/ds/patterns/period-navigator';
import { generateFiscalYearFromGivenYear } from '@utils/file';
import { formatFiscalYearLabel } from '@utils/fiscalYearHelper';
import { fetchReimbursementBatches, createReimbursementPayment, fetchAllEmployees, fetchReimbursementOrgPayments } from '@services/employee';
import { BatchDetailModal } from '../../shared/ReimbursementBatchShared';
import LoadErrorState from '../../components/LoadErrorState';
import { formatMoney } from '../../utils/reimbursementFormat';
import {
    buildPaymentRows, filterQueueByPeriod, paymentKpis, stateBreakdown, mapOrgPayments,
    PaymentBatchRow, PaymentState, PeriodFilter, QueueDateBasis, EmployeeOrgDetail,
} from '../../components/payment/paymentData';
import { useOrgFilters, OrgFilterSheetButton } from '@app/modules/common/components/ui/OrgFilterToolbar';
import { PaymentKpiCards, PaymentStatusRail } from '../../components/payment/PaymentSummary';
import PaymentQueueTable from '../../components/payment/PaymentQueueTable';
import PaymentHistoryTable from '../../components/payment/PaymentHistoryTable';
import PaymentDetailDrawer from '../../components/payment/PaymentDetailDrawer';
import RecordPaymentModal, { PaymentSubmission } from '../../components/payment/RecordPaymentModal';
import { useStoredState } from '@app/hooks/useStoredState';
import { apiErrorMessage } from '@utils/apiError';
import { PeriodMode } from '@/constants/common';

/**
 * The payment desk.
 *
 * The page opens with the answer, not the evidence: four numbers, the status rail, then the queue
 * of things to do, and only then the history of what was already done. It used to open with two
 * near-identical tables — one pending, one paid — each carrying its own period toggle, so the
 * screen could show three different months at once and neither table said which question it was
 * answering.
 *
 * ONE period governs the whole screen. It opens on this month so September mixed outstanding
 * (WT-80) does not dump onto October; finance records that payment by navigating to September.
 * The two tabs read the period on different date axes on purpose:
 * the queue asks "what do we still owe?" (submission date, so a partially-paid batch cannot
 * vanish from every month after its last payment) and the history asks "what moved?" (payment
 * date, matching the employee-facing payment history). See paymentData.ts.
 *
 * One request feeds everything. The batch list already carries its lines AND its payments, so
 * the history tab needs no per-employee fan-out and cannot disagree with the queue about what
 * has been paid.
 */

const DATE_BASIS_OPTIONS: { value: QueueDateBasis; label: string }[] = [
    { value: 'expense', label: 'Expense Month' },
    { value: 'submission', label: 'Submitted On' },
];

enum PaymentView {
    QUEUE = 'queue',
    HISTORY = 'history',
}

function PaymentTab() {
    // ── Permission ────────────────────────────────────────────────────────────
    // The same grant the backend enforces on POST /reimbursement/payment, and the one that put
    // this tab on screen. A viewer without it still gets the numbers, the queue, search, filters
    // and export — everything except the ability to record money moving.
    // Same grant that mounts this tab and that POST /reimbursement/payment authorizes via
    // finance.reimbursements (write) — not finance.manage.team, which locked out people who
    // could see Record Payment but got 403 on submit (or the reverse).
    const canPay = canSection('finance.reimbursements', 'write');

    // ── Period (one, for the whole screen) ────────────────────────────────────
    const [storedFilter, setFilter] = useStoredState<PeriodFilter>('filters:PaymentTab:period', 'monthly');
    const filter = (storedFilter === 'allTime' ? 'monthly' : storedFilter) as PeriodFilter;
    // Which date puts a batch in a month — its expenses' month (default) or its submission day.
    const [dateBasis, setDateBasis] = useStoredState<QueueDateBasis>('filters:PaymentTab:dateBasis', 'expense');
    const [periodDate, setPeriodDate] = useState<Dayjs>(dayjs());
    const [fiscalLabel, setFiscalLabel] = useState('');

    // ── Data ──────────────────────────────────────────────────────────────────
    const [rawBatches, setRawBatches] = useState<any[]>([]);
    const [historyRaw, setHistoryRaw] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);

    // ── View state ────────────────────────────────────────────────────────────
    const [tab, setTab] = useState<PaymentView>(PaymentView.QUEUE);
    const [stateFilter, setStateFilter] = useStoredState<PaymentState | null>('filters:PaymentTab:stateFilter', null);
    const [orgById, setOrgById] = useState<Map<string, EmployeeOrgDetail>>(new Map());
    // The payment run is the queue table's own selection; this clears it once the run is recorded.
    const clearRunRef = useRef<(() => void) | null>(null);
    const [drawerRow, setDrawerRow] = useState<PaymentBatchRow | null>(null);
    const [payTarget, setPayTarget] = useState<PaymentBatchRow[]>([]);
    const [batchModalId, setBatchModalId] = useState<string | null>(null);
    const [batchModalInstanceId, setBatchModalInstanceId] = useState<string | null>(null);

    const [fiscalBounds, setFiscalBounds] = useState<{ start: string; end: string } | null>(null);

    useEffect(() => {
        if (filter !== 'yearly') {
            setFiscalBounds(null);
            return;
        }
        generateFiscalYearFromGivenYear(periodDate)
            .then(({ startDate, endDate }) => {
                setFiscalLabel(formatFiscalYearLabel(`${startDate} to ${endDate}`));
                setFiscalBounds({ start: startDate, end: endDate });
            })
            .catch(() => undefined);
    }, [filter, periodDate]);

    const periodQuery = useMemo(() => {
        if (filter === 'allTime') return { startDate: undefined as string | undefined, endDate: undefined as string | undefined };
        if (filter === 'yearly') {
            if (!fiscalBounds) return null;
            return { startDate: fiscalBounds.start, endDate: fiscalBounds.end };
        }
        const start = periodDate.startOf('month').format('YYYY-MM-DD');
        const end = periodDate.endOf('month').format('YYYY-MM-DD');
        return { startDate: start, endDate: end };
    }, [filter, periodDate, fiscalBounds]);

    const load = useCallback(async () => {
        if (!periodQuery) return;
        setLoading(true);
        setLoadError(false);
        try {
            const [queueRes, history] = await Promise.all([
                fetchReimbursementBatches({
                    for: 'payment',
                    owing: true,
                    startDate: periodQuery.startDate,
                    endDate: periodQuery.endDate,
                    dateBasis,
                }),
                fetchReimbursementOrgPayments(periodQuery.startDate, periodQuery.endDate),
            ]);
            setRawBatches(queueRes?.data?.batches || queueRes?.batches || []);
            setHistoryRaw(history);
        } catch {
            setRawBatches([]);
            setHistoryRaw([]);
            setLoadError(true);
        } finally {
            setLoading(false);
        }
    }, [refreshKey, periodQuery, dateBasis]);

    useEffect(() => { load(); }, [load]);
    useEventBus(EVENT_KEYS.reimbursementChanged, () => setRefreshKey((k) => k + 1));

    // Sub-org / branch / team are not on the batch payload, so the filters join them in from the
    // employee list — once, on mount. A failure here costs the org filters their options, not the
    // page: the queue still loads and still pays.
    useEffect(() => {
        fetchAllEmployees().then((res: any) => {
            const map = new Map<string, EmployeeOrgDetail>();
            (res?.data?.employees ?? []).forEach((emp: any) => {
                map.set(emp.id, {
                    subOrganization: emp.companyOverview?.name || 'N/A',
                    department: emp.departments?.name || 'N/A',
                    branch: emp.branches?.name || 'N/A',
                    // One team per employee; prefer the active membership (same rule as payroll).
                    team: (emp.teamMemberships ?? []).find((m: any) => m.isActive !== false)?.team?.name || 'N/A',
                    isActive: emp.isActive !== false,
                });
            });
            setOrgById(map);
        }).catch(() => undefined);
    }, []);

    // ── Derivation ────────────────────────────────────────────────────────────
    const allRows = useMemo(() => buildPaymentRows(rawBatches, orgById), [rawBatches, orgById]);
    const batchById = useMemo(() => new Map(allRows.map((r) => [r.id, r])), [allRows]);

    const periodRows = useMemo(
        () => (periodQuery ? allRows : filterQueueByPeriod(allRows, filter, periodDate, dateBasis)),
        [allRows, filter, periodDate, dateBasis, periodQuery],
    );
    const periodPayments = useMemo(() => mapOrgPayments(historyRaw), [historyRaw]);

    // The org filters offer what the period actually contains, so a branch with no payments this
    // month is not a dead option.
    const filters = useOrgFilters(periodRows);

    // Every number and every row obeys the same filters — the cards cannot describe a wider
    // population than the table beneath them.
    const scopedRows = useMemo(() => periodRows.filter(filters.matches), [periodRows, filters]);
    const scopedPayments = useMemo(() => {
        return periodPayments.filter((p) => {
            const org = orgById.get(p.employeeId);
            return filters.matches({
                subOrganization: org?.subOrganization ?? 'N/A',
                department: org?.department ?? 'N/A',
                branch: org?.branch ?? 'N/A',
                team: org?.team ?? 'N/A',
                isActive: org?.isActive,
            } as PaymentBatchRow);
        });
    }, [periodPayments, filters, orgById]);

    const kpis = useMemo(() => paymentKpis(scopedRows, scopedPayments), [scopedRows, scopedPayments]);
    const breakdown = useMemo(() => stateBreakdown(scopedRows), [scopedRows]);

    // The queue is what still owes money; a settled batch belongs to the history tab. Selecting
    // "Paid" on the rail is the one way to see settled batches here, which is what makes the rail
    // a filter rather than a legend.
    const queueRows = useMemo(
        () => (stateFilter === null
            ? scopedRows.filter((r) => r.state !== 'PAID')
            : scopedRows.filter((r) => r.state === stateFilter)),
        [scopedRows, stateFilter],
    );

    const historyPayments = scopedPayments;


    const payOne = useCallback((row: PaymentBatchRow) => setPayTarget([row]), []);
    // A run from the table's selection bar; its `clear` is kept to empty the selection once the run is recorded.
    const processRun = useCallback((rows: PaymentBatchRow[], clear: () => void) => {
        clearRunRef.current = clear;
        setPayTarget(rows);
    }, []);
    // Beside the table's search (Law of Proximity): the status rail filters the queue's rows, and the
    // rarely-changed org filters sit behind "Filters (n)" (Filter Toolbar recipe) so the row stays one line.
    const renderTableFilters = useCallback(() => (
        <>
            {tab === PaymentView.QUEUE && (
                <PaymentStatusRail breakdown={breakdown} value={stateFilter} onChange={setStateFilter} />
            )}
            <OrgFilterSheetButton filters={filters} />
        </>
    ), [tab, breakdown, stateFilter, setStateFilter, filters]);


    const periodLabel = filter === 'monthly'
        ? periodDate.format('MMMM YYYY')
        : filter === 'yearly' ? (fiscalLabel || periodDate.format('YYYY'))
        : 'all time';

    const activeFilterCount = filters.activeCount + (stateFilter !== null ? 1 : 0);
    const clearFilters = () => { setStateFilter(null); filters.reset(); };

    // ── Actions ───────────────────────────────────────────────────────────────

    const handlePeriodChange = (next: PeriodFilter) => {
        setFilter(next);
        setPeriodDate(dayjs());
    };

    const navigate = (dir: -1 | 1) => {
        setPeriodDate((d) => d.add(dir, filter === 'yearly' ? 'year' : 'month'));
    };

    const openBatchModal = (row: PaymentBatchRow) => {
        setDrawerRow(null);
        setBatchModalInstanceId(row.raw?.approvalInstanceId ?? null);
        setBatchModalId(row.id);
    };

    /**
     * Records the run. Each batch is its own POST — the endpoint settles one batch at a time, and
     * inventing a bulk endpoint here would be a second way to write money. Failures are collected
     * rather than thrown, so one rejected batch cannot silently abandon the rest of the run.
     */
    const handleConfirm = async ({ paymentDate, paymentMethod, transactionId, remarks, allocations }: PaymentSubmission) => {
        const failures: string[] = [];
        let succeeded = 0;
        let paid = 0;

        for (const { row, amount } of allocations) {
            try {
                await createReimbursementPayment({
                    employeeId: row.employeeId,
                    batchId: row.id,
                    amountPaid: amount,
                    paymentDate,
                    paymentMethod,
                    transactionId: transactionId || undefined,
                    remarks: remarks || undefined,
                    reimbursementIds: row.approvedReimbursementIds,
                });
                succeeded += 1;
                paid += amount;
            } catch (err: any) {
                const reason = apiErrorMessage(err, 'could not be recorded');
                failures.push(`${row.submissionId}: ${reason}`);
            }
        }

        setPayTarget([]);
        clearRunRef.current?.();
        clearRunRef.current = null;
        setRefreshKey((k) => k + 1);

        if (succeeded > 0 && !failures.length) {
            toast({
                icon: 'success',
                title: succeeded === 1 ? 'Payment recorded' : `${succeeded} payments recorded`,
                text: `${formatMoney(paid)} recorded.`,
            });
        }
        // A failed payout is not a toast — it names a batch someone has to go back to, so it
        // stays on screen until acknowledged.
        if (failures.length) {
            alertDialog({
                icon: 'error',
                title: `${failures.length} payment${failures.length === 1 ? '' : 's'} could not be recorded`,
                // Each failure string is `${submissionId}: ${err.response.data.message}` — a
                // SERVER-supplied message rendered as markup by SweetAlert. Escaped per row;
                // safeHtml cannot wrap this because the <li> tags are generated, and a tagged
                // template would turn them into visible text. See ui/safeHtml.ts.
                // eslint-disable-next-line no-restricted-syntax
                html: `${succeeded > 0 ? `<p>${succeeded} succeeded (${escapeHtml(formatMoney(paid))}).</p>` : ''}<ul style="text-align:left;margin:0;padding-left:18px">${failures.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}</ul>`,
            });
        }
    };

    // ── Render ────────────────────────────────────────────────────────────────

    if (loadError && !loading) {
        return <LoadErrorState what="reimbursement payments" onRetry={() => setRefreshKey((k) => k + 1)} />;
    }

    return (
        <div>
            {/*
              * ONE header row: what you are looking at (Queue / History) on the left, the period that governs
              * the KPIs and the list on the right. Filters that narrow the LIST sit with the list (the table's
              * filter row), not up here.
              */}
            <div className="mb-4 flex flex-wrap items-center gap-3 border-b border-border pb-3">
                <Tabs
                    variant="pill"
                    aria-label="Payment view"
                    tabs={[
                        { id: PaymentView.QUEUE, label: `Queue (${queueRows.length})` },
                        { id: PaymentView.HISTORY, label: `History (${historyPayments.length})` },
                    ]}
                    activeTabId={tab}
                    onTabChange={setTab}
                />

                <div className="ml-auto flex flex-wrap items-center gap-2">
                    <PeriodTabs
                        value={filter}
                        options={[PeriodMode.MONTHLY, PeriodMode.YEARLY]}
                        onChange={handlePeriodChange}
                        ariaLabel="Payment period"
                    />
                    {filter !== 'allTime' && (
                        <PeriodNavigator
                            label={filter === 'monthly' ? periodDate.format('MMM YYYY') : (fiscalLabel || periodDate.format('YYYY'))}
                            onPrevious={() => navigate(-1)}
                            onNext={() => navigate(1)}
                            unit={filter === 'yearly' ? 'year' : 'month'}
                            pickGranularity={filter === 'yearly' ? 'year' : 'month'}
                            pickValue={periodDate.startOf(filter === 'yearly' ? 'year' : 'month').format('YYYY-MM-DD')}
                            onPick={(v) => setPeriodDate(dayjs(v).startOf(filter === 'yearly' ? 'year' : 'month'))}
                        />
                    )}
                    {/* Which date the period reads — a different KIND of choice from the period, so a labelled
                        Select, not a second identical tab bar. History is always by payment date. */}
                    {tab === PaymentView.QUEUE && filter !== 'allTime' && (
                        <Select
                            items={DATE_BASIS_OPTIONS}
                            value={dateBasis}
                            onValueChange={(v) => setDateBasis(v as QueueDateBasis)}
                        >
                            <SelectTrigger aria-label="Date the queue is grouped by" className="w-52">
                                <span className="text-muted-foreground">Date:</span>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {DATE_BASIS_OPTIONS.map((o) => (
                                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                </div>
            </div>

            <div className="mb-4">
                <PaymentKpiCards kpis={kpis} loading={loading} />
            </div>

            {tab === PaymentView.QUEUE ? (
                <>
                    <PaymentQueueTable
                        rows={queueRows}
                        loading={loading}
                        canPay={canPay}
                        onProcessRun={processRun}
                        onPay={payOne}
                        onView={setDrawerRow}
                        periodLabel={periodLabel}
                        filtered={activeFilterCount > 0}
                        onClearFilters={clearFilters}
                        renderFilters={renderTableFilters}
                    />
                </>
            ) : (
                <PaymentHistoryTable
                    payments={historyPayments}
                    batchById={batchById}
                    loading={loading}
                    periodLabel={periodLabel}
                    filtered={filters.activeCount > 0}
                    onClearFilters={clearFilters}
                    onView={setDrawerRow}
                    renderFilters={renderTableFilters}
                />
            )}

            <PaymentDetailDrawer
                row={drawerRow}
                onClose={() => setDrawerRow(null)}
                onPay={(row) => { setDrawerRow(null); setPayTarget([row]); }}
                onOpenBatch={openBatchModal}
                canPay={canPay}
            />

            <RecordPaymentModal
                batches={payTarget}
                open={payTarget.length > 0}
                onClose={() => setPayTarget([])}
                onConfirm={handleConfirm}
            />

            <BatchDetailModal
                batchId={batchModalId}
                onClose={() => setBatchModalId(null)}
                onBatchActionDone={() => setRefreshKey((k) => k + 1)}
                approvalInstanceId={batchModalInstanceId}
                filterStatus={null}
            />
        </div>
    );
}

export default PaymentTab;
