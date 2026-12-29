import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { expect, screen, userEvent } from 'storybook/test';

import ItemSuppliers from './ItemSuppliers';

import { ItemType } from './item-form';
import { TaxTreatmentId } from './tax-settings';
import type { ItemDetail, ItemSupplier } from '@/services/purchase';

const supplier = (name: string, over: Partial<ItemSupplier> = {}): ItemSupplier => ({
  id: name, name, preferred: false, approved: false, partCode: null, leadTimeDays: null, minOrderQty: null, usable: true,
  contact: { type: 'Dealer', phone: '9800000001', email: 'sales@example.com', city: 'Pune', state: 'Maharashtra', gstNumber: '27AAACA0000A1Z5' },
  ...over,
});

const ITEM: ItemDetail = {
  categoryId: 'old', subCategoryId: 'old-sub', subServiceId: null, subService: null,
  id: 'item-1', version: 1, archived: false, type: ItemType.MATERIAL, code: 'EL-0001', category: 'HVAC', subCategory: 'AC units',
  name: 'Split AC', brand: null, size: null, finish: null, modelNumber: null, parent: null, variants: [], taxCode: null, description: null, unit: 'Pieces (pcs)', purchaseUnit: null,
  otherUnits: [], taxTreatment: TaxTreatmentId.TAXABLE, gstRate: '18', rate: null, trackStock: true, minStock: null, tdsWorkType: null,
  barcode: null, imageId: null, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z',
  suppliers: [
    supplier('Acme Cooling'),
    supplier('Bolt Traders', { approved: true, preferred: true }),
    supplier('Cord Supplies', { usable: false }),
    supplier('Duct House', { approved: true, contact: null }),
  ],
};

const meta = {
  title: 'Purchase/Item Suppliers',
  component: ItemSuppliers,
  args: { item: ITEM, canEdit: true },
  parameters: { layout: 'padded' },
  decorators: [(Story) => <QueryClientProvider client={new QueryClient()}><MemoryRouter><Story /></MemoryRouter></QueryClientProvider>],
} satisfies Meta<typeof ItemSuppliers>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const [, first] = canvas.getAllByRole('row');
    await expect(first).toHaveTextContent('Bolt Traders');
  },
};

export const FilterOpen: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Filters' }));
    await expect(await screen.findByRole('menuitemradio', { name: 'Not approved' })).toBeVisible();
  },
};

export const NoSuppliers: Story = { args: { item: { ...ITEM, suppliers: [] } } };
