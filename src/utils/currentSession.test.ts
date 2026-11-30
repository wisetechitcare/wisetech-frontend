import { describe, expect, it } from 'vitest';
import { MAX_OPEN_SHIFT_MS, selectCurrentSession } from './currentSession';

/** A local wall-clock instant, so the test does not depend on the machine's zone. */
function atLocal(year: number, month: number, day: number, hour: number, minute = 0): string {
    return new Date(year, month - 1, day, hour, minute, 0, 0).toISOString();
}

const row = (checkIn: string, checkOut: string | null = null) => ({ checkIn, checkOut, id: checkIn });

describe('selectCurrentSession', () => {
    const now = new Date(2026, 11, 1, 2, 0, 0, 0);

    it('keeps today\'s row even when yesterday is still open', () => {
        const today = row(atLocal(2026, 12, 1, 1, 30));
        const yesterday = row(atLocal(2026, 11, 30, 22, 0));
        expect(selectCurrentSession([yesterday, today], now)?.checkIn).toBe(today.checkIn);
    });

    it('shows a 22:00 arrival that is still open at 02:00', () => {
        const night = row(atLocal(2026, 11, 30, 22, 0));
        expect(selectCurrentSession([night], now)?.checkIn).toBe(night.checkIn);
    });

    it('does not bring back a shift that already checked out', () => {
        const night = row(atLocal(2026, 11, 30, 22, 0), atLocal(2026, 11, 30, 23, 30));
        expect(selectCurrentSession([night], now)).toBeNull();
    });

    it('treats a blank or -NA- checkout as still open', () => {
        const night = atLocal(2026, 11, 30, 22, 0);
        expect(selectCurrentSession([row(night, '')], now)?.checkIn).toBe(night);
        expect(selectCurrentSession([row(night, '-NA-')], now)?.checkIn).toBe(night);
    });

    it('refuses an open arrival older than 16 hours', () => {
        const tooOld = new Date(now.getTime() - MAX_OPEN_SHIFT_MS - 1).toISOString();
        expect(selectCurrentSession([row(tooOld)], now)).toBeNull();
        const onTheCap = new Date(now.getTime() - MAX_OPEN_SHIFT_MS).toISOString();
        expect(selectCurrentSession([row(onTheCap)], now)?.checkIn).toBe(onTheCap);
    });

    it('returns null when nothing was punched', () => {
        expect(selectCurrentSession([], now)).toBeNull();
        expect(selectCurrentSession([row('')], now)).toBeNull();
    });
});
