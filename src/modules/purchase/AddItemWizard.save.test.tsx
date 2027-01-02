// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import AddItemWizard, { type AddItemWizardProps } from './AddItemWizard';
import { ItemType } from './item-form';
import { SAMPLE_LISTS } from './lists.fixtures';
import { SUPPLIERS, fakeServer, renderWithQueries, type Reply } from './test-server';

import { toast } from '@/ds/ui/sonner';

const session = vi.hoisted(() => ({ end: vi.fn() }));
vi.mock('@/app/modules/auth/core/AuthHelpers', async (original) => ({
  ...(await original<object>()),
  getAuth: () => ({}),
  endSessionAndRedirect: session.end,
}));
vi.mock('@/ds/ui/sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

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

let server: ReturnType<typeof fakeServer>;
beforeEach(() => {
  server = fakeServer();
  vi.clearAllMocks();
});
afterEach(cleanup);

const filled = { category: 'Electrical', name: 'Cable', unit: 'Metre (m)', gstRate: '18' };
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const input = (label: RegExp) => screen.getByLabelText(label) as HTMLInputElement;
const open = async (props: Partial<AddItemWizardProps> = {}) => {
  renderWithQueries(<AddItemWizard show onClose={vi.fn()} initialValues={filled} {...props} />);
  await waitFor(() => expect(input(/^Category/).disabled).toBe(false));
};
const toLast = () => click('Save & Continue');
/** The step that a service has after the units. */
const openVendors = async (over: AddItemWizardProps['initialValues'] = {}) => {
  renderWithQueries(
    <AddItemWizard show onClose={vi.fn()} initialValues={{ ...filled, type: ItemType.SERVICE, category: 'Electrical', unit: 'Job', ...over }} />,
  );
  await waitFor(() => expect(input(/^Category/).disabled).toBe(false));
  await click('Save & Continue');
  await click('Save & Continue');
};
const chooseSuppliers = async (...names: string[]) => {
  await userEvent.click(screen.getByRole('combobox', { name: /Vendors/ }));
  for (const name of names) await userEvent.click(await screen.findByRole('option', { name }));
  await userEvent.keyboard('{Escape}');
};
const save = async (times = 1, button = 'Add Item') => {
  await click(button);
  await waitFor(() => expect(server.saves).toHaveLength(times));
};
const fail = (reply: Reply) => {
  server.save = () => reply;
};
const succeed = () => {
  server.save = () => ({ status: 201, data: { id: 'item-1', code: 'MAT-00007' } });
};
const invalid = (path: string, message: string): Reply => ({
  status: 422,
  data: { validationError: [{ path, message }] },
});

describe('pick lists', () => {
  it('disables the selects while loading', async () => {
    server.lists = () => new Promise(() => {});
    renderWithQueries(<AddItemWizard show onClose={vi.fn()} />);
    expect(input(/^Category/).disabled).toBe(true);
  });

  it('offers Retry when the lists fail', async () => {
    server.lists = () => ({ status: 503 });
    renderWithQueries(<AddItemWizard show onClose={vi.fn()} initialValues={filled} />);
    const retry = await screen.findByRole('button', { name: 'Retry' });
    server.lists = () => ({ status: 200, data: SAMPLE_LISTS });
    await userEvent.click(retry);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull());
    expect(input(/^Category/).disabled).toBe(false);
  });
});

describe('saving', () => {
  it('closes and shows the new code', async () => {
    succeed();
    const onClose = vi.fn();
    await open({ onClose });
    await toLast();
    await save();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith('Item saved as MAT-00007');
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('goes to the step and field a 422 names', async () => {
    fail(invalid('name', 'Not that name'));
    await open();
    await toLast();
    await save();
    expect(await screen.findByText('Not that name')).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(input(/Item Name/)));
  });

  it('keeps a server error until that field changes', async () => {
    fail(invalid('name', 'Not that name'));
    await open();
    await toLast();
    await save();
    await screen.findByText('Not that name');
    await userEvent.type(input(/^Model Number/), 'X1');
    expect(screen.getByText('Not that name')).toBeTruthy();
    await userEvent.type(input(/Item Name/), ' 2');
    await waitFor(() => expect(screen.queryByText('Not that name')).toBeNull());
  });

  it('shows a 409 on its field', async () => {
    fail({ status: 409, data: { field: 'name', message: 'An item with this name already exists' } });
    await open();
    await toLast();
    await save();
    expect(await screen.findByText('An item with this name already exists')).toBeTruthy();
    expect(input(/Item Name/).getAttribute('aria-invalid')).toBe('true');
  });

  it('maps supplierDetails.N to the supplier that was sent in that position', async () => {
    fail(invalid('supplierDetails.1', 'This supplier is inactive or blacklisted'));
    await openVendors();
    await chooseSuppliers('Supplier A', 'Supplier B');
    await save(1, 'Add Service');
    expect(await screen.findByText('Supplier B: This supplier is inactive or blacklisted')).toBeTruthy();
  });

  it.each(['somethingElse', 'otherUnits.0.unit', 'supplierDetails.0'])('shows a problem with %s, which is not on screen, as a message', async (path) => {
    fail(invalid(path, 'Unexpected rule'));
    await open();
    await toLast();
    await save();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Unexpected rule'));
  });

  it.each([
    ['503', { status: 503, data: { statusCode: 503 } }, /unavailable/],
    ['a network error', { status: 0 }, /reach the server/],
    ['429', { status: 429, data: { statusCode: 429 } }, /Too many/],
    ['403', { status: 403, data: { statusCode: 403 } }, /permission/],
  ])('on %s says so, keeps the values and reuses the key', async (_, reply, message) => {
    fail(reply);
    const onClose = vi.fn();
    await open({ onClose });
    await toLast();
    await userEvent.type(input(/HSN Code/), '8544');
    await save();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(message)));
    expect(input(/HSN Code/).value).toBe('8544');
    expect(onClose).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();

    succeed();
    await save(2);
    expect(server.saves[1]).toEqual(server.saves[0]);
    expect(server.saves[0].key).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('uses a new key for the next item', async () => {
    await open();
    await toLast();
    await click('Save and Add Another');
    await userEvent.type(await screen.findByLabelText(/Item Name/), 'Pipe');
    await userEvent.click(screen.getByLabelText(/Base Unit/));
    await userEvent.click(await screen.findByRole('option', { name: 'Metre (m)' }));
    await click('Save & Continue');
    await userEvent.click(await screen.findByLabelText(/GST Rate/));
    await userEvent.click(await screen.findByRole('option', { name: '18%' }));
    await save(2);
    expect(server.saves[1].key).not.toBe(server.saves[0].key);
  });

  it('says the item may already be saved when the key was used, and takes a new key', async () => {
    fail(invalid('idempotencyKey', 'This key was already used for a different item'));
    await open();
    await toLast();
    await save();
    expect((await screen.findByRole('alert')).textContent).toMatch(/may already be saved.*similar items.*under the name/i);
    expect(toast.error).not.toHaveBeenCalled();
    succeed();
    await save(2);
    expect(server.saves[1].key).not.toBe(server.saves[0].key);
  });

  it('leaves an expired session to the app sign-out, with no toast', async () => {
    fail({ status: 401, data: { statusCode: 401, message: 'Unauthorized' } });
    const onClose = vi.fn();
    await open({ onClose });
    await toLast();
    await save();
    await waitFor(() => expect(session.end).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('while a save is in flight', () => {
  const hold = () => {
    let release: () => void = () => {};
    server.save = () => new Promise((resolve) => {
      release = () => resolve({ status: 201, data: { id: 'item-1', code: 'MAT-00001' } });
    });
    return () => release();
  };

  it('cannot be closed, moved between steps or edited', async () => {
    const release = hold();
    const onClose = vi.fn();
    await open({ onClose });
    await toLast();
    await save();

    expect((screen.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement).disabled).toBe(true);
    await click('Close Add Material Item');
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    expect((screen.getByRole('button', { name: /^Step Item/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(input(/HSN Code/).closest('[inert]')).not.toBeNull();

    release();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('can be used again once the save has failed', async () => {
    fail({ status: 503 });
    const onClose = vi.fn();
    await open({ onClose });
    await toLast();
    await save();
    await waitFor(() => expect(input(/HSN Code/).closest('[inert]')).toBeNull());
    await click('Cancel');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('the similar-items hint after a save', () => {
  const tray = { id: '1', name: 'Cable tray', brand: null, size: null, finish: null, code: 'MAT-00002' };

  it.each([
    ['the key was used', invalid('idempotencyKey', 'used'), 'Add Item'],
    ['the item was saved', { status: 201, data: { code: 'MAT-00002' } }, 'Save and Add Another'],
  ])('is read again when %s', async (_, reply, button) => {
    fail(reply);
    await open();
    await waitFor(() => expect(server.similarCalls).toBe(1));
    server.similar = () => ({ status: 200, data: [tray] });
    await toLast();
    await click(button);
    await waitFor(() => expect(server.saves).toHaveLength(1));
    // After "already saved" the wizard is still on the last step; the name is a step back.
    if (button === 'Add Item') await click('Back');
    if (button !== 'Add Item') await userEvent.type(await screen.findByLabelText(/Item Name/), 'Cable');
    expect(await screen.findByText('Cable tray (MAT-00002)')).toBeTruthy();
  });
});

describe('suppliers and similar items', () => {
  it('says it is searching during the pause before the search', async () => {
    server.suppliers = () => ({ status: 200, data: [] });
    await openVendors();
    await waitFor(() => expect(server.searches).toEqual(['']));
    await userEvent.type(screen.getByRole('combobox', { name: /Vendors/ }), 'Ac');
    expect(screen.getByText('Searching…')).toBeTruthy();
    expect(server.searches).toEqual(['']);
  });

  it('says when the supplier limit is reached', async () => {
    const supplierDetails = Array.from({ length: 50 }, (_, index) =>
      ({ supplierId: `id-${index}`, name: `Vendor ${index}`, partCode: '', leadTimeDays: '', minOrderQty: '' }));
    await openVendors({ suppliers: supplierDetails.map((row) => row.supplierId), supplierDetails });
    expect(screen.getByText('You can add up to 50 vendors / agencies')).toBeTruthy();
    await chooseSuppliers('Supplier A');
    expect(screen.queryByLabelText('Supplier A')).toBeNull();
    expect(screen.getByText('You can add up to 50 vendors / agencies')).toBeTruthy();
  });

  it('searches the server once typing stops', async () => {
    await openVendors();
    await userEvent.type(screen.getByRole('combobox', { name: /Vendors/ }), 'Acme');
    await waitFor(() => expect(server.searches.at(-1)).toBe('Acme'));
    expect(server.searches).toEqual(['', 'Acme']);
  });

  it('asks for the companies of the chosen category', async () => {
    const asked: unknown[] = [];
    server.suppliers = ({ params }) => {
      asked.push(params.categoryIds);
      return { status: 200, data: { rows: SUPPLIERS, categoryId: 'category-Electrical' } };
    };
    await openVendors();
    expect(await screen.findByRole('checkbox', { name: /^only companies linked to electrical$/i })).toBeTruthy();
    expect(asked.at(-1)).toMatch(/category-Electrical$/);
  });

  it('keeps a chosen supplier when a later search does not return it', async () => {
    await openVendors();
    await chooseSuppliers('Supplier A');
    server.suppliers = () => ({ status: 200, data: [] });
    await userEvent.type(screen.getByRole('combobox', { name: /Vendors/ }), 'zzz');
    await waitFor(() => expect(server.searches.at(-1)).toBe('zzz'));
    await userEvent.keyboard('{Escape}');
    await save(1, 'Add Service');
    expect(server.saves[0].body.suppliers).toEqual([{ id: 'supplier-a', preferred: true }]);
  });

  it('says why when the supplier search is refused', async () => {
    server.suppliers = () => ({ status: 429, data: { statusCode: 429 } });
    await openVendors();
    expect(await screen.findByText(/Too many searches/)).toBeTruthy();
  });

  it('lists similar items under the name', async () => {
    server.similar = () => ({
      status: 200,
      data: [{ id: '1', name: 'Cable tray', brand: 'Acme', size: null, finish: null, code: 'MAT-00002' }],
    });
    await open();
    expect(await screen.findByText('Cable tray · Acme (MAT-00002)')).toBeTruthy();
  });
});
