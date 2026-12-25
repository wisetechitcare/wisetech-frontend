// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import ItemDetailPage from './ItemDetailPage';
import { fakeServer, renderWithQueries } from './test-server';

import { ItemType, TaxTreatment } from './item-form';
import type { ItemDetail, ItemSupplier } from '@/services/purchase';
import { store } from '@redux/store';
import { fetchAuthzCapabilities } from '@redux/slices/authz';
import { DEFAULT_TENANT_PACKS } from '@constants/entitlements';

vi.mock('socket.io-client', () => ({ io: () => ({ on: vi.fn(), connect: vi.fn(), disconnect: vi.fn() }) }));

beforeAll(() => {
  // jsdom lacks what the kit popups use to animate.
  (globalThis as { SVGGeometryElement?: unknown }).SVGGeometryElement ??= class {};
  Element.prototype.getAnimations ??= () => [];
  Element.prototype.animate ??= function animate() {
    const done = Promise.resolve();
    return {
      finished: done, ready: done, onfinish: null,
      cancel() {}, finish() {}, pause() {}, play() {}, addEventListener() {}, removeEventListener() {},
    } as unknown as Animation;
  };
});

const signIn = (write: boolean) =>
  store.dispatch(
    fetchAuthzCapabilities.fulfilled(
      {
        tier: null, access: { 'purchase.items': { read: true, write, delete: write } }, keys: [], records: {}, deniedTabs: [],
        packs: { ...DEFAULT_TENANT_PACKS, psa: true },
      },
      '',
    ),
  );

const supplier = (over: Partial<ItemSupplier>): ItemSupplier => ({
  id: 'acme', name: 'Acme', preferred: false, approved: false, partCode: null, leadTimeDays: null, minOrderQty: null, usable: true,
  contact: { type: 'Dealer', phone: '9800000001', email: 'a@acme.test', city: 'Pune', state: 'Maharashtra', gstNumber: '27AAA' },
  ...over,
});
let item: ItemDetail;
let server: ReturnType<typeof fakeServer>;
beforeEach(() => {
  item = {
    id: 'item-1', version: 1, archived: false, type: ItemType.MATERIAL, code: 'MAT-00001', category: 'Electrical', subCategory: 'Wires',
    name: 'Copper Cable', brand: 'Polycab', size: '4 mm', finish: null, taxCode: '8544', description: 'Fire resistant', unit: 'Metre (m)',
    purchaseUnit: 'Roll', otherUnits: [{ unit: 'Roll', factor: '90' }], taxTreatment: TaxTreatment.TAXABLE, gstRate: '18', rate: '1234.5',
    trackStock: true, minStock: '10', tdsWorkType: null, barcode: '890', imageId: null, createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-02T10:00:00Z', suppliers: [supplier({}), supplier({ id: 'bolt', name: 'Bolt', approved: true, contact: null })],
  };
  server = fakeServer();
  server.detail = () => ({ status: 200, data: item });
});
afterEach(cleanup);

let place = '';
function Place() {
  const { pathname, search } = useLocation();
  place = pathname + search;
  return null;
}
const open = (tab = '') =>
  renderWithQueries(
    <Provider store={store}>
      <MemoryRouter initialEntries={[{ pathname: `/purchase/items/item-1${tab}`, state: { listSearch: '?search=cable' } }]}>
        <Routes>
          <Route path="/purchase/items/:itemId/*" element={<ItemDetailPage />} />
          <Route path="*" element={null} />
        </Routes>
        <Place />
      </MemoryRouter>
    </Provider>,
  );
const table = (name: string) => within(screen.getByRole('table', { name }));
const rowOf = (name: string) => within(table('Suppliers').getByText(name).closest('tr')!);

it('shows every detail under Overview, and Back returns to the list as it was searched', async () => {
  signIn(false);
  open();
  expect(await screen.findByRole('heading', { name: 'Copper Cable' })).toBeTruthy();
  await waitFor(() => expect(place).toBe('/purchase/items/item-1/overview'));
  for (const text of ['Polycab', '4 mm', 'Wires', '890', '8544', '18%', 'Fire resistant', '1 Roll = 90 Metre (m)', '10 Metre (m)']) {
    expect(screen.getByText(text)).toBeTruthy();
  }
  expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(place).toBe('/purchase/items?search=cable');
});

it('lists the suppliers with their details, and the approved ones above; Read alone changes nothing', async () => {
  signIn(false);
  open('/suppliers');
  await screen.findByRole('table', { name: 'Suppliers' });
  for (const text of ['Acme', 'Bolt', 'Dealer', '9800000001', 'a@acme.test', 'Pune, Maharashtra', '27AAA']) expect(table('Suppliers').getByText(text)).toBeTruthy();
  expect(table('Approved make list').getByText('Bolt')).toBeTruthy();
  expect(table('Approved make list').queryByText('Acme')).toBeNull();
  expect(screen.queryByRole('switch')).toBeNull();
  expect(screen.queryByRole('button', { name: /Add Supplier|Remove/ })).toBeNull();
});

it('puts a supplier on the make list with its switch', async () => {
  signIn(true);
  open('/suppliers');
  await screen.findByRole('table', { name: 'Suppliers' });
  item = { ...item, suppliers: item.suppliers.map((row) => ({ ...row, approved: true })) };
  await userEvent.click(rowOf('Acme').getByRole('switch'));
  await waitFor(() => expect(table('Approved make list').getByText('Acme')).toBeTruthy());
  expect(server.changes).toEqual([{ method: 'patch', url: 'item-1/suppliers/acme', body: { approved: true } }]);
});

it('adds companies, leaving out those already there', async () => {
  signIn(true);
  item = { ...item, suppliers: [supplier({ id: 'supplier-a', name: 'Supplier A' })] };
  open('/suppliers');
  await userEvent.click(await screen.findByRole('button', { name: 'Add Supplier' }));
  const dialog = within(await screen.findByRole('dialog'));
  await userEvent.click(dialog.getByRole('button', { name: 'Add' }));
  expect(await dialog.findByText('Choose a company')).toBeTruthy();
  await userEvent.click(dialog.getByRole('combobox', { name: /Companies/ }));
  await userEvent.click(await screen.findByRole('option', { name: 'Supplier B' }));
  expect(screen.queryByRole('option', { name: 'Supplier A' })).toBeNull();
  await userEvent.click(dialog.getByRole('button', { name: 'Add', hidden: true }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(server.changes).toEqual([{ method: 'post', url: 'item-1/suppliers', body: { companyIds: ['supplier-b'] } }]);
});

it('removes a supplier after a question', async () => {
  signIn(true);
  open('/suppliers');
  await userEvent.click(await screen.findByRole('button', { name: 'Remove Bolt' }));
  const question = within(await screen.findByRole('alertdialog', { name: /Remove Bolt/i }));
  expect(question.getByText(/leaves the approved make list/)).toBeTruthy();
  item = { ...item, suppliers: [supplier({})] };
  await userEvent.click(question.getByRole('button', { name: /Remove Supplier/i }));
  await waitFor(() => expect(screen.queryByText('Bolt')).toBeNull());
  expect(server.changes).toEqual([{ method: 'delete', url: 'item-1/suppliers/bolt', body: {} }]);
});

it('offers only Restore for a deleted item, and says when there is no such item', async () => {
  signIn(true);
  item = { ...item, archived: true };
  open('/suppliers');
  expect(await screen.findByRole('button', { name: 'Restore' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Edit|^Delete|Add Supplier/ })).toBeNull();
  expect(screen.queryByRole('switch')).toBeNull();
  cleanup();
  server.detail = () => ({ status: 404, data: { message: 'This item does not exist' } });
  open();
  expect(await screen.findByText(/This item does not exist/i)).toBeTruthy();
});
