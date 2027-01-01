import { describe, expect, it } from 'vitest';
import { sendForApprovalError } from './sendForApprovalError';

const failure = (status: number, detail?: string) => ({ response: { status, data: { message: 'Forbidden', detail } } });

describe('sendForApprovalError', () => {
  it('gives the server reason and says the drafts are safe', () => {
    const out = sendForApprovalError(failure(400, "There's no approver set up."));
    expect(out).toEqual({
      title: "Couldn't Send for Approval",
      message: "There's no approver set up.\nNothing was sent, and your drafts are still saved.",
      reload: false,
    });
  });

  it('never shows a server fault to the person', () => {
    const { message } = sendForApprovalError(failure(500, 'Invalid prisma.reimbursement.create() invocation'));
    expect(message).not.toContain('prisma');
    expect(message).toContain('still saved');
  });

  it('reloads on a conflict, without promising the drafts are there', () => {
    const out = sendForApprovalError(failure(409, 'Your drafts changed.'));
    expect(out.reload).toBe(true);
    expect(out.message).toBe('Your drafts changed.');
  });

  it.each([new Error('Network Error'), failure(504)])('does not claim an outcome when there was no answer', (error) => {
    const out = sendForApprovalError(error);
    expect(out.reload).toBe(true);
    expect(out.message).not.toContain('Nothing was sent');
  });
});
