import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageTitle } from '@metronic/layout/core';
import { getSocket } from '@utils/socketClient';
import apiErrorMessage from '@utils/apiError';
import eventBus from '@utils/EventBus';
import { useEventBus } from '@hooks/useEventBus';
import { EVENT_KEYS } from '@constants/eventKeys';
import { usePermission } from '@hooks/usePermission';
import { useTabRoute } from '@app/hooks/useTabRoute';
import { successConfirmation, errorConfirmation } from '@utils/modal';
import {
    fetchPendingApprovals, fetchAllApprovalInstances, processApprovalAction,
} from '@services/employee';
import { fetchInboxTasks, acknowledgeInboxTask, type InboxTask } from '@services/inbox';
import { securityPinApi } from '@services/securityPin';
import { AutoGrid } from '@/ds/patterns/auto-grid';
import { EmptyState } from '@/ds/patterns/empty-state';
import { Spinner } from '@/ds/ui/spinner';
import { Alert, AlertDescription } from '@/ds/ui/alert';
import { CircleCheck, Info } from 'lucide-react';
import MaterialHeaderTab, { TabItem } from '@app/modules/common/components/MaterialHeaderTab';
import { usePersistedState } from '@app/modules/common/hooks/usePersistedState';
import { RejectReasonModal } from '@pages/employee/reimbursement/shared/ReimbursementBatchShared';
import { BatchDetailModal } from '@pages/employee/reimbursement/shared/ReimbursementBatchShared';
import QueryConversationDialog from '@pages/employee/reimbursement/components/QueryConversation';
import ReimbursementEditModal from '@pages/employee/reimbursement/components/ReimbursementEditModal';
import { fetchReimbursementById } from '@services/reimbursementVersions';
import type { IReimbursementsUpdate } from '@models/employee';
import { getApprovalDomain } from './domains/registry';
import GenericDetail from './domains/GenericDetail';
import type { ApprovalStep } from './domains/types';
import { filtersOf, isSelectable, stepRow, taskRow, withSelected, type InboxRow, type InboxSegment, type InboxSelection } from './inbox-rows';
import { AWAITING_TASK_TYPES, isSystemPinSupportApproval, MY_TASK_TYPES, supportRequestId } from './inbox-tasks';
import { InboxBulkBar } from './InboxBulkBar';
import { InboxCard } from './InboxCard';
import type { InboxRowHandlers } from './InboxRowActions';
import { InboxTable } from './InboxTable';
import { ALL_FILTER, InboxToolbar, InboxView } from './InboxToolbar';
import { SEGMENTS } from './inbox-segments';
import { useBulkDecision, type BulkDecision } from './useBulkDecision';

/**
 * The Inbox.
 *
 * WHAT THIS REPLACES
 * ------------------
 * A dashboard pretending to be a worklist. Five KPI cards across the top — Pending, Approved
 * Today, Rejected Today, SLA Breaches, Delegated — which for most people on most days read
 * 0 0 0 0 0 and cost the entire first screen. Below them, a fixed row of domain tabs, every one
 * of which opened a full table shell with column headers, filter controls, an export menu and
 * "No records found" in the middle. The page was almost entirely chrome describing an absence.
 *
 * THE RULE HERE
 * -------------
 * Nothing renders unless it has something to say. No counters for zero. No tab for a domain with
 * no work in it. No table furniture around an empty list. If you are clear, you get one calm
 * sentence saying so — not an interface for work that does not exist.
 *
 * WHAT IT SHOWS
 * -------------
 * Every domain, together, in one list: leave, attendance, reimbursement, tasks, requisitions,
 * offers — plus your OWN items, the questions an approver asked you and the expenses that came
 * back rejected, which the old page had no place for at all. Sorted by how long each has waited,
 * because in an approval queue that is the thing that matters and nothing said it before.
 */

export default function Approvals() {
    const navigate = useNavigate();
    const canApprove = usePermission('approvals.approve.team');

    // The tab is the URL, so it survives a refresh, a shared link, and the remount the header
    // does at the mobile breakpoint. The hook is called up here rather than beside `tabItems`
    // below because everything on this page keys off `segment`; the titles come from the same
    // module-level SEGMENTS the tabs are built from, so the two cannot drift.
    const { activeTab, setActiveTab } = useTabRoute(undefined, SEGMENTS.map((s) => s.label));
    const segment: InboxSegment = SEGMENTS[activeTab]?.key ?? 'mine';
    const [steps, setSteps] = useState<ApprovalStep[]>([]);
    const [tasks, setTasks] = useState<InboxTask[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<string>(ALL_FILTER);
    const [view, setView] = usePersistedState<InboxView>('inbox.view', InboxView.CARDS, Object.values(InboxView));
    /** Ticked items by row id, shared by the cards and the table. */
    const [selection, setSelection] = useState<InboxSelection>({});
    const [busyId, setBusyId] = useState<string | null>(null);

    const [detail, setDetail] = useState<ApprovalStep | null>(null);
    const [batchDetail, setBatchDetail] = useState<{ batchId: string; instanceId: string } | null>(null);
    const [conversation, setConversation] = useState<{ reimbursementId?: string; batchId?: string; queryId: string; label: string; level?: number } | null>(null);
    // Same inline-edit affordance as the employee's own reimbursement screen (NeedsYourAttention):
    // "Edit the Expense Instead" from inside a query conversation opens the form right here rather
    // than a page of its own. This screen also lists the employee's OWN query tasks, so it needs
    // the identical flow, not a second one.
    const [editTarget, setEditTarget] = useState<{
        reimbursement: IReimbursementsUpdate;
        context: { type: 'query'; queryText?: string; level?: number };
    } | null>(null);
    const [rejectTarget, setRejectTarget] = useState<ApprovalStep | null>(null);
    const [rejecting, setRejecting] = useState(false);

    /** One segment's contents. Both the visible list and the tab badges go through this, so a
        tab's number is produced by exactly the rule that builds its list. */
    const fetchSegment = useCallback(async (seg: InboxSegment) => {
        // Approvals and inbox tasks are independent. A 403 on approvals must NOT wipe
        // inbox cards (System PIN MFA removed, assigned tasks, etc.).
        const [approvals, myTasks] = await Promise.all([
            (seg === 'mine'
                ? fetchPendingApprovals()
                : fetchAllApprovalInstances(seg === 'done' ? 'completed' : 'awaiting')
            ).catch(() => [] as ApprovalStep[]),
            // Your own items appear in two of the three tabs: open ones under "Waiting for
            // you", and closed ones under "Finished" — a question you answered IS
            // something you completed, and Completed listing only approval instances meant
            // your own half of the workflow vanished the moment you dealt with it.
            // Awaiting tasks (e.g., query responses) appear in the "Awaiting others" segment.
            seg === 'mine' ? fetchInboxTasks(false).catch(() => [] as InboxTask[])
                : seg === 'awaiting' ? fetchInboxTasks(false).catch(() => [] as InboxTask[])
                : seg === 'done' ? fetchInboxTasks(true).catch(() => [] as InboxTask[])
                : Promise.resolve([] as InboxTask[]),
        ]);
        const raw = (approvals as any)?.data ?? approvals ?? [];
        /**
         * The server bounds how many pending steps one queue scans (`meta.truncated`). Carried
         * through so the banner below can say so: a list silently cut at 400 would tell the person
         * accountable for the work that there was none left, which is worse than a slow screen.
         * `pendingSteps` counts the raw steps naming them, not rendered cards, so the wording
         * stays deliberately approximate.
         */
        const meta = (approvals as any)?.meta as { truncated?: boolean; limit?: number; pendingSteps?: number | null } | undefined;
        return {
            meta,
            steps: (Array.isArray(raw) ? raw : []) as ApprovalStep[],
            tasks: (myTasks as InboxTask[]).filter((t) => {
                const isMyType = MY_TASK_TYPES.has(t.type);
                const isAwaitingType = AWAITING_TASK_TYPES.has(t.type);
                if (seg === 'mine' && !isMyType) return false;
                if (seg === 'awaiting' && !isAwaitingType) return false;
                if (seg === 'done' && !(isMyType || isAwaitingType)) return false;
                const open = t.status === 'OPEN' || t.status === 'IN_PROGRESS';
                return seg === 'done' ? !open : open;
            }),
        };
    }, []);

    /** Per-tab totals, kept for ALL segments rather than only the open one. A badge that
        appears only on the tab you are already looking at tells you nothing — the point of
        the number is to say what is waiting on the tabs you are NOT looking at. */
    const [counts, setCounts] = useState<Record<InboxSegment, number>>({ mine: 0, awaiting: 0, done: 0 });
    /** Set only when the server capped the scan — see the note in fetchSegment. */
    const [queueBound, setQueueBound] = useState<{ limit: number; pendingSteps: number | null } | null>(null);

    const load = useCallback(async (seg: InboxSegment = segment) => {
        setLoading(true);
        try {
            // All three segments on every refresh: one code path keeps the open list and the
            // badges from drifting apart, at the cost of two extra fetches.
            const results = await Promise.all(
                SEGMENTS.map((s) => fetchSegment(s.key).catch(() => ({ meta: undefined, steps: [] as ApprovalStep[], tasks: [] as InboxTask[] }))),
            );
            setCounts(
                SEGMENTS.reduce((acc, s, i) => {
                    // Steps AND tasks, in every segment. The list below renders `sortedTasks`
                    // unconditionally, so counting tasks only under "mine" made the Resolved
                    // badge read lower than the rows it was sitting above — an answered query
                    // is listed there but was not being counted. `fetchSegment` has already
                    // dropped the tasks that do not belong to this segment, so there is nothing
                    // left to exclude here.
                    acc[s.key] = results[i].steps.length + results[i].tasks.length;
                    return acc;
                }, {} as Record<InboxSegment, number>),
            );
            const active = results[SEGMENTS.findIndex((s) => s.key === seg)];
            setQueueBound(active.meta?.truncated ? { limit: active.meta.limit ?? 0, pendingSteps: active.meta.pendingSteps ?? null } : null);
            setSteps(active.steps);
            setTasks(active.tasks);
            // Keeps the sidebar badge in step with the list the user is looking at.
            eventBus.emit(EVENT_KEYS.inboxChanged, {});
        } catch {
            setSteps([]);
            setTasks([]);
        } finally {
            setLoading(false);
        }
    }, [segment, fetchSegment]);

    useEffect(() => { load(segment); }, [segment]);
    useEventBus(EVENT_KEYS.reimbursementChanged, () => { load(); });

    useEffect(() => {
        const socket = getSocket();
        const handler = () => load();
        socket.on('approval:pending', handler);
        socket.on('approval:updated', handler);
        socket.on('approval:cancelled', handler);
        return () => {
            socket.off('approval:pending', handler);
            socket.off('approval:updated', handler);
            socket.off('approval:cancelled', handler);
        };
    }, [load]);

    /** Newest first — the most recently submitted request is the one the approver is looking
        for, and burying it under a month of older items is what made this list feel stale.

        In "Waiting for you", resubmitted items still float above the rest: the employee has
        already answered a query and is blocked on a re-review, which is more urgent than a
        first look. Tasks come before approvals, newest first as well. */
    const rows = useMemo<InboxRow[]>(() => {
        const context = { segment, canApprove };
        const isResubmitted = (step: ApprovalStep) => segment === 'mine' && Number(step.requestDetails?.resubmittedCount ?? 0) > 0;
        const byNewest = (a: InboxRow, b: InboxRow) => b.receivedAt.localeCompare(a.receivedAt);
        const taskRows = tasks.map((t) => taskRow(t, context)).sort(byNewest);
        const first = steps.filter(isResubmitted).map((s) => stepRow(s, context)).sort(byNewest);
        const rest = steps.filter((s) => !isResubmitted(s)).map((s) => stepRow(s, context)).sort(byNewest);
        return [...taskRows, ...first, ...rest];
    }, [steps, tasks, segment, canApprove]);

    const filters = useMemo(() => filtersOf(rows), [rows]);
    // A filter that no longer matches anything would strand the reader on an empty list.
    const activeFilter = filters.some((f) => f.key === filter) ? filter : ALL_FILTER;
    const visibleRows = useMemo(
        () => (activeFilter === ALL_FILTER ? rows : rows.filter((r) => r.filterKey === activeFilter)),
        [rows, activeFilter],
    );

    // Read back through the rows on screen, so nothing hidden by a filter can be decided unseen.
    const selectableRows = useMemo(() => visibleRows.filter(isSelectable), [visibleRows]);
    const selectedRows = useMemo(() => selectableRows.filter((r) => selection[r.id]), [selectableRows, selection]);

    const clearSelection = () => setSelection({});
    const selectAll = () => setSelection(Object.fromEntries(selectableRows.map((r) => [r.id, true as const])));

    useEffect(() => { setSelection({}); }, [segment]);

    // ── Actions ──────────────────────────────────────────────────────────────

    /**
     * Returns whether the decision actually landed, so a caller can keep its modal open
     * on failure instead of closing over an error the person never had a chance to read.
     *
     * The error text comes from `apiErrorMessage`, not `data.message`. This API's failure
     * envelope puts the HTTP STATUS NAME in `message` and the sentence in `detail`, so
     * reading `message` showed the approver "Bad request" for every refusal the server
     * takes trouble to explain — "Only the current approver (or an active delegate) can
     * act on this request", "Self-approval is not permitted", and now "This request was
     * just actioned by someone else". Those are the three things an approver most needs
     * to be told, and all three read as "Bad request". Audit L1.
     */
    const decide = async (step: ApprovalStep, action: 'approve' | 'reject', comments?: string): Promise<boolean> => {
        setBusyId(step.id);
        try {
            const res: any = await processApprovalAction(step.instance.id, action, comments);
            successConfirmation(res?.message ?? `Request ${action}d`);
            load();
            return true;
        } catch (err: any) {
            errorConfirmation(apiErrorMessage(err, `Could not ${action} this request`));
            // The row on screen is now stale — someone else may have decided it — so
            // refresh regardless of the outcome.
            load();
            return false;
        } finally {
            setBusyId(null);
        }
    };

    /** First approve/reject finishes the support request; other approvers' cards clear on refresh. */
    const decideSupport = async (task: InboxTask, approve: boolean) => {
        const requestId = supportRequestId(task);
        if (!requestId) {
            errorConfirmation('This support request could not be identified');
            return;
        }
        setBusyId(task.id);
        try {
            await securityPinApi.supportDecide(requestId, approve);
            successConfirmation(approve ? 'Support request approved' : 'Support request rejected');
            load();
        } catch (err: any) {
            errorConfirmation(apiErrorMessage(err, approve ? 'Could not approve support request' : 'Could not reject support request'));
            load();
        } finally {
            setBusyId(null);
        }
    };

    const { isBusy: isBulkBusy, decide: decideBulk } = useBulkDecision(load);
    const [isMarkingRead, setIsMarkingRead] = useState<boolean>(false);

    const bulkDecide = async (action: BulkDecision, chosen: InboxRow[], reason?: string): Promise<boolean> => {
        const hasDecided = await decideBulk(action, chosen.flatMap((r) => r.step?.instance.id ?? []), reason);
        if (hasDecided) clearSelection();
        return hasDecided;
    };

    const markSelectedRead = async (chosen: InboxRow[]) => {
        setIsMarkingRead(true);
        try {
            const results = await Promise.allSettled(chosen.flatMap((r) => (r.task ? [acknowledgeInboxTask(r.task.id)] : [])));
            const failed = results.filter((r) => r.status === 'rejected').length;
            if (failed) errorConfirmation(`${failed} of ${results.length} could not be marked as read`);
            else successConfirmation(`${results.length} marked as read`);
            clearSelection();
            await load();
        } finally {
            setIsMarkingRead(false);
        }
    };

    const openStep = (step: ApprovalStep) => {
        if ((step.instance.workflowType || '').toLowerCase() === 'reimbursement') {
            setBatchDetail({ batchId: step.instance.requestId, instanceId: step.instance.id });
            return;
        }
        setDetail(step);
    };

    /**
     * Open the request an approval email pointed at.
     *
     * The mail's "Review request" button lands here with `?instance=<id>`. Without this
     * the button would deliver the approver to a LIST and leave them to find the row it
     * was about — which is the work the notification exists to remove.
     *
     * Runs once per id, after the steps load, and strips the parameter afterwards so a
     * refresh or a shared URL does not reopen a request the person has already dealt
     * with. `openStep` is reused rather than reimplemented, so a deep link and a click
     * land in exactly the same place — including the reimbursement branch.
     */
    const [deepLinkHandled, setDeepLinkHandled] = useState<string | null>(null);
    useEffect(() => {
        const wanted = new URLSearchParams(window.location.search).get('instance');
        if (!wanted || wanted === deepLinkHandled || !steps.length) return;

        const match = steps.find((s) => s.instance.id === wanted);
        setDeepLinkHandled(wanted);
        // Not found is silent on purpose: the usual reason is that somebody else already
        // decided it, and an error over an empty queue explains nothing.
        if (match) openStep(match);

        const url = new URL(window.location.href);
        url.searchParams.delete('instance');
        window.history.replaceState({}, '', url.pathname + url.search);
    }, [steps, deepLinkHandled]);

    const openTask = (task: InboxTask) => {
        const payload = (task.payload ?? {}) as Record<string, unknown>;

        // An assigned task opens the board it lives on, already scoped to its project - the same
        // address its notification carries, so both routes into a piece of work land in the same
        // place. The card is NOT acknowledged here: it clears when the work is actually done.
        if (task.type === 'TASK_ASSIGNED') {
            navigate(task.path || '/tasks');
            return;
        }

        // A rejection is final — there is nothing left to do about it. "Open" here just means
        // "I've seen this", so it moves out of Pending and into Completed rather than opening
        // anything to act on.
        if (task.type === 'REJECTION_RECEIVED') {
            acknowledgeInboxTask(task.id).then(() => load()).catch(() => {
                errorConfirmation('Could not mark this as seen');
            });
            return;
        }

        // System PIN support approvals are decided here (Approve / Reject on the card) — do not
        // mark-as-read; that would clear the card without finishing the request.
        if (task.type === 'ACTION_REQUIRED' && isSystemPinSupportApproval(task)) {
            return;
        }

        // Generic "needs your attention" cards (e.g. System PIN MFA removed): mark as read.
        // Optional deep link opens after acknowledge so setup is one click away.
        if (task.type === 'ACTION_REQUIRED') {
            const dest = task.path && task.path !== '/inbox' && task.path !== '/my-team/approvals'
                ? task.path
                : null;
            acknowledgeInboxTask(task.id)
                .then(() => {
                    if (dest) navigate(dest);
                    return load();
                })
                .catch(() => {
                    errorConfirmation('Could not mark this as read');
                });
            return;
        }

        if (task.type === 'QUERY_RECEIVED' && typeof payload.queryId === 'string') {
            setConversation({
                reimbursementId: typeof payload.reimbursementId === 'string' ? payload.reimbursementId : undefined,
                batchId: typeof payload.reimbursementId === 'string' ? undefined : (task.batchId ?? undefined),
                queryId: payload.queryId,
                label: typeof payload.submissionId === 'string' ? `Submission ${payload.submissionId}` : task.title,
                level: typeof payload.level === 'number' ? payload.level : undefined,
            });
            return;
        }
        if (task.type === 'QUERY_RESPONSE_RECEIVED' && typeof payload.queryId === 'string') {
            setConversation({
                reimbursementId: typeof payload.reimbursementId === 'string' ? payload.reimbursementId : undefined,
                batchId: typeof payload.reimbursementId === 'string' ? undefined : (task.batchId ?? undefined),
                queryId: payload.queryId,
                label: typeof payload.submissionId === 'string' ? `Submission ${payload.submissionId}` : task.title,
            });
            return;
        }
        if (task.batchId) setBatchDetail({ batchId: task.batchId, instanceId: '' });
    };

    const openEdit = async (reimbursementId: string, context: { type: 'query'; queryText?: string; level?: number }) => {
        try {
            setEditTarget({ reimbursement: await fetchReimbursementById(reimbursementId), context });
        } catch {
            errorConfirmation('Could not load this reimbursement');
        }
    };

    // Every row opens something. A domain with no canonical view falls back to the generic one —
    // without it, `Detail` was undefined and the click rendered nothing at all.
    const DetailComponent = detail
        ? (getApprovalDomain(detail.instance.workflowType)?.Detail ?? GenericDetail)
        : undefined;

    const rowHandlers: InboxRowHandlers = {
        onOpen: (row) => { if (row.step) openStep(row.step); else if (row.task) openTask(row.task); },
        onApprove: (row) => { if (row.step) void decide(row.step, 'approve'); else if (row.task) void decideSupport(row.task, true); },
        onReject: (row) => { if (row.step) setRejectTarget(row.step); else if (row.task) void decideSupport(row.task, false); },
        onMarkRead: (row) => { if (row.task) openTask(row.task); },
    };
    const isBulkRunning = isBulkBusy || isMarkingRead;
    const isRowBusy = (row: InboxRow) => isBulkRunning || busyId === (row.step?.id ?? row.task?.id);

    const renderTabContent = () => (
        <div className="flex w-full flex-col gap-4 pt-4 pb-12">
            {rows.length > 0 && (
                <InboxToolbar
                    filters={filters}
                    total={rows.length}
                    filter={activeFilter}
                    onFilterChange={(key) => { setFilter(key); clearSelection(); }}
                    view={view}
                    onViewChange={setView}
                    selectableCount={selectableRows.length}
                    selectedCount={selectedRows.length}
                    onSelectAll={selectAll}
                />
            )}

            <InboxBulkBar
                selected={selectedRows}
                isBusy={isBulkRunning}
                onApprove={(chosen) => bulkDecide('approve', chosen)}
                onReject={(chosen, reason) => bulkDecide('reject', chosen, reason)}
                onMarkRead={markSelectedRead}
                onClear={clearSelection}
            />

            {/* Said out loud, because a queue quietly cut at its ceiling would read as an empty
                one to the person accountable for the work in it. The number counts the steps
                naming them rather than the cards below, so the wording stays approximate. */}
            {!loading && queueBound && (
                <Alert variant="info" role="status">
                    <Info aria-hidden />
                    <AlertDescription>
                        Showing the {queueBound.limit} longest-waiting items
                        {queueBound.pendingSteps ? ` of about ${queueBound.pendingSteps}` : ''}. Work through
                        these and the rest will follow.
                    </AlertDescription>
                </Alert>
            )}

            {loading && rows.length === 0 ? (
                <div className="flex justify-center py-20"><Spinner className="size-6 text-primary" /></div>
            ) : rows.length === 0 ? (
                <EmptyState icon={<CircleCheck />} title={SEGMENTS.find((s) => s.key === segment)?.blank} />
            ) : view === InboxView.TABLE ? (
                <InboxTable
                    rows={visibleRows}
                    segment={segment}
                    isRowBusy={isRowBusy}
                    selection={selection}
                    onSelectionChange={setSelection}
                    {...rowHandlers}
                />
            ) : (
                <AutoGrid min={340} stretch={visibleRows.length > 3}>
                    {visibleRows.map((row) => (
                        <InboxCard
                            key={row.id}
                            row={row}
                            isBusy={isRowBusy(row)}
                            isSelected={!!selection[row.id]}
                            onSelectedChange={segment === 'mine' ? (r, on) => setSelection((prev) => withSelected(prev, r.id, on)) : undefined}
                            {...rowHandlers}
                        />
                    ))}
                </AutoGrid>
            )}
        </div>
    );

    const tabItems: TabItem[] = SEGMENTS.map((s) => ({
        title: s.label,
        icon: s.key === 'mine' ? 'bi-inbox' : s.key === 'awaiting' ? 'bi-hourglass-split' : 'bi-check2-circle',
        component: renderTabContent(),
        badge: counts[s.key],
    }));

    return (
        <>
            <PageTitle breadcrumbs={[]}>My Inbox</PageTitle>

            <MaterialHeaderTab
                tabItems={tabItems}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                hideScrollButtons
            />

            {/* Domain detail — the registry decides which component, so each domain opens in the
                view it already has rather than a viewer built for this screen. */}
            {detail && DetailComponent && (
                <DetailComponent
                    step={{ ...detail, _uid: detail.id }}
                    onClose={() => setDetail(null)}
                    onDone={() => { setDetail(null); load(); }}
                    canEdit={canApprove}
                    canDecide={segment === 'mine' && canApprove}
                    onApprove={() => { decide(detail, 'approve'); setDetail(null); }}
                    onReject={() => { setRejectTarget(detail); setDetail(null); }}
                />
            )}

            {batchDetail && (
                <BatchDetailModal
                    batchId={batchDetail.batchId}
                    approvalInstanceId={batchDetail.instanceId || null}
                    onClose={() => setBatchDetail(null)}
                    onBatchActionDone={() => load()}
                    // Opened from a queue card, the modal shows that card's slice of the batch —
                    // the expenses you have already passed on do not belong in the list you are
                    // being asked to decide.
                    slice={segment === 'awaiting' ? 'in-flight' : segment === 'mine' ? 'mine' : undefined}
                />
            )}

            {conversation && (
                <QueryConversationDialog
                    reimbursementId={conversation.reimbursementId}
                    batchId={conversation.batchId}
                    focusQueryId={conversation.queryId}
                    requestLabel={conversation.label}
                    onClose={() => setConversation(null)}
                    onChanged={() => load()}
                    onEditRequest={
                        conversation.reimbursementId
                            ? () => {
                                openEdit(conversation.reimbursementId!, {
                                    type: 'query',
                                    queryText: conversation.label,
                                    level: conversation.level,
                                });
                                setConversation(null);
                              }
                            : undefined
                    }
                />
            )}

            <ReimbursementEditModal
                show={!!editTarget}
                onHide={() => setEditTarget(null)}
                reimbursement={editTarget?.reimbursement ?? null}
                editContext={editTarget?.context}
                onSaved={() => { setEditTarget(null); load(); }}
            />

            <RejectReasonModal
                show={!!rejectTarget}
                submitting={rejecting}
                onClose={() => setRejectTarget(null)}
                onConfirm={async (reason) => {
                    if (!rejectTarget) return;
                    setRejecting(true);
                    try {
                        // Close ONLY on success. `decide` swallows the error to show it, so
                        // this used to close either way — the approver saw a toast vanish with
                        // the modal and a row still sitting there, with no idea whether the
                        // rejection had landed. Audit L1.
                        if (await decide(rejectTarget, 'reject', reason)) setRejectTarget(null);
                    } finally { setRejecting(false); }
                }}
            />
        </>
    );
}
