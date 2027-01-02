import axios from 'axios';

import { apiClient } from '@/lib/apiClient';
import { PURCHASE } from '@constants/api-endpoint';
import { categoryChoices } from '@/modules/purchase/item-categories';
import type { ItemPayload, ItemType } from '@/modules/purchase/item-form';

export interface TaxTreatment {
  id: string;
  name: string;
  /** An item with it has a GST rate too. */
  hasRate: boolean;
  /** Of a built-in one, which can be restored but not deleted. */
  defaultName: string | null;
}

export interface GstRate {
  rate: string;
  /** Of a built-in one, which can be restored but not deleted. */
  defaultRate: string | null;
}

/** What the item form offers for GST. Each company has its own. */
export interface TaxSettings {
  taxTreatments: TaxTreatment[];
  gstRates: GstRate[];
}

/** An entry without an id is a new one. */
export interface TaxSettingsBody {
  taxTreatments: (Pick<TaxTreatment, 'name' | 'hasRate'> & { id?: string })[];
  gstRates: GstRate[];
}

/** A company type, as the start of its items' codes. */
export interface Department {
  id: string;
  name: string;
  /** Two letters. */
  code: string;
  /** Items have it, so it can no longer change. */
  locked: boolean;
  /** What the next item gets, unless another is saved first. None from a service from before it. */
  nextCode?: string;
}

export interface PurchaseLists extends TaxSettings {
  /** None from a service from before the department codes. */
  departments?: Department[];
  /** `level`: see `CategoryLevel`. `type` comes only from a service from before every type shared them. */
  categories: { id: string; type?: ItemType; name: string; parentId: string | null; level: number }[];
  /** `group` is the heading a unit stands under. */
  units: { id: string; name: string; decimals: number; types: ItemType[]; group: string }[];
  tdsWorkTypes: string[];
  /** GST's Unit Quantity Codes. */
  uqcCodes: string[];
}

export type PurchaseCategory = PurchaseLists['categories'][number];
export type PurchaseUnit = PurchaseLists['units'][number];

export interface CreateUnitBody {
  name: string;
  decimals: number;
  types: ItemType[];
  uqc?: string;
}

export interface PurchaseSupplier {
  id: string;
  name: string;
}

/**
 * `categoryId`: the one they are linked to. Null when no company is linked to those asked for, so
 * these are any; missing when the service did not narrow the search.
 */
export interface SupplierSearch {
  rows: PurchaseSupplier[];
  categoryId?: string | null;
}

export interface SimilarItem {
  id: string;
  name: string;
  brand: string | null;
  size: string | null;
  finish: string | null;
  code: string;
}

export enum ItemSort {
  NAME = 'name',
  CODE = 'code',
  UPDATED = 'updatedAt',
}

/** An archived item can be restored, and is never deleted. */
export enum ItemStatus {
  ACTIVE = 'active',
  ARCHIVED = 'archived',
}

export interface ItemListQuery {
  search: string;
  type?: ItemType;
  /** Only what this company supplies. */
  supplierId?: string;
  /** Active when left out. */
  status?: ItemStatus;
  page: number;
  pageSize: number;
  sort: ItemSort;
  order: 'asc' | 'desc';
}

export interface ItemRow {
  id: string;
  /** Sent back with a change, which is refused if someone made another one since. */
  version: number;
  code: string;
  name: string;
  type: ItemType;
  brand: string | null;
  size: string | null;
  finish: string | null;
  modelNumber: string | null;
  /** Of a variant's main item. */
  parentCode: string | null;
  category: string;
  subCategory: string | null;
  subService: string | null;
  unit: string;
  rate: string | null;
  gstRate: string | null;
  imageId: string | null;
  /** Asked for one supplier: whether it is on the item's approved make list. */
  approved?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ItemList {
  rows: ItemRow[];
  total: number;
}

/** A company that supplies an item. */
export interface ItemSupplier {
  id: string;
  name: string;
  preferred: boolean;
  /** On the item's approved make list. */
  approved: boolean;
  partCode: string | null;
  leadTimeDays: number | null;
  minOrderQty: string | null;
  /** False for one that is inactive or blacklisted by now. It may stay on the item. */
  usable: boolean;
  /** From the company's own record. Null when that is not known. */
  contact: Record<'type' | 'phone' | 'email' | 'city' | 'state' | 'gstNumber', string | null> | null;
}

export interface ItemVariant {
  id: string;
  code: string;
  name: string;
  modelNumber: string | null;
  size: string | null;
  archived: boolean;
}

/** A whole item, for showing and editing it. Units by name; amounts are decimal strings. */
export interface ItemDetail {
  id: string;
  version: number;
  archived: boolean;
  type: ItemType;
  code: string;
  categoryId: string;
  category: string;
  subCategoryId: string | null;
  subCategory: string | null;
  subServiceId: string | null;
  subService: string | null;
  name: string;
  brand: string | null;
  size: string | null;
  finish: string | null;
  modelNumber: string | null;
  /** The main item, when this is a variant of one. */
  parent: Pick<ItemVariant, 'id' | 'code' | 'name'> | null;
  /** None from a service from before the variants. */
  variants?: ItemVariant[];
  taxCode: string | null;
  description: string | null;
  unit: string;
  purchaseUnit: string | null;
  otherUnits: { unit: string; factor: string }[];
  /** The id of a treatment. */
  taxTreatment: string;
  gstRate: string | null;
  rate: string | null;
  trackStock: boolean;
  minStock: string | null;
  tdsWorkType: string | null;
  barcode: string | null;
  imageId: string | null;
  createdAt: string;
  updatedAt: string;
  suppliers: ItemSupplier[];
}

/** The item's picture, or an uploaded one waiting for its item. */
export interface UploadedImage {
  id: string;
  /** Of the short link that shows an uploaded one. The link expires, so it is only for showing it now. */
  code?: string;
  /** The file. */
  url: string;
}

/** What a shared link opens, as anyone who has the link may see it. */
export interface SharedFileInfo {
  title: string;
  fileName: string;
  expiresAt: string;
}

/** The body of `POST /items`, as the service's `item.schema.ts` reads it. */
export interface CreateItemBody {
  type: ItemType;
  categoryId: string;
  subCategoryId?: string;
  subServiceId?: string;
  name: string;
  brand?: string;
  size?: string;
  finish?: string;
  modelNumber?: string;
  parentId?: string;
  /** Of a variant: a number of its own in place of the main item's code and a letter. */
  ownNumber?: boolean;
  taxCode?: string;
  description?: string;
  unitId: string;
  purchaseUnitId?: string;
  otherUnits?: { unitId: string; factor: string }[];
  /** The id of a treatment. */
  taxTreatment: string;
  gstRate?: string;
  rate?: string;
  trackStock?: boolean;
  minStock?: string;
  tdsWorkType?: string;
  barcode?: string;
  imageId?: string;
  suppliers?: { id: string; preferred: boolean; partCode?: string; leadTimeDays?: number; minOrderQty?: string }[];
}

/** The longest search the service accepts. */
const MAX_SEARCH = 100;

export const getPurchaseLists = () => apiClient.get<PurchaseLists>(PURCHASE.LISTS).then((r) => r.data);

/** `categoryIds`: an item's sub-category and category, the closest first. */
export const searchSuppliers = (search: string, categoryIds: string[] = []) =>
  apiClient
    .get<SupplierSearch | PurchaseSupplier[]>(PURCHASE.SUPPLIERS, {
      params: { search: search.slice(0, MAX_SEARCH), ...(categoryIds.length && { categoryIds: categoryIds.join(',') }) },
    })
    // Without categories, and from a service from before them, it is the companies alone.
    .then(({ data }): SupplierSearch => (Array.isArray(data) ? { rows: data } : data));

export const findSimilarItems = (type: ItemType, name: string) =>
  apiClient.get<SimilarItem[]>(PURCHASE.SIMILAR_ITEMS, { params: { type, name } }).then((r) => r.data);

export const listItems = (query: ItemListQuery) =>
  apiClient.get<ItemList>(PURCHASE.ITEMS, { params: query }).then((r) => r.data);

export const createItem = (body: CreateItemBody, key: string) =>
  apiClient
    .post<{ id: string; code: string }>(PURCHASE.ITEMS, body, { headers: { 'Idempotency-Key': key } })
    .then((r) => r.data);

export const getItem = (id: string) => apiClient.get<ItemDetail>(`${PURCHASE.ITEMS}/${id}`).then((r) => r.data);

/** The body is the whole item: what it leaves out is emptied. */
export const updateItem = (id: string, version: number, body: CreateItemBody) =>
  apiClient.put<{ id: string; version: number }>(`${PURCHASE.ITEMS}/${id}`, { ...body, version }).then((r) => r.data);

export const archiveItem = (id: string, version: number) =>
  apiClient.post<{ id: string; version: number }>(`${PURCHASE.ITEMS}/${id}/archive`, { version }).then((r) => r.data);

export const restoreItem = (id: string, version: number) =>
  apiClient.post<{ id: string; version: number }>(`${PURCHASE.ITEMS}/${id}/restore`, { version }).then((r) => r.data);

const suppliersUrl = (id: string) => `${PURCHASE.ITEMS}/${id}/suppliers`;

export const addItemSuppliers = (id: string, companyIds: string[]) => apiClient.post(suppliersUrl(id), { companyIds });

/** Puts a supplier on the item's approved make list, or takes it off. */
export const approveItemSupplier = (id: string, companyId: string, approved: boolean) =>
  apiClient.patch(`${suppliersUrl(id)}/${companyId}`, { approved });

export const removeItemSupplier = (id: string, companyId: string) => apiClient.delete(`${suppliersUrl(id)}/${companyId}`);

export const createUnit = (body: CreateUnitBody) =>
  apiClient.post<PurchaseUnit>(PURCHASE.UNITS, body).then((r) => r.data);

export const saveTaxSettings = (body: TaxSettingsBody) =>
  apiClient.put<TaxSettings>(PURCHASE.TAX_SETTINGS, body).then((r) => r.data);

export const saveDepartmentCode = (id: string, code: string) => apiClient.put(`${PURCHASE.DEPARTMENTS}/${id}`, { code });

/** Long enough for a large photo on a slow phone connection. */
const UPLOAD_TIMEOUT_MS = 120_000;

/** The file itself is the body. The service checks it, shrinks it and stores it. */
export const uploadItemImage = (file: File) =>
  apiClient
    .post<{ id: string; code: string }>(PURCHASE.IMAGES, file, { headers: { 'Content-Type': file.type }, timeout: UPLOAD_TIMEOUT_MS })
    .then(({ data: { id, code } }): UploadedImage => ({ id, code, url: sharedFileUrl(code) }));

const SERVICE_URL = import.meta.env.VITE_APP_WISE_TECH_BACKEND || '';

/** For an <img> in the app: the session cookie goes with it. */
export const itemImageUrl = (id: string, size?: 'thumb') =>
  `${SERVICE_URL}/${PURCHASE.IMAGES}/${id}${size ? `/${size}` : ''}`;

const linkUrl = (code: string) => `${SERVICE_URL}/${PURCHASE.LINKS}/${encodeURIComponent(code)}`;

/** The file itself, sent by the service: the address of the storage is never seen. */
export const sharedFileUrl = (code: string, { download = false } = {}) =>
  `${linkUrl(code)}/file${download ? '?download=1' : ''}`;

/** PUBLIC: without the session. */
export const getSharedFile = (code: string) =>
  axios.get<SharedFileInfo>(linkUrl(code), { withCredentials: false }).then((r) => r.data);

/** The wizard picks categories and units by name; the service takes their ids. */
export function toCreateItemBody(payload: ItemPayload, lists: PurchaseLists): CreateItemBody {
  const {
    category, subCategory = '', subService = '', unit, purchaseUnit, otherUnits, suppliers, preferredSupplier, supplierDetails, ...rest
  } = payload;
  const unitId = (name: string) =>
    lists.units.find((row) => row.name === name && row.types.includes(payload.type))?.id ?? '';
  const { ids } = categoryChoices(lists.categories, { type: payload.type, category, subCategory, subService });
  const details = new Map(supplierDetails?.map(({ supplierId, ...row }) => [supplierId, row]));

  return {
    ...rest,
    categoryId: ids.categoryId ?? '',
    ...(ids.subCategoryId && { subCategoryId: ids.subCategoryId }),
    ...(ids.subServiceId && { subServiceId: ids.subServiceId }),
    unitId: unitId(unit),
    ...(purchaseUnit && { purchaseUnitId: unitId(purchaseUnit) }),
    ...(otherUnits && { otherUnits: otherUnits.map((row) => ({ unitId: unitId(row.unit), factor: row.factor })) }),
    ...(suppliers && {
      suppliers: suppliers.map((id) => ({ id, preferred: id === preferredSupplier, ...details.get(id) })),
    }),
  };
}
