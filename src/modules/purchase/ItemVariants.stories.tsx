import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router-dom';
import { expect, fn } from 'storybook/test';

import ItemVariants from './ItemVariants';

import { ItemType } from './item-form';
import { TaxTreatmentId } from './tax-settings';
import type { ItemDetail } from '@/services/purchase';

const ITEM: ItemDetail = {
  categoryId: 'pl', subCategoryId: null, subCategory: null, subServiceId: null, subService: null,
  id: 'item-1', version: 1, archived: false, type: ItemType.MATERIAL, code: 'PL-0001', category: 'Plumbing', name: 'Pipe',
  brand: null, size: null, finish: null, modelNumber: null, parent: null, taxCode: null, description: null, unit: 'Metre (m)',
  purchaseUnit: null, otherUnits: [], taxTreatment: TaxTreatmentId.TAXABLE, gstRate: '18', rate: '450', trackStock: false, minStock: null,
  tdsWorkType: null, barcode: null, imageId: null, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', suppliers: [],
  variants: [
    { id: 'item-2', code: 'PL-0001-A', name: 'Pipe', modelNumber: 'P-15', size: '15 mm', archived: false },
    { id: 'item-3', code: 'PL-0001-B', name: 'Pipe', modelNumber: null, size: '20 mm', archived: true },
    { id: 'item-4', code: 'PL-0002', name: 'Pipe, coated', modelNumber: null, size: '25 mm', archived: false },
  ],
};

const meta = {
  title: 'Purchase/Item Variants',
  component: ItemVariants,
  args: { item: ITEM, onAdd: fn() },
  parameters: { layout: 'padded' },
  decorators: [(Story) => <MemoryRouter><Story /></MemoryRouter>],
} satisfies Meta<typeof ItemVariants>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('PL-0002')).toBeVisible();
  },
};
