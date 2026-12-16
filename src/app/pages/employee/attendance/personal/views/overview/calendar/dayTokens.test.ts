import { describe, expect, it } from 'vitest';

import { resolveDayVisual, resolveLegendVisual } from './dayTokens';
import { DayModifier, DayStatus } from '@/types/attendance/attendance-calendar';

const PINK = '#db2777';

describe('regularized repaints the fill', () => {
  it('is not the plain present green', () => {
    const present = resolveDayVisual(DayStatus.PRESENT, []);
    const regularized = resolveDayVisual(DayStatus.PRESENT, [DayModifier.REGULARIZED]);

    expect(regularized.fill).toBe('solid');
    expect(regularized.trio.c).toBe(PINK);
    expect(regularized.trio.c).not.toBe(present.trio.c);
  });

  it('does not also spend a dot on itself', () => {
    expect(resolveDayVisual(DayStatus.PRESENT, [DayModifier.REGULARIZED]).dots).toHaveLength(0);
  });

  it('leaves the other modifiers their dot', () => {
    const v = resolveDayVisual(DayStatus.PRESENT, [DayModifier.REGULARIZED, DayModifier.LATE_IN], undefined, 20);
    expect(v.trio.c).toBe(PINK);
    expect(v.dots.map((d) => d.key)).toEqual(['late_in']);
  });

  it('takes the admin colour over the built-in pink', () => {
    const v = resolveDayVisual(DayStatus.PRESENT, [DayModifier.REGULARIZED], undefined, null, { regularized: '#ff00c8' });
    expect(v.trio.c).toBe('#ff00c8');
    // Derived, so a pale pick cannot make the number unreadable.
    expect(v.trio.bg).not.toBe('#ff00c8');
  });

  it('ignores a malformed admin colour rather than painting garbage', () => {
    expect(resolveDayVisual(DayStatus.PRESENT, [DayModifier.REGULARIZED], undefined, null, { regularized: 'hotpink' }).trio.c).toBe(PINK);
  });

  it('yields to a ring — an unresolved day is unresolved first', () => {
    const v = resolveDayVisual(DayStatus.PRESENT, [DayModifier.REGULARIZED, DayModifier.REQUEST_PENDING]);
    expect(v.ring).toBe('dashed');
    expect(v.fill).toBe('none');
    expect(v.trio.c).not.toBe(PINK);
  });

  it('never repaints a structural tint', () => {
    const v = resolveDayVisual(DayStatus.WEEKLY_OFF, [DayModifier.REGULARIZED]);
    expect(v.fill).toBe('tint');
    expect(v.trio.c).not.toBe(PINK);
  });

  it('keeps the split for a regularised half day, recolouring only its own half', () => {
    const v = resolveDayVisual(DayStatus.HALF_DAY, [DayModifier.REGULARIZED]);
    expect(v.fill).toBe('split');
    expect(v.trio.c).toBe(PINK);
    expect(v.splitWith?.c).toBeTruthy();
  });
});

describe('the legend swatch cannot drift from the tile', () => {
  it('resolves regularised to the same paint the tile uses', () => {
    const chip = resolveLegendVisual(DayModifier.REGULARIZED);
    const tile = resolveDayVisual(DayStatus.PRESENT, [DayModifier.REGULARIZED]);
    expect(chip.trio.c).toBe(tile.trio.c);
    expect(chip.fill).toBe(tile.fill);
  });

  it('carries the admin colour into the chip too', () => {
    expect(resolveLegendVisual(DayModifier.REGULARIZED, undefined, { regularized: '#ff00c8' }).trio.c).toBe('#ff00c8');
  });

  it('still separates regularised from present', () => {
    expect(resolveLegendVisual(DayModifier.REGULARIZED).trio.c).not.toBe(resolveLegendVisual(DayStatus.PRESENT).trio.c);
  });
});
