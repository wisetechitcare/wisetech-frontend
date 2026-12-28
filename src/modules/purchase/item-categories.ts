import type { ItemDetail, PurchaseCategory } from '@/services/purchase';
import type { ItemFormValues } from './item-form';

/** An item's are a company type, a service and a sub-service of Companies → Configure. */
export enum CategoryLevel {
  CATEGORY = 1,
  SUB_CATEGORY = 2,
  SUB_SERVICE = 3,
}

type Chosen = Pick<ItemFormValues, 'type' | 'category' | 'subCategory' | 'subService'>;

/** What each field offers under the choice above it, and the entries chosen by their names. */
export function categoryChoices(rows: PurchaseCategory[] = [], { type, category, subCategory, subService }: Chosen) {
  const at = (level: CategoryLevel, parentId: string | null) =>
    rows.filter((row) => (row.type ?? type) === type && row.level === level && row.parentId === parentId);
  const named = (list: PurchaseCategory[], name: string) => list.find((row) => row.name === name);

  const categories = at(CategoryLevel.CATEGORY, null);
  const chosen = named(categories, category);
  const subCategories = chosen ? at(CategoryLevel.SUB_CATEGORY, chosen.id) : [];
  const chosenSub = named(subCategories, subCategory);
  // Some sub-services stand right under a company type.
  const parent = chosenSub ?? chosen;
  const subServices = parent ? at(CategoryLevel.SUB_SERVICE, parent.id) : [];
  const names = (list: PurchaseCategory[]) => [...new Set(list.map((row) => row.name))];
  return {
    categories: names(categories),
    subCategories: names(subCategories),
    subServices: names(subServices),
    ids: { categoryId: chosen?.id, subCategoryId: chosenSub?.id, subServiceId: named(subServices, subService)?.id },
  };
}

/** With the ones an item being edited has, should they no longer be offered. One of the same name takes its place. */
export function withOwnCategories(rows: PurchaseCategory[], item: ItemDetail): PurchaseCategory[] {
  const own = [
    { level: CategoryLevel.CATEGORY, id: item.categoryId, name: item.category },
    { level: CategoryLevel.SUB_CATEGORY, id: item.subCategoryId, name: item.subCategory },
    { level: CategoryLevel.SUB_SERVICE, id: item.subServiceId, name: item.subService },
  ];
  const all = [...rows];
  let parentId: string | null = null;
  own.forEach(({ level, id, name }) => {
    if (!id || !name) return;
    let row = all.find((one) => (one.type ?? item.type) === item.type && one.level === level && one.parentId === parentId && one.name === name);
    if (!row) all.push((row = { id, name, parentId, level }));
    parentId = row.id;
  });
  return all;
}

/** A purchase service from before the levels sends none. */
export const withLevels = (rows: (Omit<PurchaseCategory, 'level'> & { level?: number })[]): PurchaseCategory[] =>
  rows.map((row) => ({ ...row, level: row.level ?? (row.parentId ? CategoryLevel.SUB_CATEGORY : CategoryLevel.CATEGORY) }));
