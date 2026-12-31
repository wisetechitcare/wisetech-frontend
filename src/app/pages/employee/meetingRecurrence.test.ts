import { describe, it, expect, beforeAll } from 'vitest';
import dayjs from 'dayjs';
import { configureWeekStart } from '@utils/configureWeekStart';
import { expandOccurrences, ruleForPreset, validateRule, describeRule, presetLabel, MAX_OCCURRENCES } from './meetingRecurrence';

// Match the production locale: weeks start on Monday. Without this, startOf('week')
// returns Sunday and locale-dependent arithmetic passes here but breaks in the app.
beforeAll(() => { configureWeekStart(); });

// Monday 7 Dec 2026, 10:00–11:00 local.
const start = dayjs('2026-12-07T10:00:00');
const end = start.add(1, 'hour');
const days = (rule: Parameters<typeof expandOccurrences>[0]) =>
    expandOccurrences(rule, start.toISOString(), end.toISOString()).map((o) => dayjs(o.startDate).format('YYYY-MM-DD HH:mm'));

describe('meeting repeats', () => {
    it('daily, keeping the time', () => {
        expect(days({ freq: 'DAILY', interval: 1, end: { type: 'COUNT', count: 3 } }))
            .toEqual(['2026-12-07 10:00', '2026-12-08 10:00', '2026-12-09 10:00']);
    });

    it('weekly on chosen days, every 2 weeks', () => {
        expect(days({ freq: 'WEEKLY', interval: 2, byWeekday: [1, 3], end: { type: 'COUNT', count: 4 } }))
            .toEqual(['2026-12-07 10:00', '2026-12-09 10:00', '2026-12-21 10:00', '2026-12-23 10:00']);
    });

    it('every weekday skips the weekend', () => {
        const out = days({ ...ruleForPreset('WEEKDAYS', start)!, end: { type: 'COUNT', count: 6 } });
        expect(out.at(-1)).toBe('2026-12-14 10:00');
    });

    it('monthly on the nth weekday (1st Monday)', () => {
        expect(days({ freq: 'MONTHLY', interval: 1, monthlyBy: 'NTH_WEEKDAY', end: { type: 'COUNT', count: 3 } }))
            .toEqual(['2026-12-07 10:00', '2027-01-04 10:00', '2027-02-01 10:00']);
    });

    it('monthly on the same date', () => {
        const out = days(ruleForPreset('MONTHLY_DATE', start)!);
        expect(out).toHaveLength(10);
        expect(out.slice(0, 3)).toEqual(['2026-12-07 10:00', '2027-01-07 10:00', '2027-02-07 10:00']);
    });

    it('monthly on the 31st uses the last day of shorter months, then returns to the 31st', () => {
        const s = dayjs('2026-12-31T09:00:00');
        const out = expandOccurrences({ freq: 'MONTHLY', interval: 1, monthlyBy: 'DATE', end: { type: 'COUNT', count: 5 } },
            s.toISOString(), s.add(1, 'hour').toISOString()).map((o) => dayjs(o.startDate).format('MM-DD'));
        expect(out).toEqual(['12-31', '01-31', '02-28', '03-31', '04-30']);
    });

    it('ends on a date, and never past a year or 100 times', () => {
        expect(days({ freq: 'DAILY', interval: 1, end: { type: 'UNTIL', until: '2026-12-09' } })).toHaveLength(3);
        expect(days({ freq: 'DAILY', interval: 1, end: { type: 'COUNT', count: 500 } })).toHaveLength(MAX_OCCURRENCES);
    });

    it('validates the limits', () => {
        expect(validateRule({ freq: 'DAILY', interval: 1, end: { type: 'COUNT', count: 1 } }, start)).toMatch(/2–100/);
        expect(validateRule({ freq: 'DAILY', interval: 1, end: { type: 'UNTIL', until: '2028-12-07' } }, start)).toMatch(/one year/);
        expect(validateRule({ freq: 'WEEKLY', interval: 1, byWeekday: [], end: { type: 'COUNT', count: 5 } }, start)).toMatch(/day of the week/);
        expect(validateRule(ruleForPreset('WEEKLY', start)!, start)).toBeNull();
    });

    it('speaks like Google', () => {
        expect(presetLabel('WEEKLY', start)).toBe('Weekly on Monday');
        expect(presetLabel('MONTHLY_DATE', start)).toBe('Monthly on day 7');
        expect(presetLabel('MONTHLY_DATE', dayjs('2026-12-31'))).toBe('Monthly on day 31 (or the last day of a shorter month)');
        expect(presetLabel('MONTHLY_NTH', start)).toBe('Monthly on the first Monday');
        expect(describeRule(ruleForPreset('WEEKDAYS', start)!, start)).toBe('Every weekday · 10 times');
    });
});
