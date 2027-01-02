import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { expect, userEvent } from 'storybook/test';

import ItemMasterPage from './ItemMasterPage';

import { DEFAULT_TENANT_PACKS } from '@constants/entitlements';
import { fetchAuthzCapabilities } from '@redux/slices/authz';
import { store } from '@redux/store';
import { ItemSort } from '@/services/purchase';
import { SAMPLE_LISTS } from './lists.fixtures';
import { ITEMS_KEY, PURCHASE_LISTS_KEY } from './usePurchaseLists';

/** What the page reads is already in the cache, so no story calls the service. */
const withData = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  const query = { search: '', type: undefined, status: undefined, page: 1, pageSize: 25, sort: ItemSort.UPDATED, order: 'desc' };
  client.setQueryData([...ITEMS_KEY, 'list', query], { rows: [], total: 0 });
  client.setQueryData(PURCHASE_LISTS_KEY, SAMPLE_LISTS);
  return client;
};

const meta = {
  title: 'Purchase/Item Master Page',
  component: ItemMasterPage,
  beforeEach: () => {
    const access = { 'purchase.items': { read: true, write: true, delete: true } };
    store.dispatch(fetchAuthzCapabilities.fulfilled(
      { tier: null, access, keys: [], records: {}, deniedTabs: [], packs: { ...DEFAULT_TENANT_PACKS, psa: true } }, '',
    ));
  },
  decorators: [
    (Story) => (
      <Provider store={store}>
        <QueryClientProvider client={withData()}>
          <MemoryRouter initialEntries={['/purchase/items']}>
            {/* Room for the app's fixed top bar, which the tabs stay below. */}
            <div className="lg:pt-20"><Story /></div>
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>
    ),
  ],
} satisfies Meta<typeof ItemMasterPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ProductsList: Story = {};

export const Configure: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole('tab', { name: 'Configure' }));
    await expect(await canvas.findByText('Non-GST')).toBeVisible();
  },
};
