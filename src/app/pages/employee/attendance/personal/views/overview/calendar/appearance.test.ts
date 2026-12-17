import { describe, expect, it } from 'vitest';

import {
  CALENDAR_TONES, GridTone, LEGEND_TONES, resolveCalendarAppearance, resolveToneColor, resolveToneLabel, TONE_BY_KEY,
} from './appearance';
import { DayModifier, DayStatus } from '@/types/attendance/attendance-calendar';

/** The stored colours are wider than the slice's type. */
type Cfg = Parameters<typeof resolveToneColor>[1];
const cfg = (v: unknown): Cfg => v as Cfg;

const calendar = {
  todayColor: '#4733DB',
  presentColor: '#2ecc71',
  absentColor: '#ff000d',
  onLeaveColor: '#ffbb00',
  weekendColor: '#dad9be',
  workingWeekendColor: '#3503fc',
  markedPresentViaRequestRaisedColor: '#ff00c8',
};

const saved = cfg({
  attendanceCalendar: calendar,
  attendanceOverview: { holidayColor: '#9B59B6' },
});

describe('colours already chosen survive the move', () => {
  it.each([
    [DayStatus.PRESENT, '#2ecc71'],
    [DayStatus.ABSENT, '#ff000d'],
    [DayStatus.LEAVE, '#ffbb00'],
    [DayStatus.HALF_DAY, '#ffbb00'],
    [DayStatus.WEEKLY_OFF, '#dad9be'],
    [DayStatus.HOLIDAY, '#9B59B6'],
    [DayModifier.REGULARIZED, '#ff00c8'],
    [DayModifier.WORKED_ON_OFF_DAY, '#3503fc'],
    [GridTone.TODAY, '#4733DB'],
  ] as const)('%s inherits its old flat field', (key, expected) => {
    expect(resolveToneColor(key, saved)).toBe(expected);
  });

  it('falls back to the built-in tone where nothing was ever saved', () => {
    expect(resolveToneColor(DayModifier.REMOTE, saved)).toBe(TONE_BY_KEY.remote.trio.c);
  });

  // The bar chart's red would repaint the amber late dots.
  it('does NOT adopt fields the calendar never read', () => {
    const withChartColours = cfg({
      attendanceCalendar: calendar,
      attendanceOverview: { holidayColor: '#9B59B6' },
      workingPattern: { lateCheckinColor: '#E74C3C', earlyCheckoutColor: '#F39C12' },
      workingLocation: { remoteColor: '#9B59B6', onSiteColor: '#E67E22' },
    });
    expect(resolveToneColor(DayModifier.LATE_IN, withChartColours)).toBe(TONE_BY_KEY.late_in.trio.c);
    expect(resolveToneColor(DayModifier.REMOTE, withChartColours)).toBe(TONE_BY_KEY.remote.trio.c);
  });
});

describe('per-key overrides win, and bad values cannot paint', () => {
  const withTones = cfg({
    attendanceCalendar: { ...calendar, tones: { present: { color: '#123456', label: 'At work' } } },
  });

  it('takes the per-key colour over the legacy field', () => {
    expect(resolveToneColor(DayStatus.PRESENT, withTones)).toBe('#123456');
  });

  it('takes the per-key label over the shipped default', () => {
    expect(resolveToneLabel(DayStatus.PRESENT, withTones)).toBe('At work');
  });

  it('ignores a malformed colour and keeps resolving', () => {
    const bad = cfg({ attendanceCalendar: { presentColor: '#2ecc71', tones: { present: { color: 'green' } } } });
    expect(resolveToneColor(DayStatus.PRESENT, bad)).toBe('#2ecc71');
  });

  it('treats a blank label as unset rather than rendering an empty chip', () => {
    const blank = cfg({ attendanceCalendar: { tones: { present: { label: '   ' } } } });
    expect(resolveToneLabel(DayStatus.PRESENT, blank)).toBe('Present');
  });

  it('resolves against an empty config without throwing', () => {
    expect(resolveToneColor(DayStatus.PRESENT, undefined)).toBe(TONE_BY_KEY.present.trio.c);
    expect(resolveToneLabel(DayStatus.ABSENT, null)).toBe('Absent');
  });
});

describe('the settings screen and the legend list the same things', () => {
  it('drops exactly the entries marked legend:false, and nothing else', () => {
    const excluded = CALENDAR_TONES.filter((t) => !LEGEND_TONES.includes(t));
    expect(excluded.every((t) => t.legend === false)).toBe(true);
  });

  it('keeps the legend to the twelve day categories', () => {
    expect(LEGEND_TONES.map((t) => t.key)).toEqual([
      'present', 'absent', 'leave', 'half_day', 'holiday', 'weekly_off',
      'regularized', 'worked_on_off_day', 'late_in', 'early_in', 'request_pending',
      'missing_check_out',
    ]);
  });

  it('never drops a day STATUS from the legend — only marks and furniture', () => {
    CALENDAR_TONES.filter((t) => t.legend === false).forEach((t) => {
      expect(t.group).not.toBe('status');
    });
  });

  it('keeps omitted entries in the settings screen', () => {
    const omitted = CALENDAR_TONES.filter((t) => t.legend === false);
    expect(omitted.length).toBeGreaterThan(0);
    omitted.forEach((t) => expect(CALENDAR_TONES).toContain(t));
  });

  // A settings row for one of these would configure a colour that never appears.
  it('lists nothing the server never emits', () => {
    const neverEmitted = ['early_out', 'late_out', 'overtime'];
    const keys = CALENDAR_TONES.map((t) => String(t.key));
    neverEmitted.forEach((k) => expect(keys).not.toContain(k));
  });

  it('mirrors the duplicated concepts into the Attendance Overview group', () => {
    const mirrors = Object.fromEntries(
      CALENDAR_TONES.filter((t) => t.mirrorTo).map((t) => [t.key, t.mirrorTo]),
    );
    expect(mirrors.present).toContain('attendanceOverview.presentColor');
    expect(mirrors.absent).toContain('attendanceOverview.absentColor');
    expect(mirrors.leave).toContain('attendanceOverview.onLeaveColor');
    expect(mirrors.worked_on_off_day).toContain('attendanceOverview.extraDayColor');
  });

  it('gives the unresolved-day marks tones of their own', () => {
    const present = resolveToneColor(DayStatus.PRESENT, undefined);
    [
      DayModifier.REQUEST_PENDING, DayModifier.REQUEST_REJECTED, DayModifier.MISSING_CHECK_IN, DayModifier.MISSING_CHECK_OUT,
    ].forEach((k) => {
      expect(resolveToneColor(k, undefined)).not.toBe(present);
    });
  });
});

describe('the registry itself', () => {
  it('has no duplicate keys', () => {
    const keys = CALENDAR_TONES.map((t) => t.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('gives every entry a label, a hint and a valid default colour', () => {
    CALENDAR_TONES.forEach((t) => {
      expect(t.label.trim()).not.toBe('');
      expect(t.hint.trim()).not.toBe('');
      expect(t.trio.c).toMatch(/^#[0-9a-fA-F]{6}$/);
    });
  });

  it('resolves every key in one pass, so the settings screen can list them all', () => {
    const { colors, labels } = resolveCalendarAppearance(saved);
    CALENDAR_TONES.forEach((t) => {
      expect(colors[t.key]).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(labels[t.key]).toBeTruthy();
    });
  });
});
