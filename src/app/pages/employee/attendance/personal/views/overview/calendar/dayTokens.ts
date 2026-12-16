import { TRIO, type Trio } from '@/app/modules/common/components/ui/tw/tokens';
import { DayModifier, DayStatus, type LegendKey } from '@/types/attendance/attendance-calendar';
import type { CalendarToneKey } from './appearance';

export enum FillMode {
  SOLID = 'solid',
  SPLIT = 'split',
  TINT = 'tint',
  NONE = 'none',
}

export enum RingMode {
  NONE = 'none',
  SOLID = 'solid',
  DASHED = 'dashed',
}

interface DayDot {
  key: DayModifier;
  trio: Trio;
  /** In px. */
  size: number;
}

/** Minutes past the policy threshold; the server has already applied the grace time. */
interface LateBand {
  label: string;
  /** Inclusive. */
  from: number;
  trio: Trio;
  size: number;
}

/** Widest first, so `.find` picks the worst match. */
const LATE_BANDS: readonly LateBand[] = [
  { label: 'Severely late', from: 46, trio: { c: '#B45309', bg: '#FFFBEB', bd: '#FCD34D' }, size: 6 },
  { label: 'Moderately late', from: 16, trio: { c: '#D97706', bg: '#FFFBEB', bd: '#FDE68A' }, size: 5 },
  { label: 'Slightly late', from: 0, trio: { c: '#F59E0B', bg: '#FFFBEB', bd: '#FDE68A' }, size: 4 },
] as const;

export function lateBandOf(lateMinutes?: number | null): LateBand {
  const m = Math.max(0, lateMinutes ?? 0);
  // The last band starts at 0, so one always matches.
  return LATE_BANDS.find((b) => m >= b.from) ?? LATE_BANDS[LATE_BANDS.length - 1];
}

export interface DayVisual {
  trio: Trio;
  fill: FillMode;
  /** The leave half of a half day. */
  splitWith?: Trio;
  ring: RingMode;
  dots: DayDot[];
}

const STATUS_TRIO: Record<DayStatus, Trio> = {
  present: TRIO.green,
  absent: TRIO.rose,
  leave: TRIO.amber,
  half_day: TRIO.amber,
  holiday: TRIO.purple,
  weekly_off: TRIO.slate,
  not_employed: TRIO.slate,
  future: TRIO.slate,
  pending: TRIO.slate,
};

const STATUS_FILL: Record<DayStatus, FillMode> = {
  present: FillMode.SOLID,
  absent: FillMode.SOLID,
  leave: FillMode.SOLID,
  half_day: FillMode.SPLIT,
  holiday: FillMode.SOLID,
  weekly_off: FillMode.TINT,
  not_employed: FillMode.NONE,
  future: FillMode.NONE,
  pending: FillMode.NONE,
};

const STATUS_LABEL: Record<DayStatus, string> = {
  present: 'Present',
  absent: 'Absent',
  leave: 'On leave',
  half_day: 'Half day',
  holiday: 'Holiday',
  weekly_off: 'Weekly off',
  not_employed: 'Not employed',
  future: 'Upcoming',
  pending: 'No check-in yet',
};

const MODIFIER_TRIO: Partial<Record<DayModifier, Trio>> = {
  late_in: TRIO.amber,
  early_in: TRIO.cyan,
  early_out: TRIO.amber,
  remote: TRIO.blue,
  on_site: TRIO.cyan,
  overtime: TRIO.purple,
  late_night_waiver: TRIO.cyan,
  in_progress: TRIO.green,
  // Colours of their own: with the status colour all three looked like "Present".
  request_pending: TRIO.amber,
  request_rejected: TRIO.rose,
  missing_check_in: TRIO.slate,
  missing_check_out: TRIO.slate,
  // Declared here because every `TRIO` entry is offered in the FAQ section picker.
  regularized: { c: '#db2777', bg: '#fdf2f8', bd: '#fbcfe8' },
  worked_on_off_day: TRIO.blue,
};

const MODIFIER_LABEL: Record<DayModifier, string> = {
  late_night_waiver: 'Late-night waiver',
  late_in: 'Late check-in',
  early_in: 'Early check-in',
  early_out: 'Early check-out',
  late_out: 'Late check-out',
  missing_check_in: 'Check-in missing',
  missing_check_out: 'Check-out missing',
  regularized: 'Regularised',
  request_pending: 'Approval pending',
  request_rejected: 'Approval rejected',
  worked_on_off_day: 'Worked on an off day',
  overtime: 'Overtime',
  remote: 'Remote',
  on_site: 'On-site',
  in_progress: 'Currently working',
};

/** Replace the fill with an outline, in order of precedence. */
const RING_MODIFIERS: DayModifier[] = [DayModifier.REQUEST_PENDING, DayModifier.REQUEST_REJECTED, DayModifier.MISSING_CHECK_IN, DayModifier.MISSING_CHECK_OUT];

/** Dots under the number, left to right. */
const DOT_MODIFIERS: DayModifier[] = [
  DayModifier.LATE_IN,
  DayModifier.EARLY_IN,
  DayModifier.LATE_NIGHT_WAIVER,
  DayModifier.EARLY_OUT,
  DayModifier.WORKED_ON_OFF_DAY,
  DayModifier.REMOTE,
  DayModifier.ON_SITE,
  DayModifier.OVERTIME,
  DayModifier.IN_PROGRESS,
];

/** Repaint the circle itself. */
const FILL_MODIFIERS: DayModifier[] = [DayModifier.REGULARIZED];

/** Accents only: the tint and the border are derived, so the number stays readable. */
type DayToneOverrides = Partial<Record<DayStatus, string>>;

type ModifierToneOverrides = Partial<Record<DayModifier, string>>;

export function resolveDayVisual(
  status: DayStatus,
  modifiers: readonly DayModifier[],
  overrides?: DayToneOverrides,
  /** From the server; grades the late dot. */
  lateMinutes?: number | null,
  modifierOverrides?: ModifierToneOverrides,
): DayVisual {
  const base = STATUS_TRIO[status];

  const ringMod = RING_MODIFIERS.find((m) => modifiers.includes(m));
  const ring: RingMode = !ringMod ? RingMode.NONE : ringMod === DayModifier.REQUEST_PENDING ? RingMode.DASHED : RingMode.SOLID;

  // A ring on a solid fill would read as a border, not as "incomplete".
  const fill: FillMode = ring !== RingMode.NONE ? FillMode.NONE : STATUS_FILL[status];

  // Only while there is a circle to repaint: a ring or a tint outranks it.
  const fillMod =
    fill === FillMode.SOLID || fill === FillMode.SPLIT
      ? FILL_MODIFIERS.find((m) => modifiers.includes(m))
      : undefined;

  // A ring outranks a fill modifier, and both outrank the status.
  const paintMod = ringMod ?? fillMod;
  const trio = paintMod
    ? tone(MODIFIER_TRIO[paintMod] ?? base, modifierOverrides?.[paintMod])
    : tone(base, overrides?.[status]);

  return {
    trio,
    fill,
    splitWith: status === DayStatus.HALF_DAY ? tone(TRIO.green, overrides?.present) : undefined,
    ring,
    dots: DOT_MODIFIERS.filter((m) => modifiers.includes(m))
      .map((m) => {
        const band = m === DayModifier.LATE_IN ? lateBandOf(lateMinutes) : null;
        const built = band?.trio ?? MODIFIER_TRIO[m];
        return {
          key: m,
          trio: built && tone(built, modifierOverrides?.[m]),
          size: band?.size ?? 4.5,
        };
      })
      .filter((d): d is DayDot => Boolean(d.trio)),
  };
}

export function resolveLegendVisual(
  key: LegendKey,
  overrides?: DayToneOverrides,
  modifierOverrides?: ModifierToneOverrides,
): DayVisual {
  if (key in STATUS_TRIO) return resolveDayVisual(key as DayStatus, [], overrides);
  return resolveDayVisual(DayStatus.PRESENT, [key as DayModifier], overrides, null, modifierOverrides);
}

/** The admin's name outranks the label the server sends. */
type DayLabelOverrides = Partial<Record<CalendarToneKey, string>>;

export function legendLabel(key: LegendKey, labels?: DayLabelOverrides): string {
  return (
    labels?.[key] ||
    (STATUS_LABEL as Record<string, string>)[key] ||
    (MODIFIER_LABEL as Record<string, string>)[key] ||
    key
  );
}

/** Derives the tint and the border from the accent, so a pale pick stays readable. */
function withAccent(base: Trio, accent: string): Trio {
  if (!/^#[0-9a-fA-F]{6}$/.test(accent)) return base;
  return { c: accent, bg: hexA(accent, 0.12), bd: hexA(accent, 0.28) };
}

function tone(base: Trio, accent?: string): Trio {
  return accent ? withAccent(base, accent) : base;
}

function hexA(hex: string, alpha: number): string {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${a}`;
}

/** The text colour that contrasts with the fill. */
export function readableOn(hex: string): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return '#ffffff';
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return L > 0.5 ? '#0f172a' : '#ffffff';
}
