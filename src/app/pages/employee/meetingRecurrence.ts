import dayjs, { Dayjs } from 'dayjs';

/**
 * Google-Calendar-style repeat rules for meetings. PURE — tested in meetingRecurrence.test.ts.
 *
 * Expanded HERE, in the browser, so "every Monday at 10:00" means the user's Monday and their
 * 10:00. The server stores the rule as JSON and checks the dates it is sent
 * (wisetech-backend/src/utils/meetingSeries.ts holds the same limits).
 */

export const MAX_OCCURRENCES = 100;
/** A repeat may end at most this far after the first occurrence. */
export const MAX_SPAN_DAYS = 366;

export type RepeatFreq = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface RecurrenceRule {
    freq: RepeatFreq;
    /** Every N days / weeks / months / years. */
    interval: number;
    /** WEEKLY only: weekdays, 0 = Sunday … 6 = Saturday. */
    byWeekday?: number[];
    /** MONTHLY only: on the same date (12th) or the same nth weekday (2nd Tuesday). */
    monthlyBy?: 'DATE' | 'NTH_WEEKDAY';
    /** No "never": a repeat always ends on a date or after a count. */
    end: { type: 'COUNT'; count: number } | { type: 'UNTIL'; until: string };
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ORDINALS = ['first', 'second', 'third', 'fourth', 'last'];

/** Which "nth weekday" of its month a date is; the 5th one is called "last", as Google does. */
const nthOfMonth = (d: Dayjs) => Math.min(Math.ceil(d.date() / 7), 5);

/** The date of the nth `weekday` in a month (n = 5 → the last one). */
const nthWeekdayIn = (month: Dayjs, weekday: number, n: number): Dayjs | null => {
    const first = month.startOf('month');
    let d = first.add((weekday - first.day() + 7) % 7, 'day');
    if (n === 5) {
        while (d.add(7, 'day').month() === first.month()) d = d.add(7, 'day');
        return d;
    }
    d = d.add((n - 1) * 7, 'day');
    return d.month() === first.month() ? d : null;
};

/** "day 12"; from the 29th on it says what happens in a month without that date. */
const monthDayLabel = (start: Dayjs): string =>
    `day ${start.date()}${start.date() > 28 ? ' (or the last day of a shorter month)' : ''}`;

/** The quick picks Google offers, worded for the chosen start date. */
export type RepeatPreset = 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY_DATE' | 'MONTHLY_NTH' | 'YEARLY' | 'WEEKDAYS' | 'CUSTOM';

export const presetLabel = (preset: RepeatPreset, start: Dayjs): string => {
    const day = DAY_NAMES[start.day()];
    switch (preset) {
        case 'NONE': return 'Does not repeat';
        case 'DAILY': return 'Daily';
        case 'WEEKLY': return `Weekly on ${day}`;
        case 'MONTHLY_DATE': return `Monthly on ${monthDayLabel(start)}`;
        case 'MONTHLY_NTH': return `Monthly on the ${ORDINALS[nthOfMonth(start) - 1]} ${day}`;
        case 'YEARLY': return `Annually on ${start.format('MMMM D')}`;
        case 'WEEKDAYS': return 'Every weekday (Monday to Friday)';
        case 'CUSTOM': return 'Custom…';
    }
};

export const REPEAT_PRESETS: RepeatPreset[] = ['NONE', 'DAILY', 'WEEKLY', 'MONTHLY_DATE', 'MONTHLY_NTH', 'YEARLY', 'WEEKDAYS', 'CUSTOM'];

/** Presets end after 10 occurrences by default — change it under Custom. */
export const DEFAULT_END: RecurrenceRule['end'] = { type: 'COUNT', count: 10 };

export const ruleForPreset = (preset: RepeatPreset, start: Dayjs): RecurrenceRule | null => {
    switch (preset) {
        case 'NONE': return null;
        case 'DAILY': return { freq: 'DAILY', interval: 1, end: DEFAULT_END };
        case 'WEEKLY': return { freq: 'WEEKLY', interval: 1, byWeekday: [start.day()], end: DEFAULT_END };
        case 'MONTHLY_DATE': return { freq: 'MONTHLY', interval: 1, monthlyBy: 'DATE', end: DEFAULT_END };
        case 'MONTHLY_NTH': return { freq: 'MONTHLY', interval: 1, monthlyBy: 'NTH_WEEKDAY', end: DEFAULT_END };
        case 'YEARLY': return { freq: 'YEARLY', interval: 1, end: { type: 'COUNT', count: 2 } };
        case 'WEEKDAYS': return { freq: 'WEEKLY', interval: 1, byWeekday: [1, 2, 3, 4, 5], end: DEFAULT_END };
        case 'CUSTOM': return { freq: 'WEEKLY', interval: 1, byWeekday: [start.day()], end: DEFAULT_END };
    }
};

/** The latest date a repeat may end on. */
export const maxUntil = (start: Dayjs) => start.add(MAX_SPAN_DAYS - 1, 'day').format('YYYY-MM-DD');

/** Null when the rule is usable, else what to fix. */
export const validateRule = (rule: RecurrenceRule, start: Dayjs): string | null => {
    if (!Number.isInteger(rule.interval) || rule.interval < 1 || rule.interval > 99) return 'Repeat every 1–99.';
    if (rule.freq === 'WEEKLY' && !rule.byWeekday?.length) return 'Pick at least one day of the week.';
    if (rule.end.type === 'COUNT') {
        if (!Number.isInteger(rule.end.count) || rule.end.count < 2 || rule.end.count > MAX_OCCURRENCES) {
            return `Ends after 2–${MAX_OCCURRENCES} occurrences.`;
        }
    } else {
        const until = dayjs(rule.end.until);
        if (!until.isValid() || until.isBefore(start, 'day')) return 'The end date must be after the first meeting.';
        if (until.isAfter(dayjs(maxUntil(start)), 'day')) return 'A repeat can run for at most one year.';
    }
    const n = expandOccurrences(rule, start.toISOString(), start.add(1, 'hour').toISOString()).length;
    return n < 2 ? 'This repeat has only one occurrence — pick a later end.' : null;
};

/**
 * Every occurrence of the rule, starting with the given meeting itself. Keeps the wall-clock
 * time and duration; a monthly date a month doesn't have (the 31st)
 * falls on its last day, and yearly Feb 29 is skipped in non-leap years.
 */
export const expandOccurrences = (rule: RecurrenceRule, startIso: string, endIso: string) => {
    const start = dayjs(startIso);
    const duration = dayjs(endIso).diff(start, 'minute');
    const until = rule.end.type === 'UNTIL' ? dayjs(rule.end.until).endOf('day') : dayjs(maxUntil(start)).endOf('day');
    const limit = Math.min(rule.end.type === 'COUNT' ? rule.end.count : MAX_OCCURRENCES, MAX_OCCURRENCES);
    const atTime = (d: Dayjs) => d.hour(start.hour()).minute(start.minute()).second(0).millisecond(0);
    const out: Dayjs[] = [];
    const push = (d: Dayjs) => {
        if (out.length < limit && !d.isBefore(start) && !d.isAfter(until)) out.push(d);
    };

    for (let step = 0; out.length < limit && step < 2000; step++) {
        if (rule.freq === 'DAILY') {
            const d = start.add(step * rule.interval, 'day');
            if (d.isAfter(until)) break;
            push(d);
        } else if (rule.freq === 'WEEKLY') {
            const week = start.startOf('week').add(step * rule.interval, 'week');
            if (week.isAfter(until)) break;
            const weekStartDay = week.day(); // 0 (Sun) or 1 (Mon) depending on locale
            for (const wd of [...(rule.byWeekday ?? [start.day()])].sort()) push(atTime(week.add((wd - weekStartDay + 7) % 7, 'day')));
        } else if (rule.freq === 'MONTHLY') {
            const month = start.startOf('month').add(step * rule.interval, 'month');
            if (month.isAfter(until)) break;
            const d = rule.monthlyBy === 'NTH_WEEKDAY'
                ? nthWeekdayIn(month, start.day(), nthOfMonth(start))
                : month.date(Math.min(start.date(), month.daysInMonth()));
            if (d) push(atTime(d));
        } else {
            const year = start.add(step * rule.interval, 'year');
            if (year.isAfter(until)) break;
            if (year.date() === start.date()) push(year); // skips Feb 29 in non-leap years
        }
    }
    return out.map((d) => ({ startDate: d.toISOString(), endDate: d.add(duration, 'minute').toISOString() }));
};

/** "Weekly on Monday, Wednesday · 10 times" — for the form and the meeting card. */
export const describeRule = (rule: RecurrenceRule, start: Dayjs): string => {
    const every = (unit: string) => (rule.interval === 1 ? unit : `Every ${rule.interval} ${unit === 'Daily' ? 'days' : unit === 'Weekly' ? 'weeks' : unit === 'Monthly' ? 'months' : 'years'}`);
    let base: string;
    if (rule.freq === 'DAILY') base = every('Daily');
    else if (rule.freq === 'WEEKLY') {
        const days = [...(rule.byWeekday ?? [])].sort();
        base = days.join() === '1,2,3,4,5' && rule.interval === 1
            ? 'Every weekday'
            : `${every('Weekly')} on ${days.map((d) => DAY_NAMES[d]).join(', ')}`;
    } else if (rule.freq === 'MONTHLY') {
        base = rule.monthlyBy === 'NTH_WEEKDAY'
            ? `${every('Monthly')} on the ${ORDINALS[nthOfMonth(start) - 1]} ${DAY_NAMES[start.day()]}`
            : `${every('Monthly')} on ${monthDayLabel(start)}`;
    } else base = `${every('Annually')} on ${start.format('MMMM D')}`;
    const end = rule.end.type === 'COUNT' ? `${rule.end.count} times` : `until ${dayjs(rule.end.until).format('YYYY.MM.DD')}`;
    return `${base} · ${end}`;
};

/** The stored JSON back to a rule, or null when absent or unreadable. */
export const parseRule = (raw: unknown): RecurrenceRule | null => {
    if (!raw) return null;
    try {
        const r = typeof raw === 'string' ? JSON.parse(raw) : raw;
        return r && typeof r === 'object' && r.freq && r.end ? (r as RecurrenceRule) : null;
    } catch {
        return null;
    }
};
