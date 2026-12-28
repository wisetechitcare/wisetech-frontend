import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import AddItemWizard from './AddItemWizard';

import { animationsSettled } from '@/ds/lib/motion';
import { ItemType } from './item-form';
import { SAMPLE_LISTS } from './lists.fixtures';
import { PURCHASE_LISTS_KEY } from './usePurchaseLists';
import { fetchAuthzCapabilities } from '@redux/slices/authz';
import { store } from '@redux/store';
import { DEFAULT_TENANT_PACKS } from '@constants/entitlements';

// The lists are already in the cache, so no story calls the service.
const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
client.setQueryData(PURCHASE_LISTS_KEY, SAMPLE_LISTS);
client.setQueryData(['purchase', 'suppliers', ''], [{ id: 'supplier-a', name: 'Sample Supplier' }]);

const meta = {
  title: 'Purchase/Add Item Wizard',
  component: AddItemWizard,
  parameters: { layout: 'fullscreen' },
  args: { show: true, onClose: fn() },
  decorators: [
    (Story) => (
      <QueryClientProvider client={client}>
        <Story />
      </QueryClientProvider>
    ),
  ],
} satisfies Meta<typeof AddItemWizard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Material: Story = {
  play: async () => {
    const page = within(document.body);
    await animationsSettled();
    await userEvent.click(await page.findByRole('button', { name: 'Save & Continue' }));
    await expect(await page.findByText('Enter an item name')).toBeVisible();
    await animationsSettled();
  },
};

// The accessibility check runs after `play`, so wait out the dialog's entrance first.
export const Service: Story = { args: { initialValues: { type: ItemType.SERVICE } }, play: () => animationsSettled() };

export const Labour: Story = { args: { initialValues: { type: ItemType.LABOUR } }, play: () => animationsSettled() };

export const Variant: Story = {
  args: { initialValues: { category: 'Electrical', name: 'Cable', parent: { id: 'item-1', code: 'EL-0001', name: 'Cable' } } },
  play: () => animationsSettled(),
};

/** A product photo, drawn here so that the story loads nothing. */
const SAMPLE_IMAGE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#dbe4f0"/><circle cx="200" cy="150" r="90" fill="none" stroke="#c2410c" stroke-width="34"/></svg>',
)}`;

export const WithImage: Story = {
  args: { initialValues: { category: 'Electrical', name: 'Cable', image: { id: 'image-1', code: 'sample', url: SAMPLE_IMAGE } } },
  play: () => animationsSettled(),
};

export const UnitsAndTax: Story = {
  args: { initialValues: { category: 'Electrical', name: 'Cable', unit: 'Metre (m)', gstRate: '18' } },
  play: async () => {
    const page = within(document.body);
    await animationsSettled();
    await userEvent.click(await page.findByRole('button', { name: 'Save & Continue' }));
    await waitFor(() => expect(page.getByLabelText('Barcode')).toBeVisible());
    await animationsSettled();
  },
};

export const Suppliers: Story = {
  args: {
    initialValues: {
      type: ItemType.SERVICE, category: 'Electrical', name: 'Survey', unit: 'Job', gstRate: '18', suppliers: ['supplier-a'],
      preferredSupplier: 'supplier-a',
      supplierDetails: [
        { supplierId: 'supplier-a', name: 'Sample Supplier', partCode: '', leadTimeDays: '', minOrderQty: '' },
      ],
    },
  },
  play: async () => {
    const page = within(document.body);
    await animationsSettled();
    await userEvent.click(await page.findByRole('button', { name: 'Save & Continue' }));
    await userEvent.click(await page.findByRole('button', { name: 'Save & Continue' }));
    // The step fades in.
    await waitFor(() => expect(page.getByLabelText(/^Preferred/)).toBeVisible());
    await animationsSettled();
  },
};

/** The buttons that add to the lists are for those who may write. */
const signInToWrite = () => {
  store.dispatch(
    fetchAuthzCapabilities.fulfilled(
      {
        tier: null,
        access: { 'purchase.items': { read: true, write: true } },
        keys: [],
        records: {},
        deniedTabs: [],
        packs: { ...DEFAULT_TENANT_PACKS, psa: true },
      },
      '',
    ),
  );
};

export const UnitList: Story = {
  args: { initialValues: { category: 'Electrical', name: 'Cable' } },
  beforeEach: signInToWrite,
  play: async () => {
    const page = within(document.body);
    await animationsSettled();
    await userEvent.click(await page.findByRole('button', { name: 'Save & Continue' }));
    await userEvent.click(await page.findByLabelText(/^Base Unit/));
    await waitFor(() => expect(page.getByRole('group', { name: 'Count' })).toBeVisible());
    await animationsSettled();
  },
};

export const NewUnit: Story = {
  args: { initialValues: { category: 'Electrical', name: 'Cable' } },
  beforeEach: signInToWrite,
  play: async () => {
    const page = within(document.body);
    await animationsSettled();
    await userEvent.click(await page.findByRole('button', { name: 'Save & Continue' }));
    await userEvent.click(await page.findByLabelText(/^Base Unit/));
    await userEvent.click(await page.findByRole('option', { name: 'New Unit' }));
    const name = await page.findByLabelText(/Unit Name/);
    await waitFor(() => expect(name).toBeVisible());
    await animationsSettled();
  },
};
