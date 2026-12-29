import { formatDate } from '@utils/dateFormats';
import type { InboxTask } from '@services/inbox';
import type { SemanticTone } from '@app/theme/tokens';
import { APPROVAL_DOMAIN_KEYS, getApprovalDomain } from './domains/registry';
import type { ApprovalStep } from './domains/types';
import { ageOf, outcomeOf, summarise, type WaitOwner } from './InboxItem';
import { isReadOnlyTask, isSystemPinSupportApproval, TASK_FILTERS, taskStyleOf } from './inbox-tasks';

export type InboxSegment = 'mine' | 'awaiting' | 'done';

/** Ticked items by row id: the shape the kit's DataTable keeps its selection in. */
export type InboxSelection = Record<string, true>;

export const withSelected = (selection: InboxSelection, id: string, isSelected: boolean): InboxSelection => {
    const { [id]: _removed, ...rest } = selection;
    return isSelected ? { ...rest, [id]: true } : rest;
};

/** One thing in the Inbox, approval or task, in the shape both the cards and the table draw. */
export interface InboxRow {
    id: string;
    step?: ApprovalStep;
    task?: InboxTask;
    /** Which filter it sits under. */
    filterKey: string;
    kind: { label: string; tone: SemanticTone; icon: string };
    title: string;
    requester: { name: string; avatarUrl: string | null } | null;
    facts: string;
    value: string | null;
    note: string | null;
    chips: Array<{ label: string; tone: SemanticTone }>;
    waits: WaitOwner[];
    receivedAt: string;
    status: { label: string; tone: SemanticTone };
    /** What the open button says; null when there is nothing to open. */
    openLabel: string | null;
    /** Approve / Reject are offered on this row. */
    canDecide: boolean;
    /** It can be ticked and approved or rejected with others. */
    canBulkDecide: boolean;
    canMarkRead: boolean;
}

interface RowContext {
    segment: InboxSegment;
    canApprove: boolean;
}

const domainKeyOf = (step: ApprovalStep): string => {
    const type = (step.instance.workflowType || '').toLowerCase();
    return APPROVAL_DOMAIN_KEYS.includes(type) ? type : 'other';
};

const stepWaits = (step: ApprovalStep, own?: WaitOwner[]): WaitOwner[] => {
    if (own?.length) return own;
    if (!step.waitingOn?.name) return [];
    const isEmployee = step.waitingOn.role === 'EMPLOYEE';
    return [{ reason: isEmployee ? 'Waiting for' : 'Now with', who: step.waitingOn.name, tone: isEmployee ? 'warning' : 'neutral' }];
};

export const stepRow = (step: ApprovalStep, { segment, canApprove }: RowContext): InboxRow => {
    const details = step.requestDetails;
    const domain = getApprovalDomain(step.instance.workflowType);
    const summary = summarise(step, segment);
    const users = step.instance.employee?.users;
    const isResubmitted = Number(details?.resubmittedCount ?? 0) > 0;
    const receivedAt = String(details?.submittedAt ?? step.instance.createdAt ?? '');
    const isDone = segment === 'done';
    const outcome = isDone ? outcomeOf(step) : null;
    const age = ageOf(receivedAt);
    const canDecide = segment === 'mine' && canApprove;

    return {
        id: `step:${step.id}`,
        step,
        filterKey: domainKeyOf(step),
        kind: {
            label: isResubmitted ? 'Resubmitted' : domain?.label ?? 'Other',
            tone: isResubmitted ? 'indigo' : domain?.tone ?? 'neutral',
            icon: domain?.icon ?? 'information',
        },
        title: summary.title,
        requester: {
            name: users ? `${users.firstName} ${users.lastName}`.trim() : 'Employee',
            avatarUrl: step.instance.employee?.avatar ?? null,
        },
        facts: summary.facts.join(' · '),
        value: summary.value ?? null,
        note: summary.note ? `${summary.noteLabel ?? 'Reason'}: ${summary.note}` : null,
        chips: summary.chips ?? [],
        waits: isDone ? [] : stepWaits(step, summary.waits),
        receivedAt,
        status: outcome
            ? { label: outcome.at ? `${outcome.label} ${formatDate(outcome.at)}` : outcome.label, tone: outcome.tone }
            : { label: age.label, tone: age.tone },
        openLabel: 'View',
        canDecide,
        // A batch with nothing left in front of this approver would only come back as a failure.
        canBulkDecide: canDecide && details?.pendingCount !== 0,
        canMarkRead: false,
    };
};

export const taskRow = (task: InboxTask, { segment }: RowContext): InboxRow => {
    const style = taskStyleOf(task);
    const isDone = segment === 'done';
    const isRead = isReadOnlyTask(task);
    const isSupport = isSystemPinSupportApproval(task);
    const age = ageOf(task.createdAt);

    return {
        id: `task:${task.id}`,
        task,
        filterKey: TASK_FILTERS.find((f) => f.types.includes(task.type))?.key ?? 'other',
        kind: { label: isDone ? style.doneLabel : style.label, tone: style.tone, icon: style.icon },
        title: task.title,
        requester: null,
        facts: '',
        value: null,
        note: task.message,
        chips: [],
        waits: [],
        receivedAt: task.createdAt ?? '',
        status: isDone ? { label: 'Done', tone: 'success' } : { label: age.label, tone: age.tone },
        // Read-only and support cards are acted on by their own buttons; there is nothing to open.
        openLabel: isRead || isSupport ? null : isDone ? 'View' : style.cta,
        canDecide: isSupport && segment === 'mine',
        // A support request hands over someone's PIN access, so it is always decided on its own.
        canBulkDecide: false,
        canMarkRead: isRead && segment === 'mine',
    };
};

export const isSelectable = (row: InboxRow): boolean => row.canBulkDecide || row.canMarkRead;

export interface InboxFilter {
    key: string;
    label: string;
    tone: SemanticTone;
    count: number;
}

/** Only filters with something behind them, approvals first, so their counts add up to "All". */
export const filtersOf = (rows: InboxRow[]): InboxFilter[] => {
    const known: Omit<InboxFilter, 'count'>[] = [
        ...APPROVAL_DOMAIN_KEYS.map((key) => ({ key, label: getApprovalDomain(key)?.label ?? key, tone: getApprovalDomain(key)?.tone ?? ('neutral' as const) })),
        { key: 'other', label: 'Other', tone: 'neutral' },
        ...TASK_FILTERS.map(({ key, label, tone }) => ({ key, label, tone })),
    ];
    return known
        .map((f) => ({ ...f, count: rows.filter((r) => r.filterKey === f.key).length }))
        .filter((f) => f.count > 0);
};
