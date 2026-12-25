import axios from 'axios';

import { apiClient } from '@/lib/apiClient';
import { PURCHASE } from '@constants/api-endpoint';
import type { ItemPayload, ItemType, TaxTreatment } from '@/modules/purchase/item-form';

export interface PurchaseLists {
  categories: { id: string; type: ItemType; name: string; parentId: string | null }[];
  /** `group` is the heading a unit stands under. */
  units: { id: string; name: string; decimals: number; types: ItemType[]; group: string }[];
  gstRates: string[];
  tdsWorkTypes: string[];
  /** GST's Unit Quantity Codes. */
  uqcCodes: string[];
}

export type PurchaseCategory = PurchaseLists['categories'][number];
export type PurchaseUnit = PurchaseLists['units'][number];

export interface CreateCategoryBody {
  type: ItemType;
  name: string;
}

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

/** An archived item is one that was deleted: it can be restored. */
export enum ItemStatus {
  ACTIVE = 'active',
  ARCHIVED = 'archived',
}

export interface ItemListQuery {
  search: string;
  type?: ItemType;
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
  category: string;
  subCategory: string | null;
  unit: string;
  rate: string | null;
  gstRate: string | null;
  imageId: string | null;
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

/** A whole item, for showing and editing it. Names, not ids; amounts are decimal strings. */
export interface ItemDetail {
  id: string;
  version: number;
  archived: boolean;
  type: ItemType;
  code: string;
  category: string;
  subCategory: string | null;
  name: string;
  brand: string | null;
  size: string | null;
  finish: string | null;
  taxCode: string | null;
  description: string | null;
  unit: string;
  purchaseUnit: string | null;
  otherUnits: { unit: string; factor: string }[];
  taxTreatment: TaxTreatment;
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
  subCategory?: string;
  name: string;
  brand?: string;
  size?: string;
  finish?: string;
  code?: string;
  taxCode?: string;
  description?: string;
  unitId: string;
  purchaseUnitId?: string;
  otherUnits?: { unitId: string; factor: string }[];
  taxTreatment: TaxTreatment;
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

export const searchSuppliers = (search: string) =>
  apiClient
    .get<PurchaseSupplier[]>(PURCHASE.SUPPLIERS, { params: { search: search.slice(0, MAX_SEARCH) } })
    .then((r) => r.data);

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

export const createCategory = (body: CreateCategoryBody) =>
  apiClient.post<PurchaseCategory>(PURCHASE.CATEGORIES, body).then((r) => r.data);

export const createUnit = (body: CreateUnitBody) =>
  apiClient.post<PurchaseUnit>(PURCHASE.UNITS, body).then((r) => r.data);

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
    category, unit, purchaseUnit, otherUnits, suppliers, preferredSupplier, supplierDetails, ...rest
  } = payload;
  const unitId = (name: string) =>
    lists.units.find((row) => row.name === name && row.types.includes(payload.type))?.id ?? '';
  const details = new Map(supplierDetails?.map(({ supplierId, ...row }) => [supplierId, row]));

  return {
    ...rest,
    categoryId: lists.categories.find(
      (row) => row.type === payload.type && !row.parentId && row.name === category,
    )?.id ?? '',
    unitId: unitId(unit),
    ...(purchaseUnit && { purchaseUnitId: unitId(purchaseUnit) }),
    ...(otherUnits && { otherUnits: otherUnits.map((row) => ({ unitId: unitId(row.unit), factor: row.factor })) }),
    ...(suppliers && {
      suppliers: suppliers.map((id) => ({ id, preferred: id === preferredSupplier, ...details.get(id) })),
    }),
  };
}
