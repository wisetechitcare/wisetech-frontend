// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import ItemMasterPage from './ItemMasterPage';
import { fakeServer, renderWithQueries, stubPopupAnimations } from './test-server';

import { TAB_PATHS } from '@app/routing/tabPaths';
import { ItemType } from './item-form';
import { TaxTreatmentId } from './tax-settings';
import { SAMPLE_LISTS } from './lists.fixtures';
import type { ItemDetail, ItemRow } from '@/services/purchase';
import { store } from '@redux/store';
import { fetchAuthzCapabilities } from '@redux/slices/authz';
import { DEFAULT_TENANT_PACKS } from '@constants/entitlements';

const io = vi.hoisted(() => vi.fn(() => ({ on: vi.fn(), connect: vi.fn(), disconnect: vi.fn() })));
vi.mock('socket.io-client', () => ({ io }));

beforeAll(stubPopupAnimations);

const signIn = (read: boolean, write: boolean, psa = true, remove = false) =>
  store.dispatch(
    fetchAuthzCapabilities.fulfilled(
      {
        tier: null,
        access: { 'purchase.items': { read, write, delete: remove } },
        keys: [],
        records: {},
        deniedTabs: [],
        packs: { ...DEFAULT_TENANT_PACKS, psa },
      },
      '',
    ),
  );

let address = '';
let path = '';
function Address() {
  ({ search: address, pathname: path } = useLocation());
  return null;
}

const open = (search = '') =>
  renderWithQueries(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/purchase/items${search}`]}>
        <Routes>
          {['', ...TAB_PATHS.items].map((tab) => (
            <Route key={tab} path={`/purchase/items/${tab}`} element={<ItemMasterPage />} />
          ))}
          <Route path="/purchase/items/:itemId" element={null} />
        </Routes>
        <Address />
      </MemoryRouter>
    </Provider>,
  );

const pickFilter = async (name: string) => {
  await userEvent.click(screen.getByRole('button', { name: /^Filters/ }));
  await userEvent.click(await screen.findByRole('menuitemradio', { name }));
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
};
const addItem = () => screen.queryByRole('button', { name: 'Add' });

let server: ReturnType<typeof fakeServer>;
beforeEach(() => {
  server = fakeServer();
  io.mockClear();
});
afterEach(cleanup);

describe('ItemMasterPage', () => {
  it('asks for the type, then opens its form', async () => {
    signIn(true, true);
    open();
    expect(screen.queryByLabelText(/Item Name/)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Service' }));
    expect(await screen.findByLabelText(/Service Name/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Labour' }));
    expect(await screen.findByLabelText(/Work Title/)).toBeTruthy();
  });

  it('shows the page without Add when the person only has Read', () => {
    signIn(true, false);
    open();
    expect(screen.getByRole('tab', { name: 'Products List' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Configure' })).toBeNull();
    expect(addItem()).toBeNull();
  });

  it('has a Configure tab with an address of its own, where the tax settings are changed', async () => {
    signIn(true, true);
    open();
    await waitFor(() => expect(path).toBe('/purchase/items/products-list'));
    await userEvent.click(screen.getByRole('tab', { name: 'Configure' }));
    await waitFor(() => expect(path).toBe('/purchase/items/configure'));
    expect(await screen.findByText('Non-GST')).toBeTruthy();
    expect(screen.queryByText('Exempt')).toBeNull();
    expect(addItem()).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'New GST Rate' }));
    expect(await screen.findByRole('dialog', { name: 'New GST Rate' })).toBeTruthy();
  });

  it.each([
    ['no tax treatments', undefined], ['their ids alone', ['taxable', 'non_gst']],
  ])('opens Configure and the form on an older service, which sends %s', async (_, taxTreatments) => {
    server.lists = () => ({ status: 200, data: { ...SAMPLE_LISTS, taxTreatments, gstRates: ['18'] } });
    signIn(true, true);
    open();
    await userEvent.click(screen.getByRole('tab', { name: 'Configure' }));
    expect(await screen.findByText('Non-GST')).toBeTruthy();
    await userEvent.click(screen.getByRole('tab', { name: 'Products List' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Material' }));
    expect(await screen.findByLabelText(/Item Name/)).toBeTruthy();
  });

  it('listens for live updates with Read, and not without', () => {
    signIn(true, false);
    open();
    expect(io).toHaveBeenCalledTimes(1);
    cleanup();
    io.mockClear();
    signIn(false, false);
    open();
    expect(io).not.toHaveBeenCalled();
  });

  it('shows No access instead of the page without Read', () => {
    signIn(false, false);
    open();
    expect(screen.getByText("You don't have access to Item Master")).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Products List' })).toBeNull();
    expect(addItem()).toBeNull();
  });

  it('stays closed when the plan has no PSA, whatever the role says', () => {
    signIn(true, true, false);
    open();
    expect(screen.queryByRole('tab', { name: 'Products List' })).toBeNull();
    expect(addItem()).toBeNull();
  });

  it('takes Add and the open wizard away when Write is revoked', async () => {
    signIn(true, true);
    open();
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Material' }));
    await screen.findByLabelText(/Item Name/);
    act(() => {
      signIn(true, false);
    });
    expect(addItem()).toBeNull();
    expect(screen.queryByLabelText(/Item Name/)).toBeNull();
  });
});

describe('ItemMasterPage: the list', () => {
  const row = (over: Partial<ItemRow> = {}): ItemRow => ({
    id: 'item-1', version: 1, code: 'EL-0001', name: 'Copper Cable', type: ItemType.MATERIAL, brand: 'Polycab', size: '4 mm', finish: null, modelNumber: null, parentCode: null, createdAt: '2026-12-01T10:00:00Z',
    category: 'Electrical', subCategory: 'Wires', subService: null, unit: 'Metre', rate: '1234.50', gstRate: '18', imageId: 'image-1',
    updatedAt: '2026-12-01T10:00:00Z', ...over,
  });
  const answer = (rows: ItemRow[], total = rows.length) => () => ({ status: 200, data: { rows, total } });
  const last = () => server.listCalls[server.listCalls.length - 1];
  const table = async () => {
    await screen.findAllByText('Copper Cable');
    return within(screen.getByRole('table', { name: 'Items' }));
  };

  it('shows the items with their pictures, and a picture whole when clicked', async () => {
    signIn(true, false);
    server.items = answer([row(), row({ id: 'item-2', name: 'Painting', type: ItemType.SERVICE, rate: null, imageId: null })]);
    open();
    const items = await table();
    for (const text of ['Polycab · 4 mm', 'EL-0001', 'Electrical']) expect(items.getAllByText(text).length).toBeGreaterThan(0);
    expect(items.queryByRole('columnheader', { name: /Rate/ })).toBeNull();
    const picture = items.getByRole('button', { name: 'View image of Copper Cable' });
    expect(picture.querySelector('img')?.getAttribute('src')).toBe('/api/v1/purchase/images/image-1/thumb');
    expect(items.queryByRole('button', { name: 'View image of Painting' })).toBeNull();
    await userEvent.click(picture);
    const whole = await within(await screen.findByRole('dialog')).findByRole('img', { name: 'Copper Cable' });
    expect(whole.getAttribute('src')).toBe('/api/v1/purchase/images/image-1');
    // It is drawn inside the row, whose click opens the item.
    await userEvent.click(whole);
    expect(path).toBe('/purchase/items/products-list');
    await userEvent.keyboard('{Escape}');
    await userEvent.click(items.getAllByText('EL-0001')[0]);
    expect(path).toBe('/purchase/items/item-1');
  });

  it('falls back to an icon when a picture does not load', async () => {
    signIn(true, false);
    server.items = answer([row()]);
    open();
    const items = await table();
    fireEvent.error(items.getByRole('button', { name: /View image/ }).querySelector('img')!);
    expect(items.queryByRole('button', { name: /View image/ })).toBeNull();
  });

  it('searches, filters and sorts on the server, from page 1, and keeps it all in the address', async () => {
    signIn(true, false);
    server.items = answer([row()], 60);
    open('?page=2');
    await table();
    expect(last()).toMatchObject({ search: '', page: 2, pageSize: 25, sort: 'updatedAt', order: 'desc' });
    await userEvent.type(screen.getByPlaceholderText(/Search code/), 'cable');
    await waitFor(() => expect(last()).toMatchObject({ search: 'cable', page: 1 }));
    await pickFilter('Labour');
    await waitFor(() => expect(last()).toMatchObject({ search: 'cable', type: 'labour', page: 1 }));
    await userEvent.click(within(screen.getByRole('table', { name: 'Items' })).getByRole('button', { name: /^Item/ }));
    await waitFor(() => expect(last()).toMatchObject({ sort: 'name', order: 'asc' }));
    expect(Object.fromEntries(new URLSearchParams(address))).toEqual({ search: 'cable', type: 'labour', sort: 'name', order: 'asc' });
  });

  it('ignores nonsense in the address, and steps back from a page past the end', async () => {
    signIn(true, false);
    server.items = ({ params }) => ({ status: 200, data: { rows: params.page > 2 ? [] : [row()], total: 30 } });
    open('?page=9&pageSize=7&sort=x&order=y&type=z');
    await table();
    expect(server.listCalls[0]).toMatchObject({ page: 9, pageSize: 25, sort: 'updatedAt', order: 'desc' });
    expect(server.listCalls[0].type).toBeUndefined();
    expect(last()).toMatchObject({ page: 2 });
  });

  it('tells no items, no match and a failure apart', async () => {
    signIn(true, false);
    open();
    expect(await screen.findByText(/no items yet/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Add Your First Item/ })).toBeNull();
    cleanup();
    signIn(true, true);
    open();
    expect(await screen.findByRole('button', { name: /Add Your First Item/ })).toBeTruthy();
    cleanup();
    open('?type=labour');
    expect(await screen.findByText(/No labour items/i)).toBeTruthy();
    cleanup();
    open('?search=zzz');
    expect(await screen.findByText(/nothing matches/i)).toBeTruthy();
    cleanup();
    server.items = () => ({ status: 503 });
    open();
    const retry = await screen.findByRole('button', { name: 'Retry' });
    server.items = answer([row()]);
    await userEvent.click(retry);
    await table();
  });

  const detail = (over: Partial<ItemDetail> = {}): ItemDetail => ({
    id: 'item-1', version: 3, archived: false, type: ItemType.MATERIAL, code: 'EL-0001', category: 'Electrical',
    categoryId: 'category-Electrical', subCategoryId: 'category-Cables & wires', subCategory: 'Cables & wires',
    subServiceId: null, subService: null, name: 'Copper Cable', brand: 'Polycab', size: '4 mm', finish: null, modelNumber: null, parent: null, variants: [], taxCode: null,
    description: null, unit: 'Metre (m)', purchaseUnit: 'Bag', otherUnits: [{ unit: 'Bag', factor: '90' }],
    taxTreatment: TaxTreatmentId.TAXABLE, gstRate: '18', rate: '1234.5', trackStock: true, minStock: null, tdsWorkType: null,
    barcode: null, imageId: 'image-1', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z',
    suppliers: [{ id: 'old', name: 'Old Traders', preferred: true, approved: false, contact: null, partCode: null, leadTimeDays: 7, minOrderQty: null, usable: false }],
    ...over,
  });
  const inTable = async (name: string) => (await table()).queryByRole('button', { name });
  const press = async (name: string) => userEvent.click((await inTable(name))!);
  const save = () => userEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

  it('shows each person only the buttons they may use', async () => {
    server.items = answer([row()]);
    for (const [write, remove] of [[false, false], [true, false], [true, true]]) {
      signIn(true, write, true, remove);
      open();
      expect([!!(await inTable('Edit Copper Cable')), !!(await inTable('Archive Copper Cable'))]).toEqual([write, remove]);
      expect(!!screen.queryByRole('button', { name: 'Archive' })).toBe(remove);
      cleanup();
    }
  });

  it('offers a label for a material to everyone who sees it, and shows the label without opening the item', async () => {
    server.items = answer([row(), row({ id: 'item-2', name: 'Site Survey', type: ItemType.SERVICE })]);
    signIn(true, false);
    open();
    expect(await inTable('More options for Site Survey')).toBeNull();
    await press('More options for Copper Cable');
    expect((await screen.findAllByRole('menuitem')).map((option) => option.textContent?.trim())).toEqual(['View QR Code', 'Download', 'Share']);
    await userEvent.click(screen.getByRole('menuitem', { name: 'View QR Code' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'QR Code' }));
    expect(dialog.getByRole('img', { name: /QR code of Copper Cable/ })).toBeTruthy();
    await userEvent.click(dialog.getByRole('img'));
    expect(screen.getByRole('dialog', { name: 'QR Code' })).toBeTruthy();
  });

  it('edits an item: sends all of it with its version, and what cannot change is locked', async () => {
    signIn(true, true);
    server.items = answer([row()]);
    server.detail = () => ({ status: 200, data: detail() });
    server.similar = () => ({ status: 200, data: [{ ...row() }] });
    open();
    await press('Edit Copper Cable');
    const name = await screen.findByLabelText<HTMLInputElement>(/Item Name/);
    expect(screen.getAllByRole('heading', { name: 'Edit Material Item' }).length).toBeGreaterThan(0);
    expect(screen.queryByLabelText(/Item Code/)).toBeNull();
    expect(screen.getAllByRole('img', { name: /QR code of Copper Cable/ }).length).toBeGreaterThan(0);
    await waitFor(() => expect(server.similarCalls).toBeGreaterThan(0));
    expect(screen.queryByText(/Similar items/)).toBeNull();
    fireEvent.change(name, { target: { value: 'Copper Wire' } });
    expect(screen.getByRole<HTMLInputElement>('combobox', { name: /^Base Unit/ }).disabled).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Save & Continue' }));
    await screen.findByLabelText(/HSN Code/);
    const listed = server.listCalls.length;
    await save();
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Edit Material Item' })).toBeNull());
    expect(server.changes).toEqual([{
      method: 'put',
      url: 'item-1',
      body: {
        version: 3, type: 'material', categoryId: 'category-Electrical', subCategoryId: 'category-Cables & wires', name: 'Copper Wire',
        brand: 'Polycab', size: '4 mm', unitId: 'unit-Metre (m)', purchaseUnitId: 'unit-Bag',
        otherUnits: [{ unitId: 'unit-Bag', factor: '90' }], taxTreatment: 'taxable', gstRate: '18', rate: '1234.5',
        trackStock: true, imageId: 'image-1', suppliers: [{ id: 'old', preferred: true, leadTimeDays: 7 }],
      },
    }]);
    await waitFor(() => expect(server.listCalls.length).toBeGreaterThan(listed));
  });

  it('keeps what was typed when someone else changed the item, and Reload shows theirs', async () => {
    signIn(true, true);
    server.items = answer([row()]);
    server.detail = () => ({ status: 200, data: detail() });
    server.change = () => ({ status: 409, data: { field: 'version', message: 'Someone else changed this item' } });
    open();
    await press('Edit Copper Cable');
    const model = await screen.findByLabelText<HTMLInputElement>(/Model Number/);
    await userEvent.type(model, '7408');
    await save();
    const reload = await screen.findByRole('button', { name: 'Reload' });
    expect(model.value).toBe('7408');
    server.detail = () => ({ status: 200, data: detail({ version: 4, modelNumber: '8544' }) });
    await userEvent.click(reload);
    await waitFor(() => expect(screen.getByLabelText<HTMLInputElement>(/Model Number/).value).toBe('8544'));
    expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
  });

  it('closes without a save when nothing changed, and does not open an archived item', async () => {
    signIn(true, true);
    server.items = answer([row()]);
    server.detail = () => ({ status: 200, data: detail() });
    open();
    await press('Edit Copper Cable');
    await screen.findByLabelText(/Item Name/);
    await save();
    await waitFor(() => expect(screen.queryByLabelText(/Item Name/)).toBeNull());
    expect(server.changes).toEqual([]);
    const listed = server.listCalls.length;
    server.detail = () => ({ status: 200, data: detail({ archived: true }) });
    await press('Edit Copper Cable');
    await waitFor(() => expect(server.listCalls.length).toBeGreaterThan(listed));
    expect(screen.queryByLabelText(/Item Name/)).toBeNull();
  });

  it('archives after a question that names the item, which stays open when the server cannot be reached', async () => {
    signIn(true, true, true, true);
    server.items = answer([row()]);
    open();
    await press('Archive Copper Cable');
    const question = await screen.findByRole('alertdialog', { name: /Archive Copper Cable\?/i });
    expect(server.changes).toEqual([]);
    server.change = () => ({ status: 0 });
    const confirm = () => userEvent.click(within(question).getByRole('button', { name: /^Archive$/i }));
    await confirm();
    await waitFor(() => expect(server.changes).toHaveLength(1));
    expect(screen.queryByRole('alertdialog')).toBeTruthy();
    server.change = () => ({ status: 200, data: { id: 'item-1', version: 2 } });
    await confirm();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(server.changes[1]).toEqual({ method: 'post', url: 'item-1/archive', body: { version: 1 } });
  });

  it('opens every archived item with the Archive button, where the only thing to do is restore one', async () => {
    signIn(true, true, true, true);
    server.items = answer([row()]);
    open();
    await table();
    await pickFilter('Labour');
    await userEvent.click(screen.getByRole('button', { name: 'Archive' }));
    await waitFor(() => expect(last()).toMatchObject({ status: 'archived' }));
    expect(last()?.type).toBeUndefined();
    expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();
    await screen.findAllByRole('button', { name: 'Restore Copper Cable' });
    expect(await inTable('Edit Copper Cable')).toBeNull();
    expect(await inTable('Archive Copper Cable')).toBeNull();
    server.items = answer([]);
    await press('Restore Copper Cable');
    expect(await screen.findByText(/No archived items/i)).toBeTruthy();
    expect(server.changes).toEqual([{ method: 'post', url: 'item-1/restore', body: { version: 1 } }]);
    await userEvent.click(screen.getByRole('button', { name: 'Back to Items' }));
    await waitFor(() => expect(last()?.status).toBeUndefined());
    expect(await screen.findByRole('button', { name: 'Archive' })).toBeTruthy();
  });
});
