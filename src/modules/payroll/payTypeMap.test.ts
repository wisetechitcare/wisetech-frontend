import { describe, test, expect } from 'vitest';

import {
  PAY_TYPES,
  PAY_TYPE_META,
  PAY_TYPE_OPTIONS,
  payTypeToFields,
  fieldsToPayType,
  payTypeLabel,
  payTypeRateLabel,
  payTypeFormatSuffix,
  isRateBasedType,
  type PayType,
} from './payTypeMap';

describe('payTypeToFields — decompose PayType into legacy two-field pair', () => {
  test('SALARIED_FIXED → ANNUAL + Fixed Monthly', () => {
    expect(payTypeToFields('SALARIED_FIXED')).toEqual({ payBasis: 'ANNUAL', paymentMode: 'Fixed Monthly' });
  });
  test('SALARIED_DAY_PRORATED → ANNUAL + Day Based', () => {
    expect(payTypeToFields('SALARIED_DAY_PRORATED')).toEqual({ payBasis: 'ANNUAL', paymentMode: 'Day Based' });
  });
  test('SALARIED_HOUR_PRORATED → ANNUAL + Hour Based', () => {
    expect(payTypeToFields('SALARIED_HOUR_PRORATED')).toEqual({ payBasis: 'ANNUAL', paymentMode: 'Hour Based' });
  });
  test('DAILY_RATE → DAILY + Day Based', () => {
    expect(payTypeToFields('DAILY_RATE')).toEqual({ payBasis: 'DAILY', paymentMode: 'Day Based' });
  });
  test('HOURLY_RATE → HOURLY + Hour Based', () => {
    expect(payTypeToFields('HOURLY_RATE')).toEqual({ payBasis: 'HOURLY', paymentMode: 'Hour Based' });
  });
});

describe('fieldsToPayType — reassemble legacy fields into PayType', () => {
  test('ANNUAL + Fixed Monthly → SALARIED_FIXED', () => {
    expect(fieldsToPayType('ANNUAL', 'Fixed Monthly')).toBe('SALARIED_FIXED');
  });
  test('ANNUAL + Day Based → SALARIED_DAY_PRORATED', () => {
    expect(fieldsToPayType('ANNUAL', 'Day Based')).toBe('SALARIED_DAY_PRORATED');
  });
  test('ANNUAL + Hour Based → SALARIED_HOUR_PRORATED', () => {
    expect(fieldsToPayType('ANNUAL', 'Hour Based')).toBe('SALARIED_HOUR_PRORATED');
  });
  test('DAILY + Day Based → DAILY_RATE', () => {
    expect(fieldsToPayType('DAILY', 'Day Based')).toBe('DAILY_RATE');
  });
  test('HOURLY + Hour Based → HOURLY_RATE', () => {
    expect(fieldsToPayType('HOURLY', 'Hour Based')).toBe('HOURLY_RATE');
  });

  // Edge cases: null, unknown, MONTHLY
  test('null + null → SALARIED_HOUR_PRORATED (safe default)', () => {
    expect(fieldsToPayType(null, null)).toBe('SALARIED_HOUR_PRORATED');
  });
  test('MONTHLY + Hour Based → SALARIED_HOUR_PRORATED', () => {
    expect(fieldsToPayType('MONTHLY', 'Hour Based')).toBe('SALARIED_HOUR_PRORATED');
  });
  test('MONTHLY + Fixed Monthly → SALARIED_FIXED', () => {
    expect(fieldsToPayType('MONTHLY', 'Fixed Monthly')).toBe('SALARIED_FIXED');
  });
  test('HOURLY basis wins regardless of mode', () => {
    expect(fieldsToPayType('HOURLY', 'Day Based')).toBe('HOURLY_RATE');
    expect(fieldsToPayType('HOURLY', 'Fixed Monthly')).toBe('HOURLY_RATE');
  });
  test('DAILY basis wins regardless of mode', () => {
    expect(fieldsToPayType('DAILY', 'Hour Based')).toBe('DAILY_RATE');
    expect(fieldsToPayType('DAILY', 'Fixed Monthly')).toBe('DAILY_RATE');
  });
  test('ANNUAL + null → SALARIED_HOUR_PRORATED (default mode)', () => {
    expect(fieldsToPayType('ANNUAL', null)).toBe('SALARIED_HOUR_PRORATED');
  });
});

describe('round-trip: fieldsToPayType(payTypeToFields(t)) === t', () => {
  test.each(PAY_TYPES)('%s round-trips', (type) => {
    const fields = payTypeToFields(type);
    expect(fieldsToPayType(fields.payBasis, fields.paymentMode)).toBe(type);
  });
});

describe('PAY_TYPE_META', () => {
  test('every PAY_TYPE has a META entry with non-empty strings', () => {
    for (const t of PAY_TYPES) {
      const meta = PAY_TYPE_META[t];
      expect(meta.rateLabel.length).toBeGreaterThan(0);
      expect(meta.typeLabel.length).toBeGreaterThan(0);
      expect(meta.formatSuffix.length).toBeGreaterThan(0);
    }
  });

  test('fixedPayableDaysAllowed is true only for SALARIED_FIXED', () => {
    expect(PAY_TYPE_META.SALARIED_FIXED.fixedPayableDaysAllowed).toBe(true);
    for (const t of PAY_TYPES) {
      if (t !== 'SALARIED_FIXED') {
        expect(PAY_TYPE_META[t].fixedPayableDaysAllowed).toBe(false);
      }
    }
  });

  test('isRateBased is true only for DAILY_RATE and HOURLY_RATE', () => {
    expect(PAY_TYPE_META.DAILY_RATE.isRateBased).toBe(true);
    expect(PAY_TYPE_META.HOURLY_RATE.isRateBased).toBe(true);
    expect(PAY_TYPE_META.SALARIED_FIXED.isRateBased).toBe(false);
    expect(PAY_TYPE_META.SALARIED_DAY_PRORATED.isRateBased).toBe(false);
    expect(PAY_TYPE_META.SALARIED_HOUR_PRORATED.isRateBased).toBe(false);
  });

  test('structureApplies is true for all salaried types, false for rate types', () => {
    expect(PAY_TYPE_META.SALARIED_FIXED.structureApplies).toBe(true);
    expect(PAY_TYPE_META.SALARIED_DAY_PRORATED.structureApplies).toBe(true);
    expect(PAY_TYPE_META.SALARIED_HOUR_PRORATED.structureApplies).toBe(true);
    expect(PAY_TYPE_META.DAILY_RATE.structureApplies).toBe(false);
    expect(PAY_TYPE_META.HOURLY_RATE.structureApplies).toBe(false);
  });
});

describe('PAY_TYPE_OPTIONS', () => {
  test('has 5 entries', () => {
    expect(PAY_TYPE_OPTIONS).toHaveLength(5);
  });

  test('each has label, description, and group', () => {
    for (const opt of PAY_TYPE_OPTIONS) {
      expect(opt.label.length).toBeGreaterThan(0);
      expect(opt.description.length).toBeGreaterThan(0);
      expect(['Salaried', 'Rate Based']).toContain(opt.group);
    }
  });

  test('groups: 3 Salaried + 2 Rate Based', () => {
    const salaried = PAY_TYPE_OPTIONS.filter(o => o.group === 'Salaried');
    const rateBased = PAY_TYPE_OPTIONS.filter(o => o.group === 'Rate Based');
    expect(salaried).toHaveLength(3);
    expect(rateBased).toHaveLength(2);
  });
});

describe('helper functions', () => {
  test('payTypeLabel returns typeLabel from META', () => {
    expect(payTypeLabel('SALARIED_FIXED')).toBe('Salaried — Fixed Monthly');
    expect(payTypeLabel('HOURLY_RATE')).toBe('Hourly Rate');
  });

  test('payTypeRateLabel returns rateLabel from META', () => {
    expect(payTypeRateLabel('SALARIED_FIXED')).toBe('Annual CTC');
    expect(payTypeRateLabel('DAILY_RATE')).toBe('Daily Rate');
  });

  test('payTypeFormatSuffix returns formatSuffix from META', () => {
    expect(payTypeFormatSuffix('SALARIED_HOUR_PRORATED')).toBe('/ year');
    expect(payTypeFormatSuffix('HOURLY_RATE')).toBe('/ hour');
  });

  test('isRateBasedType returns isRateBased from META', () => {
    expect(isRateBasedType('DAILY_RATE')).toBe(true);
    expect(isRateBasedType('HOURLY_RATE')).toBe(true);
    expect(isRateBasedType('SALARIED_FIXED')).toBe(false);
  });
});
