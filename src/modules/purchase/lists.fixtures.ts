// The server's default lists, cut down, for tests and stories.
import type { PurchaseLists } from '@/services/purchase';

import { ItemType } from './item-form';

const { MATERIAL, SERVICE, LABOUR } = ItemType;

const category = (type: ItemType, name: string, parentId: string | null = null) => ({
  id: `category-${name}`, type, name, parentId,
});

const unit = (group: string, name: string, types: ItemType[]) => ({ id: `unit-${name}`, name, decimals: 2, types, group });

export const SAMPLE_LISTS: PurchaseLists = {
  categories: [
    category(MATERIAL, 'Electrical'),
    category(MATERIAL, 'Plumbing'),
    category(MATERIAL, 'Cables & wires', 'category-Electrical'),
    category(SERVICE, 'Site Survey'),
    category(LABOUR, 'Electrician'),
  ],
  units: [
    unit('Count', 'Numbers (nos)', [MATERIAL]),
    unit('Length', 'Metre (m)', [MATERIAL, LABOUR]),
    unit('Weight', 'Kilogram (kg)', [MATERIAL]),
    unit('Count', 'Bag', [MATERIAL]),
    unit('Count', 'Set', [MATERIAL]),
    unit('Work', 'Job', [SERVICE]),
    unit('Time', 'Day', [SERVICE, LABOUR]),
  ],
  gstRates: ['0.25', '3', '5', '18', '40'],
  tdsWorkTypes: ['Contract', 'Professional', 'Technical'],
  uqcCodes: ['MTR', 'NOS', 'PRS'],
};
