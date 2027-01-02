import dayjs, { type Dayjs } from 'dayjs';

import { expandOccurrences, parseRule } from '@/app/pages/employee/meetingRecurrence';

export enum AnnouncementStatus {
    LIVE = 'live',
    NOT_STARTED = 'not-started',
    /** A repeating announcement between two of its runs. */
    UPCOMING = 'upcoming',
    ENDED = 'ended',
}

export const ANNOUNCEMENT_STATUS_LABEL: Record<AnnouncementStatus, string> = {
    [AnnouncementStatus.LIVE]: 'Live',
    [AnnouncementStatus.NOT_STARTED]: 'Not Started',
    [AnnouncementStatus.UPCOMING]: 'Upcoming',
    [AnnouncementStatus.ENDED]: 'Ended',
};

interface AnnouncementWindow {
    fromDate?: string | Date | null;
    toDate?: string | Date | null;
    /** The repeat rule as stored (JSON), the same shape as a meeting's. */
    recurrence?: string | null;
}

export interface AnnouncementRun {
    from: Dayjs;
    to: Dayjs;
}

const isWithin = (today: Dayjs, run: AnnouncementRun) => !today.isBefore(run.from, 'day') && !today.isAfter(run.to, 'day');

/**
 * Every period the announcement is shown: its own dates, then — when it repeats — the same span
 * again on each date the repeat rule lands on (expanded exactly as a repeating meeting is).
 */
export function announcementRuns({ fromDate, toDate, recurrence }: AnnouncementWindow): AnnouncementRun[] {
    if (!fromDate) return [];
    const from = dayjs(fromDate);
    const to = toDate ? dayjs(toDate) : from;
    const rule = parseRule(recurrence);
    if (!rule) return [{ from, to }];
    return expandOccurrences(rule, from.toISOString(), to.toISOString())
        .map((run) => ({ from: dayjs(run.startDate), to: dayjs(run.endDate) }));
}

/**
 * Where an announcement stands today, by calendar day: live from the first day of a run through its
 * last, both included. Days rather than instants, because the dates are stored at different times of
 * day (the start at 00:00 UTC, the end at the last moment of the day) and comparing instants made an
 * announcement appear part-way through its first morning.
 */
export function announcementStatus(announcement: AnnouncementWindow, today: Dayjs = dayjs()): AnnouncementStatus {
    const runs = announcementRuns(announcement);
    if (!runs.length) return announcement.toDate && today.isAfter(dayjs(announcement.toDate), 'day') ? AnnouncementStatus.ENDED : AnnouncementStatus.LIVE;
    if (runs.some((run) => isWithin(today, run))) return AnnouncementStatus.LIVE;
    if (today.isBefore(runs[0].from, 'day')) return AnnouncementStatus.NOT_STARTED;
    return runs.some((run) => today.isBefore(run.from, 'day')) ? AnnouncementStatus.UPCOMING : AnnouncementStatus.ENDED;
}

/** The run showing today, else the next one; null once the last run is over. */
export const currentOrNextRun = (announcement: AnnouncementWindow, today: Dayjs = dayjs()): AnnouncementRun | null =>
    announcementRuns(announcement).find((run) => !today.isAfter(run.to, 'day')) ?? null;

export const isAnnouncementLive = (announcement: AnnouncementWindow, today?: Dayjs): boolean =>
    announcementStatus(announcement, today) === AnnouncementStatus.LIVE;
