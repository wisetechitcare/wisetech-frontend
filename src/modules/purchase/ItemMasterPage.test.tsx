// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, useLocation } from 'react-router-dom';

import ItemMasterPage from './ItemMasterPage';
import { fakeServer, renderWithQueries } from './test-server';

import { ItemType, TaxTreatment } from './item-form';
import type { ItemDetail, ItemRow } from '@/services/purchase';
import { formatCurrencyDecimal } from '@utils/currency';
import { store } from '@redux/store';
import { fetchAuthzCapabilities } from '@redux/slices/authz';
import { DEFAULT_TENANT_PACKS } from '@constants/entitlements';

const io = vi.hoisted(() => vi.fn(() => ({ on: vi.fn(), connect: vi.fn(), disconnect: vi.fn() })));
vi.mock('socket.io-client', () => ({ io }));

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
        <ItemMasterPage />
        <Address />
      </MemoryRouter>
    </Provider>,
  );

const addItem = () => screen.queryByRole('button', { name: 'Add Item' });

let server: ReturnType<typeof fakeServer>;
beforeEach(() => {
  server = fakeServer();
  io.mockClear();
});
afterEach(cleanup);

describe('ItemMasterPage', () => {
  it('opens the Add Item wizard with Write', async () => {
    signIn(true, true);
    open();
    expect(screen.queryByLabelText(/Item Name/)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Add Item' }));
    expect(await screen.findByLabelText(/Item Name/)).toBeTruthy();
  });

  it('shows the page without Add Item when the person only has Read', () => {
    signIn(true, false);
    open();
    expect(screen.getByRole('heading', { name: 'Item Master' })).toBeTruthy();
    expect(addItem()).toBeNull();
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
    expect(screen.queryByRole('heading', { name: 'Item Master' })).toBeNull();
    expect(addItem()).toBeNull();
  });

  it('stays closed when the plan has no PSA, whatever the role says', () => {
    signIn(true, true, false);
    open();
    expect(screen.queryByRole('heading', { name: 'Item Master' })).toBeNull();
    expect(addItem()).toBeNull();
  });

  it('takes Add Item and the open wizard away when Write is revoked', async () => {
    signIn(true, true);
    open();
    await userEvent.click(screen.getByRole('button', { name: 'Add Item' }));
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
    id: 'item-1', version: 1, code: 'MAT-00001', name: 'Copper Cable', type: ItemType.MATERIAL, brand: 'Polycab', size: '4 mm', finish: null,
    category: 'Electrical', subCategory: 'Wires', unit: 'Metre', rate: '1234.50', gstRate: '18', imageId: 'image-1',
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
    for (const text of ['Polycab · 4 mm', 'MAT-00001', 'Electrical', formatCurrencyDecimal('1234.50', 'INR')]) expect(items.getAllByText(text).length).toBeGreaterThan(0);
    const picture = items.getByRole('button', { name: 'View image of Copper Cable' });
    expect(picture.querySelector('img')?.getAttribute('src')).toBe('/api/v1/purchase/images/image-1/thumb');
    expect(items.queryByRole('button', { name: 'View image of Painting' })).toBeNull();
    await userEvent.click(picture);
    const whole = await within(await screen.findByRole('dialog')).findByRole('img', { name: 'Copper Cable' });
    expect(whole.getAttribute('src')).toBe('/api/v1/purchase/images/image-1');
    // It is drawn inside the row, whose click opens the item.
    await userEvent.click(whole);
    expect(path).toBe('/purchase/items');
    await userEvent.keyboard('{Escape}');
    await userEvent.click(items.getAllByText('MAT-00001')[0]);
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
    await userEvent.type(screen.getByPlaceholderText(/Search name/), 'cable');
    await waitFor(() => expect(last()).toMatchObject({ search: 'cable', page: 1 }));
    await userEvent.click(screen.getByRole('button', { name: 'Labour' }));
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
    id: 'item-1', version: 3, archived: false, type: ItemType.MATERIAL, code: 'MAT-00001', category: 'Electrical',
    subCategory: 'Cables & wires', name: 'Copper Cable', brand: 'Polycab', size: '4 mm', finish: null, taxCode: null,
    description: null, unit: 'Metre (m)', purchaseUnit: 'Bag', otherUnits: [{ unit: 'Bag', factor: '90' }],
    taxTreatment: TaxTreatment.TAXABLE, gstRate: '18', rate: '1234.5', trackStock: true, minStock: null, tdsWorkType: null,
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
      expect([!!(await inTable('Edit Copper Cable')), !!(await inTable('Delete Copper Cable'))]).toEqual([write, remove]);
      expect(!!screen.queryByRole('button', { name: 'Deleted' })).toBe(remove);
      cleanup();
    }
  });

  it('edits an item: sends all of it with its version, and what cannot change is locked', async () => {
    signIn(true, true);
    server.items = answer([row()]);
    server.detail = () => ({ status: 200, data: detail() });
    server.similar = () => ({ status: 200, data: [{ ...row() }] });
    open();
    await press('Edit Copper Cable');
    const name = await screen.findByLabelText<HTMLInputElement>(/Item Name/);
    expect(screen.getAllByRole('heading', { name: 'Edit Item' }).length).toBeGreaterThan(0);
    const code = screen.getByLabelText<HTMLInputElement>(/Item Code/);
    expect([code.value, code.disabled]).toEqual(['MAT-00001', true]);
    await waitFor(() => expect(server.similarCalls).toBeGreaterThan(0));
    expect(screen.queryByText(/Similar items/)).toBeNull();
    fireEvent.change(name, { target: { value: 'Copper Wire' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save & Continue' }));
    expect((await screen.findByRole<HTMLInputElement>('combobox', { name: /^Base Unit/ })).disabled).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Save & Continue' }));
    expect((await screen.findAllByText(/Old Traders \(inactive or blacklisted\)/i)).length).toBeGreaterThan(0);
    const listed = server.listCalls.length;
    await save();
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Edit Item' })).toBeNull());
    expect(server.changes).toEqual([{
      method: 'put',
      url: 'item-1',
      body: {
        version: 3, type: 'material', categoryId: 'category-Electrical', subCategory: 'Cables & wires', name: 'Copper Wire',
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
    const brand = await screen.findByLabelText<HTMLInputElement>('Brand');
    await userEvent.type(brand, ' X');
    await save();
    const reload = await screen.findByRole('button', { name: 'Reload' });
    expect(brand.value).toBe('Polycab X');
    server.detail = () => ({ status: 200, data: detail({ version: 4, brand: 'Havells' }) });
    await userEvent.click(reload);
    await waitFor(() => expect(screen.getByLabelText<HTMLInputElement>('Brand').value).toBe('Havells'));
    expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
  });

  it('closes without a save when nothing changed, and does not open a deleted item', async () => {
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

  it('deletes after a question that names the item, which stays open when the server cannot be reached', async () => {
    signIn(true, true, true, true);
    server.items = answer([row()]);
    open();
    await press('Delete Copper Cable');
    const question = await screen.findByRole('alertdialog', { name: /Delete Copper Cable\?/i });
    expect(server.changes).toEqual([]);
    server.change = () => ({ status: 0 });
    const confirm = () => userEvent.click(within(question).getByRole('button', { name: /Delete Item/i }));
    await confirm();
    await waitFor(() => expect(server.changes).toHaveLength(1));
    expect(screen.queryByRole('alertdialog')).toBeTruthy();
    server.change = () => ({ status: 200, data: { id: 'item-1', version: 2 } });
    await confirm();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(server.changes[1]).toEqual({ method: 'post', url: 'item-1/archive', body: { version: 1 } });
  });

  it('lists the deleted items, where the only thing to do is restore one', async () => {
    signIn(true, true, true, true);
    server.items = answer([row()]);
    open();
    await table();
    await userEvent.click(screen.getByRole('button', { name: 'Deleted' }));
    await waitFor(() => expect(last()).toMatchObject({ status: 'archived' }));
    await screen.findAllByRole('button', { name: 'Restore Copper Cable' });
    expect(await inTable('Edit Copper Cable')).toBeNull();
    expect(await inTable('Delete Copper Cable')).toBeNull();
    server.items = answer([]);
    await press('Restore Copper Cable');
    expect(await screen.findByText(/No deleted items/i)).toBeTruthy();
    expect(server.changes).toEqual([{ method: 'post', url: 'item-1/restore', body: { version: 1 } }]);
  });
});
