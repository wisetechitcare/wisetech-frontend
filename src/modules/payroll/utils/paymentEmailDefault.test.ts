import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';

import { isPaymentEmailOnByDefault } from './paymentEmailDefault';

const on = (salaryMonth: string, today: string) => isPaymentEmailOnByDefault(dayjs(salaryMonth), dayjs(today));

describe('payment email default', () => {
    it('is on for this month and the month before, across a year end', () => {
        expect(on('2027-01-01', '2027-01-02')).toBe(true);
        expect(on('2026-12-01', '2027-01-01')).toBe(true);
        expect(on('2026-12-01', '2027-01-31')).toBe(true);
    });

    it('is off for older and future months', () => {
        expect(on('2026-11-01', '2027-01-01')).toBe(false);
        expect(on('2026-01-01', '2027-01-01')).toBe(false);
        expect(on('2027-02-01', '2027-01-31')).toBe(false);
    });
});
