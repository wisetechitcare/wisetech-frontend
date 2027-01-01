// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios, { type AxiosAdapter } from 'axios';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import ItemDetailPage from './ItemDetailPage';
import { SUPPLIERS, fakeServer, renderWithQueries, stubPopupAnimations } from './test-server';

import { ItemType } from './item-form';
import { TaxTreatmentId } from './tax-settings';
import type { ItemDetail, ItemSupplier } from '@/services/purchase';
import { store } from '@redux/store';
import { fetchAuthzCapabilities } from '@redux/slices/authz';
import { DEFAULT_TENANT_PACKS } from '@constants/entitlements';

vi.mock('socket.io-client', () => ({ io: () => ({ on: vi.fn(), connect: vi.fn(), disconnect: vi.fn() }) }));

beforeAll(stubPopupAnimations);

const signIn = (write: boolean, companies = false) =>
  store.dispatch(
    fetchAuthzCapabilities.fulfilled(
      {
        tier: null, access: { 'purchase.items': { read: true, write, delete: write }, 'crm.companies': { read: companies, write: false } }, keys: [], records: {}, deniedTabs: [],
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
    id: 'item-1', version: 1, archived: false, type: ItemType.MATERIAL, code: 'EL-0001', categoryId: 'old', subCategoryId: 'old-sub', subServiceId: null, subService: null, category: 'Electrical', subCategory: 'Wires',
    name: 'Copper Cable', brand: 'Polycab', size: '4 mm', finish: null, modelNumber: null, parent: null, variants: [], taxCode: '8544', description: 'Fire resistant', unit: 'Metre (m)',
    purchaseUnit: 'Roll', otherUnits: [{ unit: 'Roll', factor: '90' }], taxTreatment: TaxTreatmentId.TAXABLE, gstRate: '18', rate: '1234.5',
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
  for (const text of ['Polycab', '4 mm', 'Wires', '890', '8544', '18%', 'Fire resistant']) {
    expect(screen.getAllByText(text)[0]).toBeTruthy();
  }
  expect(screen.queryByRole('button', { name: /^Edit|^Archive/ })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(place).toBe('/purchase/items?search=cable');
});

it('lists the suppliers with their details, and says which are approved; Read alone changes nothing', async () => {
  signIn(false);
  open('/suppliers');
  await screen.findByRole('table', { name: 'Suppliers' });
  for (const text of ['Acme', 'Bolt', 'Dealer', '9800000001', 'a@acme.test', 'Pune, Maharashtra', '27AAA']) expect(table('Suppliers').getByText(text)).toBeTruthy();
  expect(rowOf('Bolt').getByText('Approved')).toBeTruthy();
  expect(rowOf('Acme').getByText('Not approved')).toBeTruthy();
  expect(screen.queryByRole('switch')).toBeNull();
  expect(screen.queryByRole('button', { name: /Add Supplier|Remove/ })).toBeNull();
});

it('opens the company of a supplier, for someone who may see companies', async () => {
  signIn(false);
  open('/suppliers');
  await screen.findByRole('table', { name: 'Suppliers' });
  expect(table('Suppliers').queryByRole('link', { name: 'Acme' })).toBeNull();
  cleanup();
  signIn(false, true);
  open('/suppliers');
  await screen.findByRole('table', { name: 'Suppliers' });
  await userEvent.click(table('Suppliers').getByRole('link', { name: 'Acme' }));
  expect(place).toBe('/companies/acme/products');
});

it('keeps the approved suppliers on top however they are sorted, and filters by approval', async () => {
  signIn(false);
  const approved = { approved: true };
  item = { ...item, suppliers: [supplier({}), supplier({ id: 'cord', name: 'Cord' }), supplier({ id: 'bolt', name: 'Bolt', ...approved }), supplier({ id: 'duct', name: 'Duct', ...approved })] };
  open('/suppliers');
  await screen.findByRole('table', { name: 'Suppliers' });
  const names = () => table('Suppliers').getAllByText(/^(Acme|Bolt|Cord|Duct)$/).map((name) => name.textContent);
  const sort = () => userEvent.click(table('Suppliers').getByRole('button', { name: 'Company' }));
  expect(names()).toEqual(['Bolt', 'Duct', 'Acme', 'Cord']);
  await sort();
  expect(names()).toEqual(['Bolt', 'Duct', 'Acme', 'Cord']);
  await sort();
  expect(names()).toEqual(['Duct', 'Bolt', 'Cord', 'Acme']);
  await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
  await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Not approved' }));
  expect(names()).toEqual(['Cord', 'Acme']);
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  await userEvent.click(screen.getByRole('button', { name: 'Clear Filters' }));
  expect(names()).toEqual(['Duct', 'Bolt', 'Cord', 'Acme']);
  expect(screen.queryByRole('button', { name: 'Clear Filters' })).toBeNull();
});

it('puts a supplier on the make list with its switch', async () => {
  signIn(true);
  open('/suppliers');
  await screen.findByRole('table', { name: 'Suppliers' });
  item = { ...item, suppliers: item.suppliers.map((row) => ({ ...row, approved: true })) };
  await userEvent.click(rowOf('Acme').getByRole('switch'));
  await waitFor(() => expect(rowOf('Acme').getByText('Approved')).toBeTruthy());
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

it('offers the companies linked to the item\'s category, or all of them when asked or when none is linked', async () => {
  signIn(true);
  item = { ...item, suppliers: [] };
  const asked: unknown[] = [];
  server.suppliers = ({ params }) => {
    asked.push(params.categoryIds);
    const [a, b] = SUPPLIERS;
    return { status: 200, data: params.categoryIds ? { rows: [a], categoryId: 'old' } : [a, b] };
  };
  open('/suppliers');
  await userEvent.click(await screen.findByRole('button', { name: 'Add Supplier' }));
  const only = await screen.findByRole('checkbox', { name: /^only companies linked to electrical$/i });
  expect(asked).toEqual(['old-sub,old']);
  const companies = () => screen.getByRole('combobox', { name: /Companies/ });
  await userEvent.click(companies());
  expect(await screen.findByRole('option', { name: 'Supplier A' })).toBeTruthy();
  expect(screen.queryByRole('option', { name: 'Supplier B' })).toBeNull();
  await userEvent.keyboard('{Escape}');
  await userEvent.click(only);
  await waitFor(() => expect(asked).toEqual(['old-sub,old', undefined]));
  await userEvent.click(companies());
  expect(await screen.findByRole('option', { name: 'Supplier B' })).toBeTruthy();
  cleanup();

  server.suppliers = () => ({ status: 200, data: { rows: SUPPLIERS, categoryId: null } });
  open('/suppliers');
  await userEvent.click(await screen.findByRole('button', { name: 'Add Supplier' }));
  expect(await screen.findByText('No company is linked to Wires or Electrical yet, so all are shown.')).toBeTruthy();
  expect(screen.queryByRole('checkbox', { name: /only companies/i })).toBeNull();
});

it('removes a supplier after a question', async () => {
  signIn(true);
  open('/suppliers');
  await screen.findByRole('table', { name: 'Suppliers' });
  await userEvent.click(rowOf('Bolt').getByRole('button', { name: 'Remove Bolt' }));
  const question = within(await screen.findByRole('alertdialog', { name: /Remove Bolt/i }));
  expect(question.getByText(/leaves the approved make list/)).toBeTruthy();
  item = { ...item, suppliers: [supplier({})] };
  await userEvent.click(question.getByRole('button', { name: /Remove Supplier/i }));
  await waitFor(() => expect(screen.queryByText('Bolt')).toBeNull());
  expect(server.changes).toEqual([{ method: 'delete', url: 'item-1/suppliers/bolt', body: {} }]);
});

it('offers only Restore for an archived item, and says when there is no such item', async () => {
  signIn(true);
  item = { ...item, archived: true };
  open('/suppliers');
  expect(await screen.findByRole('button', { name: 'Restore Copper Cable' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Edit|^Archive|Add Supplier/ })).toBeNull();
  expect(screen.queryByRole('switch')).toBeNull();
  cleanup();
  server.detail = () => ({ status: 404, data: { message: 'This item does not exist' } });
  open();
  expect(await screen.findByText(/This item does not exist/i)).toBeTruthy();
});

it('lists the variants of an item and adds one; a variant links to its main item instead', async () => {
  signIn(true);
  const variants = [{ id: 'item-2', code: 'EL-0001-A', name: 'Copper Cable 6', modelNumber: null, size: '6 mm', archived: true }];
  item = { ...item, variants };
  open('/variants');
  const row = within((await screen.findByText('EL-0001-A')).closest('tr')!);
  for (const text of ['Copper Cable 6', '6 mm', 'Archived']) expect(row.getByText(text)).toBeTruthy();
  await userEvent.click(screen.getAllByRole('button', { name: 'Add Variant' })[0]);
  expect((await screen.findByLabelText<HTMLInputElement>(/^Item Name/)).value).toBe('');
  expect(screen.getByLabelText<HTMLInputElement>(/^Category/).value).toBe('Electrical');
  // Not its main item's.
  expect(screen.getByLabelText<HTMLInputElement>('QR Code').value).toBe('Automatic');
  cleanup();
  item = { ...item, variants: [], parent: { id: 'item-9', code: 'EL-0009', name: 'Main Cable' } };
  open();
  expect(await screen.findByRole('link', { name: /EL-0009/ })).toBeTruthy();
  expect(screen.queryByText('Variants')).toBeNull();
});

it("shows the item's own catalogues with the company component; only a writer uploads", async () => {
  const calls: string[] = [];
  const catalogue = {
    id: 'cat-1', name: 'Cables 2026', kind: 'image', fileName: 'cables.png', sizeBytes: 10, originalBytes: 10, pageCount: 1,
    uploadedByName: null, createdAt: '2026-12-01T10:00:00Z', url: 'about:blank', downloadUrl: 'about:blank', previewUrls: [], previewCount: 0,
  };
  const adapter: AxiosAdapter = async (config) => {
    calls.push(`${config.method} ${config.url}`);
    return { status: 200, data: { catalogues: [catalogue] }, config, headers: {}, statusText: '' };
  };
  const real = axios.defaults.adapter;
  axios.defaults.adapter = adapter;
  try {
    signIn(false);
    open('/catalogue');
    expect(await screen.findByText('Cables 2026')).toBeTruthy();
    expect(calls).toEqual(['get /api/v1/purchase/items/item-1/catalogues']);
    expect(screen.queryByRole('button', { name: 'Upload Catalogue' })).toBeNull();
    cleanup();
    signIn(true);
    open('/catalogue');
    await userEvent.click(await screen.findByRole('button', { name: 'Upload Catalogue' }));
    expect(await screen.findByText('Upload catalogues')).toBeTruthy();
  } finally {
    axios.defaults.adapter = real;
  }
});
