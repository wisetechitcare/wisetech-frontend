import { describe, expect, it } from 'vitest';

import { isAttendanceLineShown, percentageBase, previewPercentageDeductions } from './attendanceBase';

const breakdown = {
    variable: { 'Late Checkins': { earned: 500 }, Att: { earned: 500, calculatedAmount: 0, extraAmount: 500 } },
    fixed: {
        'Professional Fees': { type: 'PERCENTAGE', value: 10, earned: 7170.4 },
        'Professional Tax': { type: 'number', value: 200, earned: 200 },
        'Provident Fund': { type: 'percentage', value: 12, earned: 1800, pfWage: 30000, pfWageBase: 15000, pfWageCeilingApplied: true },
    },
};
const autos: Record<string, number> = { 'Late Checkins': 500 };
const preview = (attendanceAdjustments: Record<string, number>) => previewPercentageDeductions({
    breakdown, grossPay: 72704, attendanceAdjustments, autoAmount: (key) => autos[key] ?? 0,
});

describe('Modify Deductions preview', () => {
    it('keeps the payroll figures while attendance is unchanged', () => {
        expect(preview({ Att: 500 })).toEqual({});
    });

    it('recalculates TDS as 10% of the salary after attendance', () => {
        expect(preview({ Att: 1500 })['Professional Fees']).toBe(7070.4);
        expect(preview({ Att: 500, new_field_1: 1000 })['Professional Fees']).toBe(7070.4);
        expect(preview({})['Professional Fees']).toBe(7220.4);
        expect(preview({ Att: 500, 'Late Checkins': -100 })['Professional Fees']).toBe(7180.4);
    });

    it('keeps PF on its own capped wage and leaves fixed amounts alone', () => {
        expect(preview({ Att: 1500 })['Provident Fund']).toBe(1800);
        expect(preview({ Att: 20500 })['Provident Fund']).toBe(1200);
        expect(preview({ Att: 1500 })).not.toHaveProperty('Professional Tax');
    });
});

describe('deduction panel', () => {
    it('shows a switched-off attendance component only while it is charged', () => {
        expect(isAttendanceLineShown({ earned: 196 }, false)).toBe(true);
        expect(isAttendanceLineShown({ earned: 0 }, false)).toBe(false);
        expect(isAttendanceLineShown({ earned: 196, isActive: false }, true)).toBe(false);
    });

    it('prints the PF wage as the PF base', () => {
        expect(percentageBase(breakdown.fixed['Provident Fund'], 71704)).toBe(15000);
        expect(percentageBase(breakdown.fixed['Professional Fees'], 71704)).toBe(71704);
    });
});
