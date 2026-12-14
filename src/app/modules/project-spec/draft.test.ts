import { describe, expect, it } from 'vitest';

import { CARDS } from './cards';
import { changedColumns, rebase, toColumns, toDraft, validateDraft } from './draft';
import { fillCount, floorShort, floorSummary, formatValue } from './format';

import type { DraftRow, ProjectSpec } from './types';

const card = (section: string) => CARDS.find((c) => c.section === section)!;
const spec = (values: Record<string, unknown> = {}): ProjectSpec => ({ leadId: 'p', areaUnit: 'SQFT', revisionCount: 1, ...values });
const row = (values: Record<string, string>): DraftRow => ({ _key: 'r', ...values });

describe('project spec drafts', () => {
  it('sends only the columns that changed, empty as null and 0 as 0', () => {
    const base = toDraft(card('plotArea'), spec({ plotArea: 100, openArea: 5 }));
    expect(changedColumns(card('plotArea'), base, { ...base, plotArea: '', openArea: '0' })).toEqual({ plotArea: null, openArea: 0 });
  });

  it('builds nested objects and leaves unset keys out', () => {
    const base = toDraft(card('envelopeOccupancy'), spec());
    const draft = { ...base, envelope: { ...(base.envelope as object), wall: { material: 'AAC', thickness_mm: '200', u_value: '' } } };
    expect(changedColumns(card('envelopeOccupancy'), base, draft as typeof base)).toEqual({ envelope: { wall: { material: 'AAC', thickness_mm: 200 } } });
  });

  it('keeps the user’s own changes over a reloaded sheet, and nothing else', () => {
    const c = card('plotArea');
    const base = toDraft(c, spec({ plotArea: 100 }));
    const latest = toDraft(c, spec({ plotArea: 100, soilType: 'CLAY' }));
    const next = rebase(c, base, { ...base, plotArea: '200' }, latest);
    expect(changedColumns(c, latest, next)).toEqual({ plotArea: 200 });
    expect(next.soilType).toBe('CLAY');
  });

  it('round-trips list rows and drops an emptied list', () => {
    const c = card('lifts');
    const draft = toDraft(c, spec({ lifts: [{ kind: 'FIRE', count: 2 }] }));
    expect(toColumns(c, draft)).toEqual({ lifts: [{ kind: 'FIRE', count: 2 }] });
    expect(toColumns(c, { lifts: [] })).toEqual({ lifts: [] });
  });

  it('flags missing, negative and cross-field problems by path', () => {
    expect(validateDraft(card('lifts'), { lifts: [row({ kind: '', count: '-1', capacity_kg: '', capacity_persons: '', speed_mps: '', stops: '', notes: '' })] }, {}))
      .toEqual({ 'lifts.0.kind': 'Required', 'lifts.0.count': 'Must be at least 1' });
    const c = card('plotArea');
    expect(validateDraft(c, { ...toDraft(c, spec()), carpetArea: '11' }, spec({ builtUpArea: 10 })).carpetArea).toBeUndefined();
    expect(validateDraft(c, { ...toDraft(c, spec({ builtUpArea: 10 })), carpetArea: '11' }, spec({ builtUpArea: 10 })).carpetArea).toMatch(/built-up/);
  });
});

describe('project spec formatting', () => {
  it('groups digits the Indian way and shows units', () => {
    const [plot] = card('plotArea').groups[0].fields;
    expect(formatValue(425000, plot, 'SQFT')).toBe('4,25,000 sq ft');
    expect(formatValue(null, plot, 'SQFT')).toBe('');
  });

  it('summarises floors, leaving terrace and tank levels out', () => {
    expect(floorSummary([{ kind: 'BASEMENT', count: '2' }, { kind: 'STILT', count: '1' }, { kind: 'TYPICAL', count: '35' }, { kind: 'LMR', count: '1' }]))
      .toBe('2 basements + 1 stilt + 35 typical = 38 floors');
    expect(floorShort(spec({ basementCount: 2, stiltCount: 1, totalFloorCount: 38 }))).toBe('2B + S + 35');
  });

  it('counts what is filled', () => {
    expect(fillCount(card('lifts'), spec({ lifts: [{ kind: 'FIRE', count: 1 }] }))).toEqual({ filled: 1, total: 1 });
  });
});
