import dayjs from 'dayjs';

/** Loose on purpose: a calendar may pass its own selection, with `startStr`/`endStr` beside the dates. */
export interface SelectedDateTimeInfo {
    start?: string | Date; end?: string | Date; allDay?: boolean;
    startStr?: string; endStr?: string;
}

/** The picked slot, or an hour from now when there is none or it has passed. */
export const openingRange = (info?: SelectedDateTimeInfo | null) => {
    const now = dayjs();
    const rawStart = info?.start ?? info?.startStr;
    const rawEnd = info?.end ?? info?.endStr;
    let start = rawStart ? dayjs(rawStart) : null;
    if (!start || start.isBefore(now)) start = now.add(1, 'hour');
    else if (info?.allDay) start = start.isSame(now, 'day') ? now.add(1, 'hour') : start.hour(9).minute(0);

    let end = rawEnd && !info?.allDay ? dayjs(rawEnd) : null;
    if (!end || end.isBefore(start)) end = start.add(1, 'hour');
    return { start: start.toISOString(), end: end.toISOString() };
};
