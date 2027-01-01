import type { FieldErrors, Resolver } from 'react-hook-form';
import * as z from 'zod';

import { categoryChoices, withOwnCategories } from './item-categories';
import { TaxTreatmentId, hasGstRate, treatmentOf } from './tax-settings';
import { itemImageUrl, type ItemDetail, type ItemVariant, type PurchaseLists, type UploadedImage } from '@/services/purchase';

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

/** What each type calls the same fields. */
export const ITEM_LABELS: Record<
  ItemType,
  Record<'name' | 'code' | 'taxCode' | 'description' | 'rate' | 'suppliers' | 'preferred', string>
> = {
  [ItemType.MATERIAL]: {
    name: 'Item Name', code: 'Item Code', taxCode: 'HSN Code', description: 'Description',
    rate: 'Rate', suppliers: 'Suppliers', preferred: 'Preferred Supplier',
  },
  [ItemType.SERVICE]: {
    name: 'Service Name', code: 'Service Code', taxCode: 'SAC Code', description: 'Scope of Work',
    rate: 'Rate', suppliers: 'Vendors / Agencies', preferred: 'Preferred Vendor / Agency',
  },
  [ItemType.LABOUR]: {
    name: 'Work Title', code: 'Labour Code', taxCode: 'SAC Code', description: 'Work Description',
    rate: 'Rate per Worker', suppliers: 'Labour Contractors', preferred: 'Preferred Contractor',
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
  subService: string;
  /** The main item that a new variant belongs to. */
  parent: Pick<ItemVariant, 'id' | 'code' | 'name'> | null;
  /** Of a variant: numbered by itself, not with a letter after the main item's code. */
  ownNumber: boolean;
  name: string;
  brand: string;
  modelNumber: string;
  /** Its size or specification. */
  size: string;
  /**
   * Not asked for: finish, and a material's typed-in barcode, other units, purchase unit, stock and suppliers.
   * An older item's are sent back as they were, or an edit would empty them.
   */
  finish: string;
  taxCode: string;
  description: string;
  unit: string;
  otherUnits: OtherUnit[];
  purchaseUnit: string;
  /** The id of one of the company's treatments. */
  taxTreatment: string;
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
  Partial<Omit<ItemFormValues, 'otherUnits' | 'supplierDetails' | 'image' | 'parent'>> &
  Pick<ItemFormValues, 'type' | 'category' | 'name' | 'unit' | 'taxTreatment'> & {
    otherUnits?: OtherUnit[];
    supplierDetails?: SupplierDetailPayload[];
    imageId?: string;
    parentId?: string;
  };

export const EMPTY_ITEM: ItemFormValues = {
  type: ItemType.MATERIAL,
  category: '',
  subCategory: '',
  subService: '',
  parent: null,
  ownNumber: false,
  name: '',
  brand: '',
  modelNumber: '',
  size: '',
  finish: '',
  taxCode: '',
  description: '',
  unit: '',
  otherUnits: [],
  purchaseUnit: '',
  taxTreatment: TaxTreatmentId.TAXABLE,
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
  ['image', 'name', 'category', 'subCategory', 'subService', 'brand', 'modelNumber', 'size', 'unit', 'rate', 'description', 'barcode'],
  ['taxTreatment', 'gstRate', 'taxCode', 'tdsWorkType'],
  // Not for a material: its suppliers are added on its own page.
  ['suppliers', 'preferredSupplier'],
];

export const firstStepWithError = (errors: object) =>
  STEP_FIELDS.findIndex((fields) => fields.some((field) => field in errors));

const TWO_DECIMALS = /^\d+(\.\d{1,2})?$/;
const HSN = /^(\d{4}|\d{6}|\d{8})$/;
const SAC = /^99\d{4}$/;
/** numeric(12,2) in the database. */
const MAX_AMOUNT = 9_999_999_999.99;
const NUMBER_LENGTH = 32;
export const MAX_SUPPLIERS = 50;
export const AMOUNT_MESSAGE = 'Enter zero or more, up to 2 decimals';

const MAX_LENGTH = {
  name: 150, attribute: 60, description: 2000, barcode: 64,
} as const;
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

/** The lists for one item: a saved one may keep a tax treatment or rate that is no longer offered. */
export function listsFor(lists?: PurchaseLists, item?: ItemDetail): PurchaseLists | undefined {
  if (!lists || !item) return lists;
  const { taxTreatment, gstRate } = item;
  return {
    ...lists,
    categories: withOwnCategories(lists.categories, item),
    taxTreatments: lists.taxTreatments.some((entry) => entry.id === taxTreatment)
      ? lists.taxTreatments
      : [...lists.taxTreatments, treatmentOf(taxTreatment, gstRate !== null)],
    gstRates: gstRate === null || lists.gstRates.some((entry) => entry.rate === gstRate)
      ? lists.gstRates
      : [...lists.gstRates, { rate: gstRate, defaultRate: null }],
  };
}

/** Only the fields this type shows: an error on a hidden field could never be fixed. */
function itemSchema(v: ItemFormValues, lists?: PurchaseLists) {
  const material = v.type === ItemType.MATERIAL;
  const labour = v.type === ItemType.LABOUR;
  const choices = lists && categoryChoices(lists.categories, v);
  const units = lists?.units.filter((row) => row.types.includes(v.type)).map((row) => row.name);
  const hsn = material ? HSN : SAC;
  const taxCodeMessage = material ? 'HSN must be 4, 6 or 8 digits' : 'SAC must be 6 digits starting with 99';

  return z.object({
    category: chosen(choices?.categories, 'Choose a category'),
    name: z.string().trim().min(1, { error: NAME_MESSAGE[v.type] })
      .max(MAX_LENGTH.name, { error: tooLong(MAX_LENGTH.name) }),
    taxCode: judged((value) => (!value || hsn.test(value) ? undefined : taxCodeMessage)),
    description: limited(MAX_LENGTH.description),
    unit: chosen(units, labour ? 'Choose a pay basis' : 'Choose a unit'),
    rate: judged(amountError),
    taxTreatment: chosen(lists?.taxTreatments.map((entry) => entry.id), 'Choose a tax treatment'),
    ...(hasGstRate(v.taxTreatment, lists) && { gstRate: chosen(lists?.gstRates.map((entry) => entry.rate), 'Choose a GST rate') }),
    ...(!material && {
      suppliers: z.array(z.string()).max(MAX_SUPPLIERS, { error: `Add at most ${MAX_SUPPLIERS} suppliers` }),
      tdsWorkType: judged((value) =>
        !value || !lists || lists.tdsWorkTypes.includes(value) ? undefined : 'Choose a type of work'),
    }),
    subCategory: judged((value) => (!value || !choices || choices.subCategories.includes(value) ? undefined : 'Choose a sub-category')),
    subService: judged((value) => (!value || !choices || choices.subServices.includes(value) ? undefined : 'Choose a sub-service')),
    ...(material && {
      brand: limited(MAX_LENGTH.attribute),
      modelNumber: limited(MAX_LENGTH.attribute),
      size: limited(MAX_LENGTH.attribute),
      barcode: limited(MAX_LENGTH.barcode),
    }),
  });
}

/** Keys are field names. The first message of a path is kept. */
export function validateItem(v: ItemFormValues, lists?: PurchaseLists): Record<string, string> {
  const errors: Record<string, string> = {};
  const result = itemSchema(v, lists).safeParse(v);
  result.error?.issues.forEach(({ path, message }) => {
    errors[path.join('.')] ??= message;
  });
  return errors;
}

/** The form's `context` is the server's lists. */
export const itemResolver: Resolver<ItemFormValues, PurchaseLists | undefined> = async (values, lists) => {
  const found = Object.entries(validateItem(values, lists));
  if (!found.length) return { values, errors: {} };
  const errors = Object.fromEntries(found.map(([path, message]) => [path, { type: 'validate', message }]));
  return { values: {}, errors: errors as FieldErrors<ItemFormValues> };
};

/** A saved item as the form shows it. Its code and main item stay out: they cannot change. */
export function toFormValues(item: ItemDetail): ItemFormValues {
  return {
    type: item.type,
    category: item.category,
    subCategory: item.subCategory ?? '',
    subService: item.subService ?? '',
    parent: null,
    ownNumber: false,
    name: item.name,
    brand: item.brand ?? '',
    modelNumber: item.modelNumber ?? '',
    size: item.size ?? '',
    finish: item.finish ?? '',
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

/** The code that a new item is expected to get. A variant's follows its main item, so none is known. */
export const nextCodeOf = ({ category, parent }: Pick<ItemFormValues, 'category' | 'parent'>, lists?: PurchaseLists) =>
  parent ? undefined : lists?.departments?.find((row) => row.name === category)?.nextCode;

/** What a new variant of an item starts from: all but what tells the variants apart, and its price. */
export function variantOf(item: ItemDetail): Partial<ItemFormValues> {
  const { type, category, subCategory, subService, brand, taxCode, description, unit, taxTreatment, gstRate, tdsWorkType } = toFormValues(item);
  const { id, code, name } = item;
  return {
    type, category, subCategory, subService, name: '', brand, taxCode, description, unit, taxTreatment, gstRate, tdsWorkType,
    parent: { id, code, name },
  };
}

const compact = <T extends object>(value: T) =>
  Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T;

export function toItemPayload(v: ItemFormValues, lists?: PurchaseLists): ItemPayload {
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
    gstRate: hasGstRate(v.taxTreatment, lists) ? v.gstRate : undefined,
    parentId: v.parent?.id,
    ownNumber: v.parent && v.ownNumber ? true : undefined,
    taxCode: text(v.taxCode),
    description: text(v.description),
    rate: text(v.rate),
    suppliers: v.suppliers.length ? v.suppliers : undefined,
    preferredSupplier: v.suppliers.includes(v.preferredSupplier) ? v.preferredSupplier : undefined,
    supplierDetails: supplierDetails.length ? supplierDetails : undefined,
    subCategory: text(v.subCategory),
    subService: text(v.subService),
    brand: material ? text(v.brand) : undefined,
    modelNumber: material ? text(v.modelNumber) : undefined,
    size: material ? text(v.size) : undefined,
    finish: material ? text(v.finish) : undefined,
    trackStock: material ? v.trackStock : undefined,
    minStock: material && v.trackStock ? text(v.minStock) : undefined,
    barcode: material ? text(v.barcode) : undefined,
    imageId: v.image?.id,
    otherUnits: otherUnits.length ? otherUnits : undefined,
    purchaseUnit: material && [v.unit, ...otherUnits.map((row) => row.unit)].includes(v.purchaseUnit)
      ? text(v.purchaseUnit)
      : undefined,
    tdsWorkType: material ? undefined : text(v.tdsWorkType),
  }) as ItemPayload;
}
