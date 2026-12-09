import { describe, expect, it } from 'vitest';
import { composePartialDate, daysInPartialMonth, splitPartialDate } from './partial-date';

const UNKNOWN = 1904;

describe('composePartialDate', () => {
  it('stores an unknown year as the placeholder', () => {
    expect(composePartialDate({ day: 12, month: 3, year: null }, UNKNOWN)).toBe('1904-03-12');
  });

  it('needs day and month; the year is optional', () => {
    expect(composePartialDate({ day: 12, month: null, year: 1990 }, UNKNOWN)).toBe('');
    expect(composePartialDate({ day: null, month: 3, year: 1990 }, UNKNOWN)).toBe('');
    expect(composePartialDate({ day: 12, month: 3, year: 1990 }, UNKNOWN)).toBe('1990-03-12');
  });

  it('keeps 29 February when the year is unknown', () => {
    expect(composePartialDate({ day: 29, month: 2, year: null }, UNKNOWN)).toBe('1904-02-29');
  });
});

describe('splitPartialDate', () => {
  it('reads the placeholder year as unknown', () => {
    expect(splitPartialDate('1904-03-12', UNKNOWN)).toEqual({ day: 12, month: 3, year: null });
    expect(splitPartialDate('1990-03-12', UNKNOWN)).toEqual({ day: 12, month: 3, year: 1990 });
  });

  it('reads the day as written when a time or zone follows', () => {
    expect(splitPartialDate('1990-03-12T00:00:00.000Z', UNKNOWN)).toEqual({ day: 12, month: 3, year: 1990 });
    expect(splitPartialDate('1990-03-12T23:30:00-08:00', UNKNOWN)).toEqual({ day: 12, month: 3, year: 1990 });
  });

  it('reads empty, malformed and impossible values as no date', () => {
    const none = { day: null, month: null, year: null };
    expect(splitPartialDate('', UNKNOWN)).toEqual(none);
    expect(splitPartialDate(null, UNKNOWN)).toEqual(none);
    expect(splitPartialDate('12/03/1990', UNKNOWN)).toEqual(none);
    expect(splitPartialDate('1990-13-01', UNKNOWN)).toEqual(none);
    expect(splitPartialDate('2023-02-29', UNKNOWN)).toEqual(none);
  });
});

describe('daysInPartialMonth', () => {
  it('allows 29 February when the year is unknown or a leap year', () => {
    expect(daysInPartialMonth(2, null)).toBe(29);
    expect(daysInPartialMonth(2, 2024)).toBe(29);
    expect(daysInPartialMonth(2, 2023)).toBe(28);
    expect(daysInPartialMonth(2, 1900)).toBe(28);
    expect(daysInPartialMonth(2, 2000)).toBe(29);
  });

  it('knows the other months', () => {
    expect(daysInPartialMonth(1)).toBe(31);
    expect(daysInPartialMonth(4)).toBe(30);
    expect(daysInPartialMonth(12, 2026)).toBe(31);
  });
});
