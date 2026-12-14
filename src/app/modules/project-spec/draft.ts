import { getAt } from './format';

import type { CardDef, Draft, DraftRow, DraftValue, FieldDef, FieldErrors } from './types';

let rowSequence = 0;
export const rowKey = () => `row-${++rowSequence}`;

const toInput = (value: unknown): string | string[] => {
  if (Array.isArray(value)) return value.map(String);
  return value === null || value === undefined ? '' : String(value);
};

const setAt = (target: Record<string, unknown>, path: string[], value: unknown) => {
  const [head, ...rest] = path;
  if (!rest.length) target[head] = value;
  else setAt((target[head] ??= {}) as Record<string, unknown>, rest, value);
};

/** The sheet's values as the form holds them: numbers as typed text, lists as keyed rows. */
export const toDraft = (card: CardDef, source: unknown): Draft => {
  const draft: Draft = {};
  for (const group of card.groups) {
    for (const field of group.fields) setAt(draft, [...group.path, field.key], toInput(getAt(source, [...group.path, field.key])));
  }
  for (const list of card.lists) {
    const rows = ((getAt(source, list.path) ?? []) as Record<string, unknown>[]).map((row) =>
      ({ _key: rowKey(), ...Object.fromEntries(list.fields.map((f) => [f.key, toInput(row[f.key])])) }) as DraftRow);
    setAt(draft, list.path, rows);
  }
  return draft;
};

const fromInput = (value: DraftValue | undefined, field: FieldDef): unknown => {
  if (Array.isArray(value)) return value;
  const text = typeof value === 'string' ? value.trim() : '';
  if (text === '') return null;
  if (field.type === 'bool') return text === 'true';
  return field.type === 'number' ? Number(text) : text;
};

const compact = (entries: Array<[string, unknown]>) => Object.fromEntries(entries.filter(([, v]) => v !== null));

/** The draft as `{ column: value }`, the shape the API saves. Unset nested keys are left out. */
export const toColumns = (card: CardDef, draft: Draft): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const group of card.groups) {
    for (const field of group.fields) {
      const path = [...group.path, field.key];
      const value = fromInput(getAt(draft, path) as DraftValue, field);
      if (group.path.length && value === null) continue;
      setAt(out, path, value);
    }
    if (group.path.length) out[group.path[0]] ??= {};
  }
  for (const list of card.lists) {
    const rows = ((getAt(draft, list.path) ?? []) as DraftRow[]).map((row) =>
      compact(list.fields.map((f) => [f.key, fromInput(row[f.key], f)])));
    if (list.path.length > 1 && !rows.length) out[list.path[0]] ??= {};
    else setAt(out, list.path, rows);
  }
  return out;
};

/** Only what was changed, so a save never overwrites a field the user did not touch. */
export const changedColumns = (card: CardDef, base: Draft, draft: Draft): Record<string, unknown> => {
  const before = toColumns(card, base);
  return Object.fromEntries(Object.entries(toColumns(card, draft))
    .filter(([column, value]) => JSON.stringify(value) !== JSON.stringify(before[column])));
};

/** After a reload: the newly saved values, with the user's own changes laid back over them. */
export const rebase = (card: CardDef, base: Draft, draft: Draft, latest: Draft): Draft => {
  const changed = Object.keys(changedColumns(card, base, draft));
  return { ...latest, ...Object.fromEntries(changed.map((column) => [column, draft[column]])) };
};

const LEVEL = /^[A-Z0-9]{1,4}$/;

const fieldProblem = (value: DraftValue | undefined, field: FieldDef): string | null => {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) return field.required ? 'Required' : null;
  if (field.level && !LEVEL.test(text)) return 'Use a level like B2, G, P1 or 12';
  if (field.type === 'text' && field.max && text.length > field.max) return `At most ${field.max} characters`;
  if (field.type === 'notes' && text.length > 500) return 'At most 500 characters';
  if (field.type !== 'number') return null;
  const n = Number(text);
  if (!Number.isFinite(n)) return 'Enter a number';
  if (field.integer && !Number.isInteger(n)) return 'Enter a whole number';
  if (field.positive && n <= 0) return 'Must be more than 0';
  if (field.min !== undefined && n < field.min) return `Must be at least ${field.min}`;
  if (!field.signed && n < 0) return 'Cannot be negative';
  if (field.max !== undefined && n > field.max) return `Must be at most ${field.max}`;
  return null;
};

export const validateDraft = (card: CardDef, draft: Draft, saved: Record<string, unknown>): FieldErrors => {
  const errors: FieldErrors = {};
  const check = (value: DraftValue | undefined, field: FieldDef, key: string) => {
    const problem = fieldProblem(value, field);
    if (problem) errors[key] = problem;
  };
  for (const group of card.groups) {
    for (const field of group.fields) {
      const path = [...group.path, field.key];
      check(getAt(draft, path) as DraftValue, field, path.join('.'));
    }
  }
  for (const list of card.lists) {
    ((getAt(draft, list.path) ?? []) as DraftRow[]).forEach((row, i) =>
      list.fields.forEach((field) => check(row[field.key], field, [...list.path, i, field.key].join('.'))));
  }
  const merged = { ...saved, ...toColumns(card, draft) };
  if (merged.carpetArea != null && merged.builtUpArea != null && Number(merged.carpetArea) > Number(merged.builtUpArea)) {
    errors.carpetArea = 'Carpet area cannot be more than built-up area';
  }
  if (merged.greenRatingTarget && !merged.greenRatingSystem) errors.greenRatingTarget = 'Choose a rating system first';
  return errors;
};
