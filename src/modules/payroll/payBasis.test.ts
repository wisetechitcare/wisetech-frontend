import { describe, test, expect, vi } from 'vitest';

vi.mock('@redux/store', () => ({ store: { getState: () => ({}) } }));

const { allowedPaymentModes, payRateHint, parsePayBasis, PAY_BASIS_UNIT_OPTIONS, PAY_BASIS_LABEL } = await import('./payBasis');

const RUPEE = String.fromCodePoint(0x20b9);

describe('payRateHint', () => {
  test('hourly = amount x hours x days', () => {
    expect(payRateHint('HOURLY', 150, 8, 26)).toBe(`≈ ${RUPEE}31,200 / month at 8 h × 26 days`);
  });
  test('daily = amount x days', () => {
    expect(payRateHint('DAILY', 1200, 8, 26)).toBe(`≈ ${RUPEE}31,200 / month at 26 days`);
  });
  test('annual = amount / 12, monthly = null', () => {
    expect(payRateHint('ANNUAL', 600000, 8, 26)).toBe(`≈ ${RUPEE}50,000 / month`);
    expect(payRateHint('MONTHLY', 30000, 8, 26)).toBeNull();
  });
  test('uses the given currency', () => {
    expect(payRateHint('ANNUAL', 120000, 8, 26, 'USD')).toBe('≈ $10,000 / month');
  });
  test('invalid input gives null', () => {
    expect(payRateHint('HOURLY', null, 8, 26)).toBeNull();
    expect(payRateHint('HOURLY', NaN, 8, 26)).toBeNull();
    expect(payRateHint('HOURLY', 0, 8, 26)).toBeNull();
    expect(payRateHint('HOURLY', 150, 0, 26)).toBeNull();
    expect(payRateHint('DAILY', 150, 8, -1)).toBeNull();
  });
  test('without working time: hourly/daily say nothing, annual still hints', () => {
    expect(payRateHint('HOURLY', 150, null, null)).toBeNull();
    expect(payRateHint('DAILY', 900, null, undefined)).toBeNull();
    expect(payRateHint('DAILY', 1200, null, 26)).toBe(`≈ ${RUPEE}31,200 / month at 26 days`);
    expect(payRateHint('ANNUAL', 600000, null, null)).toBe(`≈ ${RUPEE}50,000 / month`);
  });
});

describe('parsePayBasis', () => {
  test('normalises known bases, rejects the rest', () => {
    expect(parsePayBasis(' hourly ')).toBe('HOURLY');
    expect(parsePayBasis('ANNUAL')).toBe('ANNUAL');
    expect(parsePayBasis('WEEKLY')).toBeNull();
    expect(parsePayBasis(undefined)).toBeNull();
  });
});

describe('allowedPaymentModes (advisory mirror of the server)', () => {
  test('matrix', () => {
    expect(allowedPaymentModes('HOURLY')).toEqual(['Hour Based']);
    expect(allowedPaymentModes('DAILY')).toEqual(['Day Based', 'Hour Based']);
    expect(allowedPaymentModes('MONTHLY')).toEqual(['Hour Based', 'Day Based', 'Fixed Monthly']);
    expect(allowedPaymentModes('ANNUAL')).toEqual(['Hour Based', 'Day Based', 'Fixed Monthly']);
  });
});

test('unit options carry the amount labels', () => {
  expect(PAY_BASIS_UNIT_OPTIONS.map((o) => o.label)).toEqual(['Hourly', 'Daily', 'Monthly', 'Annual']);
  for (const o of PAY_BASIS_UNIT_OPTIONS) expect(o.amountLabel).toBe(PAY_BASIS_LABEL[o.value]);
});
