import type { FieldErrors, Resolver } from 'react-hook-form';

import { CATEGORIES, UNITS } from './sample-lists';

export enum ItemType {
  MATERIAL = 'material',
  SERVICE = 'service',
  LABOUR = 'labour',
}

export interface OtherUnit {
  unit: string;
  factor: string;
}

export interface ItemFormValues {
  type: ItemType;
  category: string;
  subCategory: string;
  name: string;
  code: string;
  taxCode: string;
  description: string;
  unit: string;
  otherUnits: OtherUnit[];
  gstRate: string;
  rate: string;
  minStock: string;
  tdsWorkType: string;
  suppliers: string[];
  preferredSupplier: string;
  photoUrl: string;
  barcode: string;
}

export type ItemPayload =
  Partial<Omit<ItemFormValues, 'otherUnits' | 'gstRate' | 'rate' | 'minStock'>> &
  Pick<ItemFormValues, 'type' | 'category' | 'name' | 'unit'> & {
    gstRate: number;
    rate?: number;
    minStock?: number;
    otherUnits?: { unit: string; factor: number }[];
  };

export const EMPTY_ITEM: ItemFormValues = {
  type: ItemType.MATERIAL,
  category: '',
  subCategory: '',
  name: '',
  code: '',
  taxCode: '',
  description: '',
  unit: '',
  otherUnits: [],
  gstRate: '',
  rate: '',
  minStock: '',
  tdsWorkType: '',
  suppliers: [],
  preferredSupplier: '',
  photoUrl: '',
  barcode: '',
};

export const STEP_FIELDS: (keyof ItemFormValues)[][] = [
  ['type', 'category', 'subCategory', 'name', 'code', 'taxCode', 'description'],
  ['unit', 'otherUnits', 'gstRate', 'rate', 'minStock', 'tdsWorkType'],
  ['suppliers', 'preferredSupplier', 'photoUrl', 'barcode'],
];

export const firstStepWithError = (errors: object) =>
  STEP_FIELDS.findIndex((fields) => fields.some((field) => field in errors));

const TWO_DECIMALS = /^\d+(\.\d{1,2})?$/;
const HSN = /^(\d{4}|\d{6}|\d{8})$/;
const SAC = /^99\d{4}$/;
export const AMOUNT_MESSAGE = 'Enter zero or more, up to 2 decimals';

const NAME_MESSAGE: Record<ItemType, string> = {
  [ItemType.MATERIAL]: 'Enter an item name',
  [ItemType.SERVICE]: 'Enter a service name',
  [ItemType.LABOUR]: 'Enter a work title',
};

export const isAmount = (value: string) => TWO_DECIMALS.test(value.trim());

/** Keys are field paths, e.g. `otherUnits.0.factor`. */
export function validateItem(v: ItemFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  const material = v.type === ItemType.MATERIAL;
  const labour = v.type === ItemType.LABOUR;
  const badAmount = (value: string) => value.trim() !== '' && !isAmount(value);

  if (!CATEGORIES[v.type].includes(v.category)) errors.category = labour ? 'Choose a trade' : 'Choose a category';
  if (!v.name.trim()) errors.name = NAME_MESSAGE[v.type];
  const taxCode = v.taxCode.trim();
  if (taxCode && !(material ? HSN : SAC).test(taxCode)) {
    errors.taxCode = material ? 'HSN must be 4, 6 or 8 digits' : 'SAC must be 6 digits starting with 99';
  }
  if (!UNITS[v.type].includes(v.unit)) errors.unit = labour ? 'Choose a pay basis' : 'Choose a unit';
  if (!v.gstRate) errors.gstRate = 'Choose a GST rate';
  if (badAmount(v.rate)) errors.rate = AMOUNT_MESSAGE;

  if (material) {
    if (badAmount(v.minStock)) errors.minStock = AMOUNT_MESSAGE;
    const used = new Set([v.unit]);
    v.otherUnits.forEach((row, index) => {
      if (!row.unit) errors[`otherUnits.${index}.unit`] = 'Choose a unit';
      else if (used.has(row.unit)) errors[`otherUnits.${index}.unit`] = 'This unit is already used';
      used.add(row.unit);
      if (!(Number(row.factor) > 0)) errors[`otherUnits.${index}.factor`] = 'Enter a number greater than 0';
    });
  }
  return errors;
}

function setPath(target: Record<string, unknown>, path: string, value: unknown) {
  const keys = path.split('.');
  const last = keys.pop() as string;
  let node = target;
  keys.forEach((key, index) => {
    node[key] ??= /^\d+$/.test(keys[index + 1] ?? last) ? [] : {};
    node = node[key] as Record<string, unknown>;
  });
  node[last] = value;
}

export const itemResolver: Resolver<ItemFormValues> = async (values) => {
  const found = Object.entries(validateItem(values));
  if (!found.length) return { values, errors: {} };
  const errors: Record<string, unknown> = {};
  found.forEach(([path, message]) => setPath(errors, path, { type: 'validate', message }));
  return { values: {}, errors: errors as FieldErrors<ItemFormValues> };
};

export function toItemPayload(v: ItemFormValues): ItemPayload {
  const material = v.type === ItemType.MATERIAL;
  const text = (value: string) => value.trim() || undefined;
  const amount = (value: string) => (value.trim() ? Number(value) : undefined);
  const payload = {
    type: v.type,
    category: v.category,
    name: v.name.trim(),
    unit: v.unit,
    gstRate: Number(v.gstRate),
    code: text(v.code),
    taxCode: text(v.taxCode),
    description: text(v.description),
    rate: amount(v.rate),
    suppliers: v.suppliers.length ? v.suppliers : undefined,
    preferredSupplier: v.suppliers.includes(v.preferredSupplier) ? v.preferredSupplier : undefined,
    subCategory: material ? text(v.subCategory) : undefined,
    minStock: material ? amount(v.minStock) : undefined,
    photoUrl: material ? text(v.photoUrl) : undefined,
    barcode: material ? text(v.barcode) : undefined,
    otherUnits: material && v.otherUnits.length
      ? v.otherUnits.map((row) => ({ unit: row.unit, factor: Number(row.factor) }))
      : undefined,
    tdsWorkType: material ? undefined : text(v.tdsWorkType),
  };
  return Object.fromEntries(Object.entries(payload).filter(([, value]) => value !== undefined)) as ItemPayload;
}
