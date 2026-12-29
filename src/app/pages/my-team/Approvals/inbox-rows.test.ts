import { describe, expect, it, vi } from 'vitest';

import type { InboxTask } from '@services/inbox';
import type { ApprovalStep } from './domains/types';

vi.mock('./domains/registry', () => ({
    APPROVAL_DOMAIN_KEYS: ['attendance', 'reimbursement'],
    getApprovalDomain: (key?: string) => (key ? { key, label: key, tone: 'warning', icon: 'time' } : undefined),
}));

const { filtersOf, isSelectable, stepRow, taskRow, withSelected } = await import('./inbox-rows');

const mine = { segment: 'mine', canApprove: true } as const;
const step = (workflowType: string, requestDetails: object = {}): ApprovalStep => ({
    id: workflowType, instanceId: 'i', level: 1, status: 'pending', requestDetails,
    instance: {
        id: 'i', workflowType, requestId: 'r', requestModel: 'm', currentLevel: 1, totalLevels: 1, status: 'pending',
        createdAt: '2026-12-29T06:00:00.000Z', employee: { id: 'e', users: { firstName: 'Asha', lastName: 'Rao' } },
    },
});
const task = (type: string, over: Partial<InboxTask> = {}) => ({
    id: type, type, status: 'OPEN', entityType: 'x', entityId: 'x', title: type, message: null, payload: null,
    createdAt: '2026-12-29T06:00:00.000Z', ...over,
}) as InboxTask;

describe('inbox rows', () => {
    it('lets approvals be decided together only while they wait for an approver', () => {
        expect(stepRow(step('attendance'), mine).canBulkDecide).toBe(true);
        expect(stepRow(step('attendance'), { segment: 'done', canApprove: true }).canBulkDecide).toBe(false);
        expect(stepRow(step('attendance'), { segment: 'mine', canApprove: false }).canBulkDecide).toBe(false);
    });

    it('leaves out a reimbursement batch with nothing left to decide', () => {
        expect(stepRow(step('reimbursement', { pendingCount: 0 }), mine).canBulkDecide).toBe(false);
        expect(stepRow(step('reimbursement', { pendingCount: 2 }), mine).canBulkDecide).toBe(true);
    });

    it('never offers assigned work or a PIN support request for bulk action', () => {
        expect(isSelectable(taskRow(task('TASK_ASSIGNED'), mine))).toBe(false);
        const support = taskRow(task('ACTION_REQUIRED', { entityType: 'system_pin_support_request' }), mine);
        expect(isSelectable(support)).toBe(false);
        expect(support.canDecide).toBe(true);
    });

    it('lets notices be marked as read together', () => {
        expect(taskRow(task('ACTION_REQUIRED'), mine).canMarkRead).toBe(true);
        expect(taskRow(task('ACTION_REQUIRED'), { segment: 'done', canApprove: true }).canMarkRead).toBe(false);
    });

    it('gives every row a filter, so the counts add up to All', () => {
        const rows = [stepRow(step('attendance'), mine), stepRow(step('something-new'), mine), taskRow(task('TASK_ASSIGNED'), mine), taskRow(task('QUERY_RECEIVED'), mine)];
        expect(filtersOf(rows).reduce((sum, f) => sum + f.count, 0)).toBe(rows.length);
    });

    it('drops an unticked row from the selection', () => {
        expect(withSelected({ a: true, b: true }, 'a', false)).toEqual({ b: true });
        expect(withSelected({ b: true }, 'a', true)).toEqual({ a: true, b: true });
    });
});
