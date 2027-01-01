// The server's default lists, cut down, for tests and stories.
import type { PurchaseLists } from '@/services/purchase';

import { CategoryLevel } from './item-categories';
import { ItemType } from './item-form';
import { TaxTreatmentId, treatmentOf } from './tax-settings';

const { MATERIAL, SERVICE, LABOUR } = ItemType;

const category = (name: string, level = CategoryLevel.CATEGORY, parentId: string | null = null) => ({
  id: `category-${name}`, name, parentId, level,
});

const unit = (group: string, name: string, types: ItemType[]) => ({ id: `unit-${name}`, name, decimals: 2, types, group });

export const SAMPLE_LISTS: PurchaseLists = {
  categories: [
    category('Electrical'),
    category('Plumbing'),
    category('Cables & wires', CategoryLevel.SUB_CATEGORY, 'category-Electrical'),
    category('Cable trays', CategoryLevel.SUB_CATEGORY, 'category-Electrical'),
    category('Armoured', CategoryLevel.SUB_SERVICE, 'category-Cables & wires'),
    category('Earthing', CategoryLevel.SUB_SERVICE, 'category-Electrical'),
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
  taxTreatments: [treatmentOf(TaxTreatmentId.TAXABLE), treatmentOf(TaxTreatmentId.NON_GST)],
  gstRates: ['0.25', '3', '5', '18', '40'].map((rate) => ({ rate, defaultRate: rate })),
  departments: [
    { id: 'category-Electrical', name: 'Electrical', code: 'EL', locked: true, nextCode: 'EL-0012' },
    { id: 'category-Plumbing', name: 'Plumbing', code: 'PL', locked: false },
  ],
  tdsWorkTypes: ['Contract', 'Professional', 'Technical'],
  uqcCodes: ['MTR', 'NOS', 'PRS'],
};
