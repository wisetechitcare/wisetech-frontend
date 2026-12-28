import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { expect, fn, userEvent } from 'storybook/test';

import ItemTable from './ItemTable';

import { ItemType } from './item-form';
import { ITEMS_KEY } from './usePurchaseLists';
import { ItemSort, ItemStatus, type ItemList, type ItemRow } from '@/services/purchase';

const row = (over: Partial<ItemRow>): ItemRow => ({
  id: over.code ?? '', version: 1, code: '', name: '', type: ItemType.MATERIAL, brand: null, size: null, finish: null, modelNumber: null, parentCode: null, createdAt: '2026-12-01T10:00:00Z', category: 'Electrical',
  subCategory: null, subService: null, unit: 'Metre', rate: null, gstRate: '18', imageId: null, updatedAt: '2026-12-01T10:00:00Z', ...over,
});

const ROWS = [
  row({ code: 'EL-0001', name: 'Copper Cable', brand: 'Polycab', size: '4 mm', subCategory: 'Wires', rate: '1234.50' }),
  row({ code: 'EL-0101', name: 'Site Survey', type: ItemType.SERVICE, category: 'Survey', unit: 'Job', rate: '15000.00' }),
  row({ code: 'EL-0201', name: 'Electrician', type: ItemType.LABOUR, category: 'Electrical Works', unit: 'Day' }),
];

/** The first page is already in the cache, so no story calls the service. */
const withRows = (rows: ItemRow[], status?: ItemStatus) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  const query = { search: '', type: undefined, status, page: 1, pageSize: 25, sort: ItemSort.UPDATED, order: 'desc' };
  client.setQueryData<ItemList>([...ITEMS_KEY, 'list', query], { rows, total: rows.length });
  return client;
};

const meta = {
  title: 'Purchase/Item Table',
  component: ItemTable,
  args: { onAdd: fn(), onOpen: fn(), onEdit: fn(), onDelete: fn(), onRestore: fn() },
  parameters: { layout: 'padded', client: withRows(ROWS) },
  decorators: [
    (Story, { parameters }) => (
      <QueryClientProvider client={parameters.client}>
        <MemoryRouter initialEntries={[parameters.address ?? '/']}><Story /></MemoryRouter>
      </QueryClientProvider>
    ),
  ],
} satisfies Meta<typeof ItemTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('table', { name: 'Items' })).toBeVisible();
    const headers = () => canvas.getAllByRole('columnheader').map((header) => header.textContent);
    const byDefault = ['Image', 'Code', 'Item', 'Type', 'Category', 'Updated', 'Actions'];
    await expect(headers()).toEqual(byDefault);
    await userEvent.click(canvas.getByRole('button', { name: /reset/i }));
    await expect(headers()).toEqual(byDefault);
    // Shown without scrolling sideways.
    await expect(canvas.getByRole('button', { name: 'Edit Copper Cable' })).toBeVisible();
  },
};

export const Phone: Story = {
  decorators: [(Story) => <div className="w-90"><Story /></div>],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('list', { name: 'Items' })).toBeVisible();
  },
};

export const Archived: Story = {
  parameters: { client: withRows(ROWS.slice(0, 1), ItemStatus.ARCHIVED), address: '/?status=archived' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Restore Copper Cable' })).toBeVisible();
  },
};

export const NoItems: Story = { parameters: { client: withRows([]) } };
