import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';

import { announcementStatus, AnnouncementStatus, currentOrNextRun, isAnnouncementLive } from './announcement-status';

// Stored the way the server stores them: the start at 00:00 UTC, the end at 23:59:59.999 IST.
const PAY_DAY = { fromDate: '2027-01-01T00:00:00.000Z', toDate: '2027-01-01T18:29:59.999Z' };
const WEEK = { fromDate: '2026-12-28T00:00:00.000Z', toDate: '2027-01-03T18:29:59.999Z' };

describe('announcementStatus', () => {
    it('has not started before its first day', () => {
        expect(announcementStatus(PAY_DAY, dayjs('2026-12-31T23:00:00'))).toBe(AnnouncementStatus.NOT_STARTED);
    });

    it('is live for the whole of its first day, from midnight', () => {
        expect(announcementStatus(PAY_DAY, dayjs('2027-01-01T00:05:00'))).toBe(AnnouncementStatus.LIVE);
        expect(announcementStatus(PAY_DAY, dayjs('2027-01-01T23:55:00'))).toBe(AnnouncementStatus.LIVE);
    });

    it('has ended the day after its last day', () => {
        expect(announcementStatus(PAY_DAY, dayjs('2027-01-02T00:01:00'))).toBe(AnnouncementStatus.ENDED);
    });

    it('is live on every day in between', () => {
        expect(isAnnouncementLive(WEEK, dayjs('2026-12-31T12:00:00'))).toBe(true);
        expect(isAnnouncementLive(WEEK, dayjs('2027-01-03T21:00:00'))).toBe(true);
        expect(isAnnouncementLive(WEEK, dayjs('2027-01-04T09:00:00'))).toBe(false);
    });

    it('treats a missing date as open on that side', () => {
        expect(isAnnouncementLive({ fromDate: null, toDate: null })).toBe(true);
        expect(announcementStatus({ fromDate: '2099-01-01T00:00:00.000Z' })).toBe(AnnouncementStatus.NOT_STARTED);
    });
});

describe('a repeating announcement', () => {
    // Pay Day on the 1st, shown for that one day, every month, 12 times.
    const MONTHLY_PAY_DAY = {
        ...PAY_DAY,
        recurrence: JSON.stringify({ freq: 'MONTHLY', interval: 1, monthlyBy: 'DATE', end: { type: 'COUNT', count: 12 } }),
    };

    it('is live on the same date every month', () => {
        expect(isAnnouncementLive(MONTHLY_PAY_DAY, dayjs('2027-01-01T10:00:00'))).toBe(true);
        expect(isAnnouncementLive(MONTHLY_PAY_DAY, dayjs('2027-02-01T10:00:00'))).toBe(true);
        expect(isAnnouncementLive(MONTHLY_PAY_DAY, dayjs('2027-07-01T10:00:00'))).toBe(true);
    });

    it('waits between runs, then ends after the last one', () => {
        expect(announcementStatus(MONTHLY_PAY_DAY, dayjs('2027-01-15T10:00:00'))).toBe(AnnouncementStatus.UPCOMING);
        expect(currentOrNextRun(MONTHLY_PAY_DAY, dayjs('2027-01-15T10:00:00'))?.from.format('YYYY-MM-DD')).toBe('2027-02-01');
        expect(isAnnouncementLive(MONTHLY_PAY_DAY, dayjs('2027-12-01T10:00:00'))).toBe(true);
        expect(announcementStatus(MONTHLY_PAY_DAY, dayjs('2028-01-01T10:00:00'))).toBe(AnnouncementStatus.ENDED);
    });

    it('has not started before its first run', () => {
        expect(announcementStatus(MONTHLY_PAY_DAY, dayjs('2026-12-31T10:00:00'))).toBe(AnnouncementStatus.NOT_STARTED);
    });

    it('repeats a multi-day span whole', () => {
        const WEEKLY_RECAP = { ...WEEK, recurrence: JSON.stringify({ freq: 'MONTHLY', interval: 1, end: { type: 'COUNT', count: 3 } }) };
        expect(isAnnouncementLive(WEEKLY_RECAP, dayjs('2027-02-01T10:00:00'))).toBe(true);
        expect(isAnnouncementLive(WEEKLY_RECAP, dayjs('2027-02-03T10:00:00'))).toBe(true);
        expect(announcementStatus(WEEKLY_RECAP, dayjs('2027-02-05T10:00:00'))).toBe(AnnouncementStatus.UPCOMING);
    });
});
