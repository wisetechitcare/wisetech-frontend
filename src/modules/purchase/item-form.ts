import type { FieldErrors, Resolver } from 'react-hook-form';
import * as z from 'zod';

import { itemImageUrl, type ItemDetail, type PurchaseLists, type UploadedImage } from '@/services/purchase';

export enum ItemType {
  MATERIAL = 'material',
  SERVICE = 'service',
  LABOUR = 'labour',
}

export const ITEM_TYPE_OPTIONS = [
  { value: ItemType.MATERIAL, label: 'Material' },
  { value: ItemType.SERVICE, label: 'Service' },
  { value: ItemType.LABOUR, label: 'Labour' },
];

export enum TaxTreatment {
  TAXABLE = 'taxable',
  NIL = 'nil',
  EXEMPT = 'exempt',
  NON_GST = 'non_gst',
}

export const TAX_OPTIONS = [
  { value: TaxTreatment.TAXABLE, label: 'Taxable' },
  { value: TaxTreatment.NIL, label: 'Nil Rated' },
  { value: TaxTreatment.EXEMPT, label: 'Exempt' },
  { value: TaxTreatment.NON_GST, label: 'Non-GST' },
];

export const ITEM_LABELS: Record<ItemType, Record<'category' | 'name' | 'code' | 'taxCode' | 'description', string>> = {
  [ItemType.MATERIAL]: {
    category: 'Category', name: 'Item Name', code: 'Item Code', taxCode: 'HSN', description: 'Specification',
  },
  [ItemType.SERVICE]: {
    category: 'Category', name: 'Service Name', code: 'Service Code', taxCode: 'SAC', description: 'Scope of Work',
  },
  [ItemType.LABOUR]: {
    category: 'Trade', name: 'Work Title', code: 'Labour Code', taxCode: 'SAC', description: 'Work Description',
  },
};

export const UNIT_LABEL: Record<ItemType, string> = {
  [ItemType.MATERIAL]: 'Base Unit',
  [ItemType.SERVICE]: 'Unit',
  [ItemType.LABOUR]: 'Pay Basis',
};

export interface OtherUnit {
  unit: string;
  factor: string;
}

export interface SupplierDetail {
  supplierId: string;
  /** For labels on screen; not sent. */
  name: string;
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
  image: UploadedImage | null;
}

export interface SupplierDetailPayload {
  supplierId: string;
  partCode?: string;
  leadTimeDays?: number;
  minOrderQty?: string;
}

/** Money and quantities travel as decimal strings, so no value is rounded through floating point. */
export type ItemPayload =
  Partial<Omit<ItemFormValues, 'otherUnits' | 'supplierDetails' | 'image'>> &
  Pick<ItemFormValues, 'type' | 'category' | 'name' | 'unit' | 'taxTreatment'> & {
    otherUnits?: OtherUnit[];
    supplierDetails?: SupplierDetailPayload[];
    imageId?: string;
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
  image: null,
};

export const STEP_FIELDS: (keyof ItemFormValues)[][] = [
  ['type', 'image', 'category', 'subCategory', 'name', 'brand', 'size', 'finish', 'code', 'taxCode', 'description'],
  ['unit', 'otherUnits', 'purchaseUnit', 'taxTreatment', 'gstRate', 'rate', 'trackStock', 'minStock', 'tdsWorkType'],
  ['suppliers', 'preferredSupplier', 'supplierDetails', 'barcode'],
];

export const firstStepWithError = (errors: object) =>
  STEP_FIELDS.findIndex((fields) => fields.some((field) => field in errors));

/**
 * What another type changes besides itself. Categories belong to one type and units to some, so
 * one that is not offered any more goes; a conversion factor means nothing without its base unit.
 */
export function valuesForType(v: ItemFormValues, type: ItemType, lists?: PurchaseLists): Partial<ItemFormValues> {
  if (type === v.type) return {};
  const keepsUnit = !lists || lists.units.some((row) => row.name === v.unit && row.types.includes(type));
  const sameTaxCode = (type === ItemType.MATERIAL) === (v.type === ItemType.MATERIAL);
  return {
    type,
    category: '',
    subCategory: '',
    ...(!sameTaxCode && { taxCode: '' }),
    ...(!keepsUnit && { unit: '', otherUnits: v.otherUnits.map((row) => ({ ...row, factor: '' })) }),
  };
}

const TWO_DECIMALS = /^\d+(\.\d{1,2})?$/;
const SIX_DECIMALS = /^\d+(\.\d{1,6})?$/;
const WHOLE = /^\d+$/;
const HSN = /^(\d{4}|\d{6}|\d{8})$/;
const SAC = /^99\d{4}$/;
const CODE = /^[A-Za-z0-9\-/]+$/;
/** The server numbers blank codes MAT-00001, SER-00001, LAB-00001. */
const AUTOMATIC_CODE = /^(MAT|SER|LAB)-\d+$/i;
const PLAIN_NUMBER = /^(?:\d+(?:\.\d+)?|\.\d+)$/;
/** numeric(12,2) and numeric(18,6) in the database. */
const MAX_AMOUNT = 9_999_999_999.99;
const MAX_FACTOR = 1e12;
const NUMBER_LENGTH = 32;
export const MAX_OTHER_UNITS = 20;
export const MAX_SUPPLIERS = 50;
export const AMOUNT_MESSAGE = 'Enter zero or more, up to 2 decimals';
export const DAYS_MESSAGE = 'Enter whole days, zero or more';

const MAX_LENGTH = {
  name: 150, subCategory: 60, brand: 60, size: 60, finish: 60, code: 30, description: 2000, barcode: 64,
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
  if (!value || isAmount(value)) return undefined;
  if (value.length > NUMBER_LENGTH) return tooLong(NUMBER_LENGTH);
  return TWO_DECIMALS.test(value) ? 'Enter a smaller number' : AMOUNT_MESSAGE;
}

function factorError(value: string): string | undefined {
  if (value.length > NUMBER_LENGTH) return tooLong(NUMBER_LENGTH);
  if (!PLAIN_NUMBER.test(value) || !(Number(value) > 0)) return 'Enter a number greater than 0';
  if (!SIX_DECIMALS.test(value)) return 'Use up to 6 decimals';
  return Number(value) < MAX_FACTOR ? undefined : 'Enter a smaller number';
}

function codeError(value: string): string | undefined {
  if (!value) return undefined;
  if (value.length > MAX_LENGTH.code) return tooLong(MAX_LENGTH.code);
  if (!CODE.test(value)) return 'Use letters, digits, - or /';
  return AUTOMATIC_CODE.test(value) ? 'This pattern is reserved for automatic codes' : undefined;
}

/** A trimmed string that `problem` finds nothing wrong with. */
const judged = (problem: (value: string) => string | undefined) =>
  z.string().trim().superRefine((value, context) => {
    const message = problem(value);
    if (message) context.addIssue({ code: 'custom', message });
  });

const limited = (max: number) => z.string().trim().max(max, { error: tooLong(max) });

/** Chosen, and on the server's list when that has arrived. */
const chosen = (allowed: string[] | undefined, message: string) =>
  z.string().refine((value) => value !== '' && (!allowed || allowed.includes(value)), { error: message });

/** Only the fields this type shows: an error on a hidden field could never be fixed. */
function itemSchema(v: ItemFormValues, lists?: PurchaseLists) {
  const material = v.type === ItemType.MATERIAL;
  const labour = v.type === ItemType.LABOUR;
  const categories = lists?.categories.filter((row) => row.type === v.type && !row.parentId).map((row) => row.name);
  const units = lists?.units.filter((row) => row.types.includes(v.type)).map((row) => row.name);
  const hsn = material ? HSN : SAC;
  const taxCodeMessage = material ? 'HSN must be 4, 6 or 8 digits' : 'SAC must be 6 digits starting with 99';

  const otherUnits = z
    .array(z.object({ unit: chosen(units, 'Choose a unit'), factor: judged(factorError) }))
    .max(MAX_OTHER_UNITS, { error: `Add at most ${MAX_OTHER_UNITS} other units` })
    .superRefine(
      (rows, context) => {
        const used = new Set([v.unit]);
        rows.forEach((row, index) => {
          if (row.unit && used.has(row.unit)) {
            context.addIssue({ code: 'custom', path: [index, 'unit'], message: 'This unit is already used' });
          }
          used.add(row.unit);
        });
      },
      // Also beside a row's other errors.
      { when: ({ value }) => Array.isArray(value) },
    );
  const supplierDetail = z.object({
    partCode: limited(PART_CODE_LENGTH),
    leadTimeDays: judged((days) =>
      !days || (WHOLE.test(days) && Number(days) <= MAX_LEAD_TIME_DAYS) ? undefined : DAYS_MESSAGE),
    minOrderQty: judged(amountError),
  });

  return z.object({
    category: chosen(categories, labour ? 'Choose a trade' : 'Choose a category'),
    name: z.string().trim().min(1, { error: NAME_MESSAGE[v.type] })
      .max(MAX_LENGTH.name, { error: tooLong(MAX_LENGTH.name) }),
    code: judged(codeError),
    taxCode: judged((value) => (!value || hsn.test(value) ? undefined : taxCodeMessage)),
    description: limited(MAX_LENGTH.description),
    unit: chosen(units, labour ? 'Choose a pay basis' : 'Choose a unit'),
    rate: judged(amountError),
    suppliers: z.array(z.string()).max(MAX_SUPPLIERS, { error: `Add at most ${MAX_SUPPLIERS} suppliers` }),
    ...(v.taxTreatment === TaxTreatment.TAXABLE && { gstRate: chosen(lists?.gstRates, 'Choose a GST rate') }),
    ...(!material && {
      tdsWorkType: judged((value) =>
        !value || !lists || lists.tdsWorkTypes.includes(value) ? undefined : 'Choose a type of work'),
    }),
    ...(material && {
      subCategory: limited(MAX_LENGTH.subCategory),
      brand: limited(MAX_LENGTH.brand),
      size: limited(MAX_LENGTH.size),
      finish: limited(MAX_LENGTH.finish),
      barcode: limited(MAX_LENGTH.barcode),
      ...(v.trackStock && { minStock: judged(amountError) }),
      otherUnits,
      supplierDetails: z.array(supplierDetail),
    }),
  });
}

/** Keys are field paths, e.g. `otherUnits.0.factor`. The first message of a path is kept. */
export function validateItem(v: ItemFormValues, lists?: PurchaseLists): Record<string, string> {
  const errors: Record<string, string> = {};
  const result = itemSchema(v, lists).safeParse(v);
  result.error?.issues.forEach(({ path, message }) => {
    errors[path.join('.')] ??= message;
  });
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

/** The form's `context` is the server's lists. */
export const itemResolver: Resolver<ItemFormValues, PurchaseLists | undefined> = async (values, lists) => {
  const found = Object.entries(validateItem(values, lists));
  if (!found.length) return { values, errors: {} };
  const errors: Record<string, unknown> = {};
  found.forEach(([path, message]) => setPath(errors, path, { type: 'validate', message }));
  return { values: {}, errors: errors as FieldErrors<ItemFormValues> };
};

/** A saved item as the form shows it. Its code stays out: it cannot change, and an automatic one is refused. */
export function toFormValues(item: ItemDetail): ItemFormValues {
  return {
    type: item.type,
    category: item.category,
    subCategory: item.subCategory ?? '',
    name: item.name,
    brand: item.brand ?? '',
    size: item.size ?? '',
    finish: item.finish ?? '',
    code: '',
    taxCode: item.taxCode ?? '',
    description: item.description ?? '',
    unit: item.unit,
    otherUnits: item.otherUnits,
    purchaseUnit: item.purchaseUnit ?? '',
    taxTreatment: item.taxTreatment,
    gstRate: item.gstRate ?? '',
    rate: item.rate ?? '',
    trackStock: item.trackStock,
    minStock: item.minStock ?? '',
    tdsWorkType: item.tdsWorkType ?? '',
    suppliers: item.suppliers.map((row) => row.id),
    preferredSupplier: item.suppliers.find((row) => row.preferred)?.id ?? '',
    supplierDetails: item.suppliers.map((row) => ({
      supplierId: row.id,
      name: row.usable ? row.name : `${row.name} (inactive or blacklisted)`,
      partCode: row.partCode ?? '',
      leadTimeDays: row.leadTimeDays === null ? '' : String(row.leadTimeDays),
      minOrderQty: row.minOrderQty ?? '',
    })),
    barcode: item.barcode ?? '',
    image: item.imageId ? { id: item.imageId, url: itemImageUrl(item.imageId) } : null,
  };
}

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
    imageId: material ? v.image?.id : undefined,
    otherUnits: otherUnits.length ? otherUnits : undefined,
    purchaseUnit: material && [v.unit, ...otherUnits.map((row) => row.unit)].includes(v.purchaseUnit)
      ? text(v.purchaseUnit)
      : undefined,
    tdsWorkType: material ? undefined : text(v.tdsWorkType),
  }) as ItemPayload;
}
