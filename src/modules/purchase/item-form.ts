import type { FieldErrors, Resolver } from 'react-hook-form';

import { CATEGORIES, UNITS } from './sample-lists';

export enum ItemType {
  MATERIAL = 'material',
  SERVICE = 'service',
  LABOUR = 'labour',
}

export enum TaxTreatment {
  TAXABLE = 'taxable',
  NIL = 'nil',
  EXEMPT = 'exempt',
  NON_GST = 'non_gst',
}

export interface OtherUnit {
  unit: string;
  factor: string;
}

export interface SupplierDetail {
  supplierId: string;
  partCode: string;
  leadTimeDays: string;
  minOrderQty: string;
}

export interface ItemFormValues {
  type: ItemType;
  category: string;
  subCategory: string;
  name: string;
  brand: string;
  size: string;
  finish: string;
  code: string;
  taxCode: string;
  description: string;
  unit: string;
  otherUnits: OtherUnit[];
  purchaseUnit: string;
  taxTreatment: TaxTreatment;
  gstRate: string;
  rate: string;
  trackStock: boolean;
  minStock: string;
  tdsWorkType: string;
  suppliers: string[];
  preferredSupplier: string;
  supplierDetails: SupplierDetail[];
  barcode: string;
}

export interface SupplierDetailPayload {
  supplierId: string;
  partCode?: string;
  leadTimeDays?: number;
  minOrderQty?: string;
}

/** Money and quantities travel as decimal strings, so no value is rounded through floating point. */
export type ItemPayload =
  Partial<Omit<ItemFormValues, 'otherUnits' | 'supplierDetails'>> &
  Pick<ItemFormValues, 'type' | 'category' | 'name' | 'unit' | 'taxTreatment'> & {
    otherUnits?: OtherUnit[];
    supplierDetails?: SupplierDetailPayload[];
  };

export const EMPTY_ITEM: ItemFormValues = {
  type: ItemType.MATERIAL,
  category: '',
  subCategory: '',
  name: '',
  brand: '',
  size: '',
  finish: '',
  code: '',
  taxCode: '',
  description: '',
  unit: '',
  otherUnits: [],
  purchaseUnit: '',
  taxTreatment: TaxTreatment.TAXABLE,
  gstRate: '',
  rate: '',
  trackStock: true,
  minStock: '',
  tdsWorkType: '',
  suppliers: [],
  preferredSupplier: '',
  supplierDetails: [],
  barcode: '',
};

export const STEP_FIELDS: (keyof ItemFormValues)[][] = [
  ['type', 'category', 'subCategory', 'name', 'brand', 'size', 'finish', 'code', 'taxCode', 'description'],
  ['unit', 'otherUnits', 'purchaseUnit', 'taxTreatment', 'gstRate', 'rate', 'trackStock', 'minStock', 'tdsWorkType'],
  ['suppliers', 'preferredSupplier', 'supplierDetails', 'barcode'],
];

export const firstStepWithError = (errors: object) =>
  STEP_FIELDS.findIndex((fields) => fields.some((field) => field in errors));

const TWO_DECIMALS = /^\d+(\.\d{1,2})?$/;
const SIX_DECIMALS = /^\d+(\.\d{1,6})?$/;
const WHOLE = /^\d+$/;
const HSN = /^(\d{4}|\d{6}|\d{8})$/;
const SAC = /^99\d{4}$/;
const CODE = /^[A-Za-z0-9\-/]+$/;
/** The server numbers blank codes MAT-00001, SER-00001, LAB-00001. */
const AUTOMATIC_CODE = /^(MAT|SER|LAB)-\d+$/i;
/** numeric(14,2) and numeric(18,6) in the database. */
const MAX_AMOUNT = 9_999_999_999.99;
const MAX_FACTOR = 1e12;
export const AMOUNT_MESSAGE = 'Enter zero or more, up to 2 decimals';

const MAX_LENGTH = {
  name: 150, brand: 60, size: 60, finish: 60, code: 30, description: 2000, barcode: 64,
} as const;
const PART_CODE_LENGTH = 60;
const MAX_LEAD_TIME_DAYS = 3650;
const tooLong = (max: number) => `Use ${max} characters or fewer`;

const NAME_MESSAGE: Record<ItemType, string> = {
  [ItemType.MATERIAL]: 'Enter an item name',
  [ItemType.SERVICE]: 'Enter a service name',
  [ItemType.LABOUR]: 'Enter a work title',
};

export const isAmount = (value: string) => TWO_DECIMALS.test(value.trim()) && Number(value) <= MAX_AMOUNT;

function amountError(value: string): string | undefined {
  if (!value.trim() || isAmount(value)) return undefined;
  return TWO_DECIMALS.test(value.trim()) ? 'Enter a smaller number' : AMOUNT_MESSAGE;
}

function factorError(value: string): string | undefined {
  if (!(Number(value) > 0)) return 'Enter a number greater than 0';
  if (!SIX_DECIMALS.test(value.trim())) return 'Use up to 6 decimals';
  return Number(value) < MAX_FACTOR ? undefined : 'Enter a smaller number';
}

/** Keys are field paths, e.g. `otherUnits.0.factor`. */
export function validateItem(v: ItemFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  const material = v.type === ItemType.MATERIAL;
  const labour = v.type === ItemType.LABOUR;
  const set = (path: string, message: string | undefined) => {
    if (message) errors[path] = message;
  };

  if (!CATEGORIES[v.type].includes(v.category)) errors.category = labour ? 'Choose a trade' : 'Choose a category';
  if (!v.name.trim()) errors.name = NAME_MESSAGE[v.type];
  // Only the fields this type shows: an error on a hidden field could never be fixed.
  const limited: (keyof typeof MAX_LENGTH)[] = material
    ? ['name', 'brand', 'size', 'finish', 'code', 'description', 'barcode']
    : ['name', 'code', 'description'];
  limited.forEach((field) => {
    if (v[field].trim().length > MAX_LENGTH[field]) errors[field] = tooLong(MAX_LENGTH[field]);
  });
  const code = v.code.trim();
  if (code && !errors.code) {
    if (!CODE.test(code)) errors.code = 'Use letters, digits, - or /';
    else if (AUTOMATIC_CODE.test(code)) errors.code = 'This pattern is reserved for automatic codes';
  }
  const taxCode = v.taxCode.trim();
  if (taxCode && !(material ? HSN : SAC).test(taxCode)) {
    errors.taxCode = material ? 'HSN must be 4, 6 or 8 digits' : 'SAC must be 6 digits starting with 99';
  }
  if (!UNITS[v.type].includes(v.unit)) errors.unit = labour ? 'Choose a pay basis' : 'Choose a unit';
  if (v.taxTreatment === TaxTreatment.TAXABLE && !v.gstRate) errors.gstRate = 'Choose a GST rate';
  set('rate', amountError(v.rate));

  if (material) {
    if (v.trackStock) set('minStock', amountError(v.minStock));
    const used = new Set([v.unit]);
    v.otherUnits.forEach((row, index) => {
      if (!row.unit) errors[`otherUnits.${index}.unit`] = 'Choose a unit';
      else if (used.has(row.unit)) errors[`otherUnits.${index}.unit`] = 'This unit is already used';
      used.add(row.unit);
      set(`otherUnits.${index}.factor`, factorError(row.factor));
    });
    v.supplierDetails.forEach((row, index) => {
      if (!v.suppliers.includes(row.supplierId)) return;
      if (row.partCode.trim().length > PART_CODE_LENGTH) {
        errors[`supplierDetails.${index}.partCode`] = tooLong(PART_CODE_LENGTH);
      }
      const days = row.leadTimeDays.trim();
      if (days && !(WHOLE.test(days) && Number(days) <= MAX_LEAD_TIME_DAYS)) {
        errors[`supplierDetails.${index}.leadTimeDays`] = 'Enter whole days, zero or more';
      }
      set(`supplierDetails.${index}.minOrderQty`, amountError(row.minOrderQty));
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

const compact = <T extends object>(value: T) =>
  Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T;

export function toItemPayload(v: ItemFormValues): ItemPayload {
  const material = v.type === ItemType.MATERIAL;
  const text = (value: string) => value.trim() || undefined;
  const otherUnits = material
    ? v.otherUnits.map((row) => ({ unit: row.unit, factor: row.factor.trim() }))
    : [];
  const supplierDetails = (material ? v.supplierDetails : [])
    .filter((row) => v.suppliers.includes(row.supplierId))
    .map((row) => compact({
      supplierId: row.supplierId,
      partCode: text(row.partCode),
      leadTimeDays: row.leadTimeDays.trim() ? Number(row.leadTimeDays) : undefined,
      minOrderQty: text(row.minOrderQty),
    }))
    .filter((row) => Object.keys(row).length > 1);
  return compact({
    type: v.type,
    category: v.category,
    name: v.name.trim(),
    unit: v.unit,
    taxTreatment: v.taxTreatment,
    gstRate: v.taxTreatment === TaxTreatment.TAXABLE ? v.gstRate : undefined,
    code: text(v.code),
    taxCode: text(v.taxCode),
    description: text(v.description),
    rate: text(v.rate),
    suppliers: v.suppliers.length ? v.suppliers : undefined,
    preferredSupplier: v.suppliers.includes(v.preferredSupplier) ? v.preferredSupplier : undefined,
    supplierDetails: supplierDetails.length ? supplierDetails : undefined,
    subCategory: material ? text(v.subCategory) : undefined,
    brand: material ? text(v.brand) : undefined,
    size: material ? text(v.size) : undefined,
    finish: material ? text(v.finish) : undefined,
    trackStock: material ? v.trackStock : undefined,
    minStock: material && v.trackStock ? text(v.minStock) : undefined,
    barcode: material ? text(v.barcode) : undefined,
    otherUnits: otherUnits.length ? otherUnits : undefined,
    purchaseUnit: material && [v.unit, ...otherUnits.map((row) => row.unit)].includes(v.purchaseUnit)
      ? text(v.purchaseUnit)
      : undefined,
    tdsWorkType: material ? undefined : text(v.tdsWorkType),
  }) as ItemPayload;
}
