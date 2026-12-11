import { describe, expect, test } from 'vitest';

import { ViewerAttendance, meetingActionBlocks, viewerAttendanceOf, type MeetingActionTarget } from './meeting-actions';

const NOW = Date.parse('2026-12-10T12:00:00Z');
const ME = 'emp-1';
const all = { onRemind: () => {}, onLogTime: () => {}, onEdit: () => {}, onCancel: () => {}, onDelete: () => {}, onRecords: () => {} };
const meeting = (over: Partial<MeetingActionTarget> = {}): MeetingActionTarget => ({
    id: 'm1', title: 'Review', startDate: '2026-12-11T10:00:00Z', lifecycle: 'SCHEDULED',
    employeeId: ME, canManage: true, ...over,
});
const allowed = (m: MeetingActionTarget, viewer = ME, h = all) =>
    Object.entries(meetingActionBlocks(m, viewer, h, NOW)).filter(([, why]) => !why).map(([k]) => k).sort();

describe('meetingActionBlocks', () => {
    test('upcoming, organizer: everything but log time', () => {
        expect(allowed(meeting())).toEqual(['agenda', 'cancel', 'delete', 'detail', 'edit', 'mom', 'remind']);
    });

    test('already started: no reminder, no log time yet', () => {
        const blocks = meetingActionBlocks(meeting({ startDate: '2026-12-10T11:30:00Z' }), ME, all, NOW);
        expect(blocks.remind).toBe('This meeting has already started.');
        expect(blocks.logTime).not.toBeNull();
    });

    test('finished with time logged: log time open, cancel refused', () => {
        const blocks = meetingActionBlocks(meeting({ lifecycle: 'COMPLETED', loggedMinutes: 30 }), ME, all, NOW);
        expect(blocks.logTime).toBeNull();
        expect(blocks.cancel).toMatch(/Time has been logged/);
    });

    test('cancelled: only restore and delete', () => {
        expect(allowed(meeting({ lifecycle: 'CANCELLED' }))).toEqual(['cancel', 'delete']);
    });

    test('project manager can edit and cancel but not delete (server rule: organizer only)', () => {
        const blocks = meetingActionBlocks(meeting({ employeeId: 'someone-else' }), ME, all, NOW);
        expect(blocks.edit).toBeNull();
        expect(blocks.cancel).toBeNull();
        expect(blocks.delete).toBe('Only the meeting organizer can delete it.');
    });

    test('invitee: no manage actions; agenda and minutes are left to the server', () => {
        expect(allowed(meeting({ employeeId: 'someone-else', canManage: false })))
            .toEqual(['agenda', 'detail', 'mom', 'remind']);
    });

    test('no delete permission on the page', () => {
        const { onDelete: _skip, ...rest } = all;
        expect(meetingActionBlocks(meeting(), ME, rest, NOW).delete).toBe("You don't have permission to delete meetings.");
    });
});

describe('attendance', () => {
    const withAttendance = { ...all, onAttendance: () => {} };
    const ended = (attendee: NonNullable<MeetingActionTarget['attendees']>[number]) =>
        meeting({ lifecycle: 'COMPLETED', attendees: [attendee] });

    test('viewer state: absent, logged, unanswered, not on it', () => {
        expect(viewerAttendanceOf(ended({ id: ME, absent: true, pendingTimesheet: false }), ME)).toBe(ViewerAttendance.ABSENT);
        expect(viewerAttendanceOf(ended({ id: ME, pendingTimesheet: false }), ME)).toBe(ViewerAttendance.LOGGED);
        expect(viewerAttendanceOf(ended({ id: ME, pendingTimesheet: true }), ME)).toBe(ViewerAttendance.UNANSWERED);
        expect(viewerAttendanceOf(ended({ id: 'someone-else' }), ME)).toBeNull();
    });

    test('answerable once ended, including changing an absent answer', () => {
        expect(meetingActionBlocks(ended({ id: ME, pendingTimesheet: true }), ME, withAttendance, NOW).attendance).toBeNull();
        expect(meetingActionBlocks(ended({ id: ME, absent: true }), ME, withAttendance, NOW).attendance).toBeNull();
    });

    test('refused: not ended, logged time, not on it, not on this page', () => {
        const upcoming = meeting({ attendees: [{ id: ME, pendingTimesheet: true }] });
        expect(meetingActionBlocks(upcoming, ME, withAttendance, NOW).attendance).toMatch(/once the meeting has ended/);
        expect(meetingActionBlocks(ended({ id: ME, pendingTimesheet: false }), ME, withAttendance, NOW).attendance).toMatch(/time is logged/);
        expect(meetingActionBlocks(ended({ id: 'someone-else' }), ME, withAttendance, NOW).attendance).toMatch(/aren't on this meeting/);
        expect(meetingActionBlocks(ended({ id: ME, pendingTimesheet: true }), ME, all, NOW).attendance).not.toBeNull();
    });
});
