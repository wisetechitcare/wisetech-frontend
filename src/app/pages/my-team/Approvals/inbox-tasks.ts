import type { InboxTask } from '@services/inbox';
import type { SemanticTone } from '@app/theme/tokens';

/** Employee-facing and approver-actionable inbox tasks.
 *
 *  TASK_ASSIGNED belongs here because a task somebody put on your plate is waiting on you in
 *  exactly the sense this tab means. It arrives with the same alert that rings the bell, but
 *  unlike the bell it stays until the work is done, reassigned or dismissed. */
export const MY_TASK_TYPES = new Set<string>([
    'QUERY_RECEIVED', 'REJECTION_RECEIVED', 'ACTION_REQUIRED', 'QUERY_RESPONSE_RECEIVED',
    'TASK_ASSIGNED',
]);

/** Tasks where you are waiting on someone else. */
export const AWAITING_TASK_TYPES = new Set<string>([]);

interface TaskStyle {
    tone: SemanticTone;
    icon: string;
    cta: string;
    label: string;
    doneLabel: string;
}

const TASK_STYLE: Record<string, TaskStyle> = {
    QUERY_RECEIVED: { tone: 'warning', icon: 'message-text-2', cta: 'Answer', label: 'Question for You', doneLabel: 'You Answered' },
    REJECTION_RECEIVED: { tone: 'danger', icon: 'cross-circle', cta: 'Mark as Read', label: 'Expense Rejected', doneLabel: 'You Have Seen This' },
    ACTION_REQUIRED: { tone: 'warning', icon: 'shield-cross', cta: 'Mark as Read', label: 'Needs Your Attention', doneLabel: 'Marked as Read' },
    QUERY_RESPONSE_RECEIVED: { tone: 'cyan', icon: 'message-text-2', cta: 'Review', label: 'They Answered You', doneLabel: 'You Reviewed It' },
    TASK_ASSIGNED: { tone: 'brand', icon: 'abstract-26', cta: 'Open Task', label: 'Task Assigned to You', doneLabel: 'Task Closed' },
};

const SUPPORT_STYLE: TaskStyle = {
    tone: 'warning', icon: 'shield-tick', cta: 'Approve', label: 'System PIN Support', doneLabel: 'Support Decided',
};

/** Filters for tasks. Every type in MY_TASK_TYPES is in one, so the filters add up to "All". */
export const TASK_FILTERS: Array<{ key: string; label: string; tone: SemanticTone; types: string[] }> = [
    { key: 'task:assigned', label: 'Task', tone: 'brand', types: ['TASK_ASSIGNED'] },
    { key: 'task:question', label: 'Question', tone: 'cyan', types: ['QUERY_RECEIVED', 'QUERY_RESPONSE_RECEIVED'] },
    { key: 'task:rejected', label: 'Rejected Expense', tone: 'danger', types: ['REJECTION_RECEIVED'] },
    { key: 'task:attention', label: 'Needs Attention', tone: 'warning', types: ['ACTION_REQUIRED'] },
];

/** System PIN Support Access — approve/reject from Inbox (not the Support Access panel). */
export const isSystemPinSupportApproval = (task: InboxTask): boolean =>
    task.entityType === 'system_pin_support_request' || task.payload?.kind === 'system_pin_support_approval';

export const supportRequestId = (task: InboxTask): string | null => {
    const fromPayload = task.payload?.requestId;
    return (typeof fromPayload === 'string' && fromPayload) || task.entityId || null;
};

export const taskStyleOf = (task: InboxTask): TaskStyle =>
    isSystemPinSupportApproval(task) ? SUPPORT_STYLE : TASK_STYLE[task.type] ?? TASK_STYLE.ACTION_REQUIRED;

/** Tasks that ask for nothing more than being read, so several can be cleared at once. */
export const isReadOnlyTask = (task: InboxTask): boolean =>
    task.type === 'REJECTION_RECEIVED' || (task.type === 'ACTION_REQUIRED' && !isSystemPinSupportApproval(task));
