import { TRIO, type Trio } from '@/app/modules/common/components/ui/tw/tokens';
import { STRUCTURAL_DEFAULTS } from '@/app/modules/common/components/ui/tw/calendarDayTones';
import type { ICustomColorCode } from '@/redux/slices/customColors';
import { DayModifier, DayStatus, type LegendKey } from '@/types/attendance/attendance-calendar';

/** Configurable, but not day states. */
export enum GridTone {
  TODAY = 'today',
  SUNDAY = 'sunday',
  TEAM_OFF = 'team_off',
}

/** Everything the calendar paints. */
export type CalendarToneKey = LegendKey | GridTone;

/** How the key is drawn, also in the settings preview. */
export enum ToneChannel {
  FILL = 'fill',
  SPLIT = 'split',
  TINT = 'tint',
  DOT = 'dot',
  RING = 'ring',
}

export enum ToneGroup {
  STATUS = 'status',
  MARK = 'mark',
  GRID = 'grid',
}

/** Dotted path into the stored colours. */
type LegacyPath =
  | `attendanceCalendar.${string}`
  | `attendanceOverview.${string}`
  | `workingPattern.${string}`
  | `workingLocation.${string}`;

export interface CalendarToneSpec {
  key: CalendarToneKey;
  label: string;
  hint: string;
  /** `withAccent` derives the tint and the border when `c` is overridden. */
  trio: Trio;
  channel: ToneChannel;
  group: ToneGroup;
  /** Old flat field to inherit from. Left out where that would repaint a correct calendar. */
  legacyColor?: LegacyPath;
  /** Old flat fields to write back to, because other screens still read them. */
  mirrorTo?: LegacyPath[];
  /** False keeps the entry configurable but out of the legend. */
  legend?: false;
}

/** In settings order. `not_employed`, `future` and `pending` are left out on purpose: they have no colour. */
export const CALENDAR_TONES: readonly CalendarToneSpec[] = [
  {
    key: DayStatus.PRESENT,
    label: 'Present',
    hint: 'A day that was worked.',
    trio: TRIO.green,
    channel: ToneChannel.FILL,
    group: ToneGroup.STATUS,
    legacyColor: 'attendanceCalendar.presentColor',
    mirrorTo: ['attendanceOverview.presentColor'],
  },
  {
    key: DayStatus.ABSENT,
    label: 'Absent',
    hint: 'A working day with no attendance and no leave.',
    trio: TRIO.rose,
    channel: ToneChannel.FILL,
    group: ToneGroup.STATUS,
    legacyColor: 'attendanceCalendar.absentColor',
    mirrorTo: ['attendanceOverview.absentColor'],
  },
  {
    key: DayStatus.LEAVE,
    label: 'On leave',
    hint: 'An approved full day of leave.',
    trio: TRIO.amber,
    channel: ToneChannel.FILL,
    group: ToneGroup.STATUS,
    legacyColor: 'attendanceCalendar.onLeaveColor',
    mirrorTo: ['attendanceOverview.onLeaveColor'],
  },
  {
    key: DayStatus.HALF_DAY,
    label: 'Half day',
    hint: 'Half worked, half leave — the tile is split between this colour and Present.',
    trio: TRIO.amber,
    channel: ToneChannel.SPLIT,
    group: ToneGroup.STATUS,
    legacyColor: 'attendanceCalendar.onLeaveColor',
  },
  {
    key: DayStatus.HOLIDAY,
    label: 'Holiday',
    hint: 'A company holiday. Shared with the leave calendar.',
    trio: { c: STRUCTURAL_DEFAULTS.holiday, bg: '#f5f3ff', bd: '#ede9fe' },
    channel: ToneChannel.FILL,
    group: ToneGroup.STATUS,
    legacyColor: 'attendanceOverview.holidayColor',
  },
  {
    key: DayStatus.WEEKLY_OFF,
    label: 'Weekly off',
    hint: 'A non-working day for this branch. Tinted, never filled.',
    trio: { c: STRUCTURAL_DEFAULTS.weekend, bg: '#f8fafc', bd: '#e2e8f0' },
    channel: ToneChannel.TINT,
    group: ToneGroup.STATUS,
    legacyColor: 'attendanceCalendar.weekendColor',
  },

  {
    key: DayModifier.REGULARIZED,
    label: 'Regularised',
    hint: 'Marked present through an approved request rather than a punch.',
    trio: { c: '#db2777', bg: '#fdf2f8', bd: '#fbcfe8' },
    channel: ToneChannel.FILL,
    group: ToneGroup.MARK,
    legacyColor: 'attendanceCalendar.markedPresentViaRequestRaisedColor',
  },
  {
    key: DayModifier.WORKED_ON_OFF_DAY,
    label: 'Worked on an off day',
    hint: 'Attendance on a weekly off or a holiday.',
    trio: TRIO.blue,
    channel: ToneChannel.DOT,
    group: ToneGroup.MARK,
    legacyColor: 'attendanceCalendar.workingWeekendColor',
    mirrorTo: ['attendanceOverview.extraDayColor'],
  },
  {
    key: DayModifier.LATE_IN,
    label: 'Late check-in',
    hint: 'Past the grace window. The dot also GROWS with severity, so this stays readable in greyscale.',
    trio: TRIO.amber,
    channel: ToneChannel.DOT,
    group: ToneGroup.MARK,
  },
  {
    key: DayModifier.EARLY_IN,
    label: 'Early check-in',
    hint: 'Arrived before the shift started — the mirror of Late check-in.',
    trio: TRIO.cyan,
    channel: ToneChannel.DOT,
    group: ToneGroup.MARK,
  },
  {
    key: DayModifier.LATE_NIGHT_WAIVER,
    label: 'Late-night waiver',
    hint: 'The late mark was waived because the previous night ran long.',
    trio: TRIO.cyan,
    channel: ToneChannel.DOT,
    group: ToneGroup.MARK,
    legend: false,
  },
  {
    key: DayModifier.REMOTE,
    label: 'Remote',
    hint: 'Worked from home.',
    trio: TRIO.blue,
    channel: ToneChannel.DOT,
    group: ToneGroup.MARK,
    legend: false,
  },
  {
    key: DayModifier.ON_SITE,
    label: 'On-site',
    hint: 'Worked at a client or project site.',
    trio: TRIO.cyan,
    channel: ToneChannel.DOT,
    group: ToneGroup.MARK,
    legend: false,
  },
  {
    key: DayModifier.IN_PROGRESS,
    label: 'Currently working',
    hint: 'Checked in today and not yet out. Never a missing punch.',
    trio: TRIO.green,
    channel: ToneChannel.DOT,
    group: ToneGroup.MARK,
    legend: false,
  },

  // Drawn as an outline: the day is incomplete.
  {
    key: DayModifier.REQUEST_PENDING,
    label: 'Approval pending',
    hint: 'A correction has been raised and is waiting on an approver.',
    trio: TRIO.amber,
    channel: ToneChannel.RING,
    group: ToneGroup.MARK,
  },
  {
    key: DayModifier.REQUEST_REJECTED,
    label: 'Approval rejected',
    hint: 'A correction was raised and turned down.',
    trio: TRIO.rose,
    channel: ToneChannel.RING,
    group: ToneGroup.MARK,
    legend: false,
  },
  {
    key: DayModifier.MISSING_CHECK_IN,
    label: 'Check-in missing',
    hint: 'Checked out with no matching check-in.',
    trio: TRIO.slate,
    channel: ToneChannel.RING,
    group: ToneGroup.MARK,
    legend: false,
  },
  {
    key: DayModifier.MISSING_CHECK_OUT,
    label: 'Check-out missing',
    hint: 'Checked in and never checked out.',
    trio: TRIO.slate,
    channel: ToneChannel.RING,
    group: ToneGroup.MARK,
  },

  // Configurable, but never in the legend.
  {
    key: GridTone.TODAY,
    label: 'Today',
    hint: "The halo around the current date. The grid's only animation.",
    trio: { c: '#1E3A8A', bg: '#eff6ff', bd: '#dbeafe' },
    channel: ToneChannel.RING,
    group: ToneGroup.GRID,
    legacyColor: 'attendanceCalendar.todayColor',
    legend: false,
  },
  {
    key: GridTone.SUNDAY,
    label: 'Sunday',
    hint: 'Sundays are tinted apart from Saturdays, matching the red column header.',
    trio: { c: STRUCTURAL_DEFAULTS.sunday, bg: '#fff1f2', bd: '#fecdd3' },
    channel: ToneChannel.TINT,
    group: ToneGroup.GRID,
    legend: false,
  },
  {
    key: GridTone.TEAM_OFF,
    label: 'Team off',
    hint: 'A branch weekday off (not Sat/Sun). Carries a dashed ring so it never reads as a weekend.',
    trio: { c: STRUCTURAL_DEFAULTS.teamOff, bg: '#f0fdfa', bd: '#ccfbf1' },
    channel: ToneChannel.TINT,
    group: ToneGroup.GRID,
    legacyColor: 'attendanceCalendar.teamOffColor',
    legend: false,
  },
] as const;

export const LEGEND_TONES: readonly CalendarToneSpec[] = CALENDAR_TONES.filter((t) => t.legend !== false);

export const TONE_BY_KEY: Readonly<Record<string, CalendarToneSpec>> = Object.fromEntries(
  CALENDAR_TONES.map((t) => [t.key, t]),
);

/** Unset means the default. */
export interface CalendarToneOverride {
  color?: string;
  label?: string;
}

/** Stored inside the existing `attendanceCalendar` JSON, so it needs no column of its own. */
export const TONES_FIELD = 'attendanceCalendar.tones';

export type CalendarToneOverrides = Partial<Record<CalendarToneKey, CalendarToneOverride>>;

type ColorConfig = Partial<ICustomColorCode> | null | undefined;

function readLegacy(cfg: ColorConfig, path: LegacyPath): string | undefined {
  const [group, field] = path.split('.') as [keyof ICustomColorCode, string];
  const bucket = cfg?.[group] as Record<string, string> | undefined;
  return bucket?.[field];
}

/** Six hex digits; anything else counts as unset. */
export const isHex6 = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);

/** Takes only the `attendanceCalendar` bucket, so the settings form can pass its live values. */
export function readToneOverrides(calendar?: { tones?: unknown } | null): CalendarToneOverrides {
  const raw = calendar?.tones;
  return raw && typeof raw === 'object' ? (raw as CalendarToneOverrides) : {};
}

/** The saved colour, else the old flat field, else the built-in tone. */
export function resolveToneColor(key: CalendarToneKey, cfg: ColorConfig): string {
  const spec = TONE_BY_KEY[key];
  const set = readToneOverrides(cfg?.attendanceCalendar)[key]?.color;
  if (isHex6(set)) return set;
  const legacy = spec?.legacyColor ? readLegacy(cfg, spec.legacyColor) : undefined;
  if (isHex6(legacy)) return legacy;
  return spec?.trio.c ?? TRIO.slate.c;
}

/** Never blank: an empty name falls back. */
export function resolveToneLabel(key: CalendarToneKey, cfg: ColorConfig): string {
  const set = readToneOverrides(cfg?.attendanceCalendar)[key]?.label?.trim();
  return set || TONE_BY_KEY[key]?.label || String(key);
}

export function resolveCalendarAppearance(cfg: ColorConfig) {
  const colors = {} as Record<CalendarToneKey, string>;
  const labels = {} as Record<CalendarToneKey, string>;
  CALENDAR_TONES.forEach((t) => {
    colors[t.key] = resolveToneColor(t.key, cfg);
    labels[t.key] = resolveToneLabel(t.key, cfg);
  });
  return { colors, labels };
}
