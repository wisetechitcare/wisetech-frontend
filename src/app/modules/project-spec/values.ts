import type { SpecHeading, SpecInput, SpecInputs, SpecItem, SpecValue } from './types';

export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const toInput = (value: SpecValue | undefined): SpecInput => {
  if (Array.isArray(value)) return value;
  return value === undefined ? '' : String(value);
};

export const toInputs = (headings: SpecHeading[], values: Record<string, SpecValue>): SpecInputs =>
  Object.fromEntries(headings.flatMap((h) => h.items).map((item) => [item.id, toInput(values[item.id])]));

/** What the API takes: typed values, with `null` for a cleared one. */
export const toSave = (items: SpecItem[], inputs: SpecInputs): Record<string, SpecValue | null> =>
  Object.fromEntries(items.filter((item) => inputs[item.id] !== undefined).map((item) => {
    const input = inputs[item.id];
    if (Array.isArray(input)) return [item.id, input.length ? input : null];
    const text = input.trim();
    if (!text) return [item.id, null];
    if (item.type === 'number') return [item.id, Number(text)];
    return [item.id, item.type === 'bool' ? text === 'true' : text];
  }));

export const errorsOf = (items: SpecItem[], inputs: SpecInputs): Record<string, string> =>
  Object.fromEntries(items
    .filter((item) => item.type === 'number' && String(inputs[item.id] ?? '').trim() && !Number.isFinite(Number(inputs[item.id])))
    .map((item) => [item.id, 'Enter a number']));

export const display = (item: SpecItem, value: SpecValue | undefined): string => {
  if (value === undefined) return '';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  const text = typeof value === 'number' ? value.toLocaleString('en-IN', { maximumFractionDigits: 3 }) : value;
  return item.unit ? `${text} ${item.unit}` : text;
};

export const errorText = (error: unknown, fallback = 'Something went wrong. Please try again.') => {
  const data = (error as { response?: { data?: { detail?: string; message?: string } } }).response?.data;
  return data?.detail || data?.message || fallback;
};
