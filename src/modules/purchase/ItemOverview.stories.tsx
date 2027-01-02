import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect } from 'storybook/test';

import ItemOverview from './ItemOverview';

import { ItemType } from './item-form';
import { SAMPLE_LISTS } from './lists.fixtures';
import { TaxTreatmentId } from './tax-settings';
import { PURCHASE_LISTS_KEY } from './usePurchaseLists';
import type { ItemDetail } from '@/services/purchase';

const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
client.setQueryData(PURCHASE_LISTS_KEY, SAMPLE_LISTS);

const ITEM: ItemDetail = {
  categoryId: 'category-Electrical', subCategoryId: null, subServiceId: null, subCategory: null, subService: null,
  id: '0b9f3c1e-5d2a-4f7b-9c3e-1a2b3c4d5e6f', version: 1, archived: false, type: ItemType.MATERIAL, code: 'EL-0001', category: 'Electrical',
  name: 'Copper Cable', brand: null, size: null, finish: null, modelNumber: null, parent: null, variants: [], taxCode: '8544', description: 'Fire resistant',
  unit: 'Metre (m)', purchaseUnit: null, otherUnits: [], taxTreatment: TaxTreatmentId.TAXABLE, gstRate: '18', rate: '1234.5', trackStock: false, minStock: null,
  tdsWorkType: null, barcode: null, imageId: null, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', suppliers: [],
};

const meta = {
  title: 'Purchase/Item Overview',
  component: ItemOverview,
  args: { item: ITEM },
  parameters: { layout: 'padded' },
  decorators: [(Story) => <QueryClientProvider client={client}><Story /></QueryClientProvider>],
} satisfies Meta<typeof ItemOverview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Material: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: /QR code of Copper Cable/ })).toBeVisible();
  },
};

export const Service: Story = {
  args: { item: { ...ITEM, type: ItemType.SERVICE, name: 'Site Survey' } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText('QR Code')).toBeNull();
  },
};
