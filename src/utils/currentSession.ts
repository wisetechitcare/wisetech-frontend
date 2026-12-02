/**
 * Which punch the employee is in the middle of.
 *
 * The twin of the server rule in `attendanceMerge.ts` (`MAX_OPEN_SHIFT_MS`,
 * `isSameOpenShift`). Today's row wins. When today has none, a still-open
 * arrival from earlier is the same shift for 16 hours — a 22:00 check-in is
 * still on the card at 02:00. A finished earlier day is not brought back.
 *
 * "Today" is the browser's calendar day, matching the card this used to filter
 * with `dayjs().isSame(today, "day")`. The server remains the authority when
 * the employee actually checks out.
 */

export const MAX_OPEN_SHIFT_MS = 16 * 60 * 60 * 1000;

export interface SessionPunch {
    checkIn?: string | null;
    checkOut?: string | null;
}

function localDayKey(instant: Date): string {
    const month = String(instant.getMonth() + 1).padStart(2, '0');
    const day = String(instant.getDate()).padStart(2, '0');
    return `${instant.getFullYear()}-${month}-${day}`;
}

/** A missing checkout, a blank, and the old "-NA-" placeholder are all "still open". */
export function punchIsOpen(checkOut: string | null | undefined): boolean {
    return !checkOut || checkOut === '-NA-';
}

export function selectCurrentSession<T extends SessionPunch>(
    rows: readonly T[],
    now: Date = new Date(),
    maxOpenMs: number = MAX_OPEN_SHIFT_MS,
): T | null {
    if (!Number.isFinite(now.getTime())) return null;
    const today = localDayKey(now);

    const todayRow = rows.find((row) => {
        if (!row.checkIn) return false;
        const inn = new Date(row.checkIn);
        return !Number.isNaN(inn.getTime()) && localDayKey(inn) === today;
    });
    if (todayRow) return todayRow;

    const nowMs = now.getTime();
    let open: T | null = null;
    let earliest = Infinity;
    for (const row of rows) {
        if (!row.checkIn || !punchIsOpen(row.checkOut)) continue;
        const inn = new Date(row.checkIn).getTime();
        if (!Number.isFinite(inn)) continue;
        const gap = nowMs - inn;
        if (gap <= 0 || gap > maxOpenMs) continue;
        if (inn < earliest) {
            open = row;
            earliest = inn;
        }
    }
    return open;
}
