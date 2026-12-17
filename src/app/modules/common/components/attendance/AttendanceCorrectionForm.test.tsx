// @vitest-environment jsdom
import { describe, test, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AttendanceCorrectionForm } from './AttendanceCorrectionForm';

import { correctionContextFromDay, emptyDraft } from './attendanceRequest';
import type { AttendanceCorrection } from './useAttendanceCorrection';

afterEach(cleanup);

const correction = (over: Partial<AttendanceCorrection> = {}): AttendanceCorrection =>
  ({
    mode: 'raise',
    asAdmin: false,
    date: '2026-09-15',
    employeeId: 'emp-1',
    day: null,
    loadingDay: false,
    timezone: 'Asia/Kolkata',
    methods: [{ value: 'wm-office', label: 'Office' }],
    draft: { ...emptyDraft('checkout'), checkOut: '19:50', workingMethodId: 'wm-office', remarks: 'forgot' },
    onDraftChange: vi.fn(),
    kinds: ['checkin', 'checkout', 'both'],
    kindBlocked: () => null,
    context: correctionContextFromDay(null),
    refusal: null,
    nothingLeft: false,
    gate: { checking: false, blocked: false, blockingDate: '' },
    blocked: false,
    status: '0',
    setStatus: vi.fn(),
    attempted: false,
    saving: false,
    canSubmit: true,
    submit: vi.fn(),
    ...over,
  }) as AttendanceCorrection;

describe('AttendanceCorrectionForm — an open day', () => {
  test('shows the shared fields and submits', async () => {
    const c = correction();
    render(<AttendanceCorrectionForm correction={c} onCancel={() => {}} />);

    expect(screen.getByText('What are you correcting?')).toBeTruthy();
    expect(screen.getAllByText(/Working method/i).length).toBeGreaterThan(0);

    await userEvent.click(screen.getByRole('button', { name: /submit request/i }));
    expect(c.submit).toHaveBeenCalledTimes(1);
  });

  test('never shows a status control to an employee', () => {
    render(<AttendanceCorrectionForm correction={correction()} onCancel={() => {}} />);
    expect(screen.queryByText('Status')).toBeNull();
  });

  test('shows the status control when an admin is deciding', () => {
    render(<AttendanceCorrectionForm correction={correction({ asAdmin: true })} showStatus onCancel={() => {}} />);
    expect(screen.getAllByText('Status').length).toBeGreaterThan(0);
  });

  test('labels an edit as saving changes, not raising a request', () => {
    render(<AttendanceCorrectionForm correction={correction({ mode: 'edit' })} onCancel={() => {}} />);
    expect(screen.getByRole('button', { name: /save changes/i })).toBeTruthy();
  });

  test('disables submit while it cannot be sent', () => {
    render(<AttendanceCorrectionForm correction={correction({ canSubmit: false })} onCancel={() => {}} />);
    expect((screen.getByRole('button', { name: /submit request/i }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('AttendanceCorrectionForm — a closed day says why', () => {
  test('explains a closed window and hides the fields and submit', () => {
    const refusal = 'This date is outside the correction window. Corrections can be raised for 18 Aug 2026 onwards.';
    render(<AttendanceCorrectionForm correction={correction({ refusal, blocked: true })} onCancel={() => {}} />);

    expect(screen.getByRole('alert').textContent).toContain('18 Aug 2026');
    expect(screen.queryByText('What are you correcting?')).toBeNull();
    expect(screen.queryByRole('button', { name: /submit request/i })).toBeNull();
  });

  test('names the earlier day that has to be filled first', () => {
    const c = correction({ gate: { checking: false, blocked: true, blockingDate: '2026-09-12' }, blocked: true });
    render(<AttendanceCorrectionForm correction={c} onCancel={() => {}} />);
    expect(screen.getByRole('alert').textContent).toContain('12-09-2026');
  });

  test('says when both halves are already awaiting approval', () => {
    render(<AttendanceCorrectionForm correction={correction({ nothingLeft: true, blocked: true })} onCancel={() => {}} />);
    expect(screen.getByText(/already awaiting approval/i)).toBeTruthy();
  });
});
