import { apiClient } from '@/lib/apiClient';
import { PURCHASE } from '@constants/api-endpoint';
import type { ItemPayload, ItemType, TaxTreatment } from '@/modules/purchase/item-form';

export interface PurchaseLists {
  categories: { id: string; type: ItemType; name: string; parentId: string | null }[];
  units: { id: string; name: string; decimals: number; types: ItemType[] }[];
  gstRates: string[];
  tdsWorkTypes: string[];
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

export const createItem = (body: CreateItemBody, key: string) =>
  apiClient
    .post<{ id: string; code: string }>(PURCHASE.ITEMS, body, { headers: { 'Idempotency-Key': key } })
    .then((r) => r.data);

export const createCategory = (body: CreateCategoryBody) =>
  apiClient.post<PurchaseCategory>(PURCHASE.CATEGORIES, body).then((r) => r.data);

export const createUnit = (body: CreateUnitBody) =>
  apiClient.post<PurchaseUnit>(PURCHASE.UNITS, body).then((r) => r.data);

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
