import { describe, expect, it } from 'vitest';
import { Time } from '@internationalized/date';

import { DayPeriod, dayPeriodOf, formatTwelveHour, parseIsoTime, to12Hour, to24Hour, toIsoTime } from './iso-time';

describe('parseIsoTime', () => {
  it('reads HH:mm, and the HH:mm:ss and one-digit-hour values stored before', () => {
    expect(parseIsoTime('14:30')?.toString()).toBe('14:30:00');
    expect(parseIsoTime('09:05:59')?.toString()).toBe('09:05:00');
    expect(parseIsoTime('9:30')?.toString()).toBe('09:30:00');
  });

  it('returns null for empty, malformed and impossible times', () => {
    expect(parseIsoTime('')).toBeNull();
    expect(parseIsoTime(null)).toBeNull();
    expect(parseIsoTime(undefined)).toBeNull();
    expect(parseIsoTime('2:30 PM')).toBeNull();
    expect(parseIsoTime('24:00')).toBeNull();
    expect(parseIsoTime('09:60')).toBeNull();
  });
});

describe('toIsoTime', () => {
  it('writes 24-hour HH:mm and drops seconds', () => {
    expect(toIsoTime(new Time(9, 5, 42))).toBe('09:05');
    expect(toIsoTime(new Time(23, 59))).toBe('23:59');
  });
});

describe('12-hour ↔ 24-hour', () => {
  it('puts 12 AM at 0 and 12 PM at 12, not twelve hours off', () => {
    expect(to24Hour(12, DayPeriod.AM)).toBe(0);
    expect(to24Hour(12, DayPeriod.PM)).toBe(12);
    expect(to24Hour(9, DayPeriod.AM)).toBe(9);
    expect(to24Hour(9, DayPeriod.PM)).toBe(21);
  });

  it('shows 0 and 12 as 12 on a 12-hour clock, and splits the day at noon', () => {
    expect(to12Hour(0)).toBe(12);
    expect(to12Hour(12)).toBe(12);
    expect(to12Hour(21)).toBe(9);
    expect(dayPeriodOf(11)).toBe(DayPeriod.AM);
    expect(dayPeriodOf(12)).toBe(DayPeriod.PM);
  });

  it('writes a space before AM / PM and leaves out :00 on a whole hour', () => {
    expect(formatTwelveHour(8, 0)).toBe('8 AM');
    expect(formatTwelveHour(0, 0)).toBe('12 AM');
    expect(formatTwelveHour(12, 30)).toBe('12:30 PM');
    expect(formatTwelveHour(22, 5)).toBe('10:05 PM');
  });
});
