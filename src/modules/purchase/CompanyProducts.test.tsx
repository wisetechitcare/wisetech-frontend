// @vitest-environment jsdom
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import CompanyProducts from './CompanyProducts';
import ItemDetailPage from './ItemDetailPage';
import { fakeServer, renderWithQueries, stubPopupAnimations } from './test-server';

import { ItemType } from './item-form';
import { DEFAULT_TENANT_PACKS } from '@constants/entitlements';
import { fetchAuthzCapabilities } from '@redux/slices/authz';
import { store } from '@redux/store';

vi.mock('socket.io-client', () => ({ io: () => ({ on: vi.fn(), connect: vi.fn(), disconnect: vi.fn() }) }));

beforeAll(stubPopupAnimations);
afterEach(cleanup);

const ITEM = {
  id: 'item-1', version: 1, code: 'FF-0001', name: 'Sprinkler', type: ItemType.MATERIAL, brand: null, size: null, finish: null,
  modelNumber: null, parentCode: null, category: 'Fire Fighting', subCategory: null, subService: null, unit: 'Pieces', rate: null,
  gstRate: null, imageId: null, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z',
};

const open = () =>
  renderWithQueries(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/companies/company-1/products']}>
        <Routes>
          <Route path="/companies/:companyId/*" element={<CompanyProducts companyId="company-1" />} />
          <Route path="/purchase/items/:itemId/*" element={<ItemDetailPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

it('lists what the company supplies, and an item opened from it leads back', async () => {
  store.dispatch(fetchAuthzCapabilities.fulfilled({
    tier: null, access: { 'purchase.items': { read: true, write: true, delete: true } }, keys: [], records: {}, deniedTabs: [],
    packs: { ...DEFAULT_TENANT_PACKS, psa: true },
  }, ''));
  const server = fakeServer();
  server.items = () => ({
    status: 200,
    data: { rows: [{ ...ITEM, approved: true }, { ...ITEM, id: 'item-2', name: 'Valve', approved: false }], total: 2 },
  });
  open();
  await screen.findAllByText('Sprinkler');
  const table = within(screen.getByRole('table', { name: 'Items' }));
  expect(server.listCalls[0]).toMatchObject({ supplierId: 'company-1', page: 1 });
  expect(table.getByText('Approved')).toBeTruthy();
  expect(table.getByText('Not approved')).toBeTruthy();
  expect(table.queryByRole('columnheader', { name: 'Actions' })).toBeNull();

  await userEvent.click(table.getByRole('link', { name: 'Sprinkler' }));
  // The stand-in has no such item, so its page offers the way back.
  await userEvent.click(await screen.findByRole('button', { name: /^Back/ }));
  expect((await screen.findAllByText('Valve')).length).toBeGreaterThan(0);
});

it('says so when the company supplies nothing', async () => {
  fakeServer();
  open();
  expect(await screen.findByText(/has this company as a supplier/)).toBeTruthy();
});
