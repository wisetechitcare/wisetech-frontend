import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { ItemActionsContext, ItemButtons } from './ItemActions';
import ItemHeader from './ItemHeader';

import { ItemType } from './item-form';
import { TaxTreatmentId } from './tax-settings';
import type { ItemDetail } from '@/services/purchase';

const ITEM: ItemDetail = {
  categoryId: 'old', subCategoryId: 'old-sub', subServiceId: null, subService: null,
  id: 'item-1', version: 1, archived: false, type: ItemType.MATERIAL, code: 'EL-0005', category: 'Fire Fighting', subCategory: 'Sprinklers',
  name: 'Sprinkler (75-99 celsius)', brand: null, size: null, finish: null, modelNumber: null, parent: null, variants: [], taxCode: null, description: null, unit: 'Pieces (pcs)',
  purchaseUnit: null, otherUnits: [], taxTreatment: TaxTreatmentId.TAXABLE, gstRate: '18', rate: '450', trackStock: true, minStock: null,
  tdsWorkType: null, barcode: null, imageId: null, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', suppliers: [],
};

const meta = {
  title: 'Purchase/Item Header',
  component: ItemHeader,
  args: { item: ITEM, onBack: fn(), actions: <ItemButtons item={ITEM} /> },
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => <ItemActionsContext.Provider value={{ onEdit: fn(), onDelete: fn() }}><Story /></ItemActionsContext.Provider>,
  ],
} satisfies Meta<typeof ItemHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: `Edit ${ITEM.name}` })).toBeVisible();
  },
};
