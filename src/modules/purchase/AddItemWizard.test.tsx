// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import AddItemWizard, { type AddItemWizardProps } from './AddItemWizard';
import { ItemType } from './item-form';
import { fakeServer, renderWithQueries } from './test-server';
import { getCurrencySymbol } from '@utils/currency';

beforeAll(() => {
  // jsdom lacks what the kit Select's popup uses to animate (same stand-ins as AddEditIncrementDialog.test).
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
});
afterEach(cleanup);

/** Waits for the lists, which every field that picks from them needs. */
const open = async (props: Partial<AddItemWizardProps> = {}) => {
  renderWithQueries(<AddItemWizard show onClose={vi.fn()} {...props} />);
  await waitFor(() => expect((screen.getByLabelText(/^(Category|Trade)/) as HTMLInputElement).disabled).toBe(false));
};
const sent = async () => {
  await waitFor(() => expect(server.saves).toHaveLength(1));
  return server.saves[0].body;
};
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const chooseType = async (name: string) => {
  await userEvent.click(screen.getByLabelText(/^Type/));
  await userEvent.click(await screen.findByRole('option', { name }));
};
const valueOf = (label: RegExp) => (screen.getByLabelText(label) as HTMLInputElement).value;

describe('AddItemWizard: details step', () => {
  it('blocks Next and shows the errors', async () => {
    await open();
    await click('Save & Continue');
    expect(await screen.findByText('Enter an item name')).toBeTruthy();
    expect(screen.getByText('Choose a category')).toBeTruthy();
  });

  it('relabels by type and keeps the typed name', async () => {
    await open();
    await userEvent.type(screen.getByLabelText(/Item Name/), 'Cable');
    await chooseType('Labour');
    expect(valueOf(/Work Title/)).toBe('Cable');
    expect(screen.queryByText('Sub-Category')).toBeNull();
  });

  it('drops a category and unit the new type does not have, and their errors', async () => {
    await open({ initialValues: { category: 'Electrical', name: 'Cable', unit: 'Kilogram (kg)', gstRate: '18', taxCode: '85' } });
    await click('Save & Continue');
    expect(await screen.findByText(/HSN must be/)).toBeTruthy();
    await chooseType('Labour');
    expect(valueOf(/^Trade/)).toBe('');
    expect(valueOf(/^SAC/)).toBe('');
    expect(screen.queryByText(/must be 6 digits/)).toBeNull();
    await userEvent.click(screen.getByLabelText(/^Trade/));
    await userEvent.click(await screen.findByRole('option', { name: 'Electrician' }));
    await click('Save & Continue');
    expect((await screen.findByLabelText(/Pay Basis/) as HTMLInputElement).value).toBe('');
  });

  it('clears the sub-category when the category changes', async () => {
    await open({ initialValues: { category: 'Electrical', subCategory: 'Cables & wires' } });
    await userEvent.click(screen.getByLabelText(/^Category/));
    await userEvent.click(await screen.findByRole('option', { name: 'Plumbing' }));
    expect(screen.queryByDisplayValue('Cables & wires')).toBeNull();
  });

  it('closes at once when untouched', async () => {
    const onClose = vi.fn();
    await open({ onClose });
    await click('Cancel');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('asks before discarding typed values', async () => {
    const onClose = vi.fn();
    await open({ onClose });
    await userEvent.type(screen.getByLabelText(/Item Name/), 'x');
    await click('Cancel');
    expect(screen.getByRole('button', { name: /keep editing/i })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('AddItemWizard: units and tax step', () => {
  const filled = { category: 'Electrical', name: 'Cable', unit: 'Metre (m)', gstRate: '18' };

  it('shows the rate in rupees', async () => {
    await open({ initialValues: filled });
    await click('Save & Continue');
    await userEvent.type(await screen.findByLabelText(/Purchase Rate per Metre, excluding GST/i), '125000');
    expect(screen.getByText(`${getCurrencySymbol('INR')}1,25,000`)).toBeTruthy();
  });

  it('adds and removes another unit', async () => {
    await open({ initialValues: filled });
    await click('Save & Continue');
    await userEvent.click(await screen.findByRole('button', { name: 'Add Unit' }));
    await click('Remove Unit');
    expect(screen.queryByRole('button', { name: 'Remove Unit' })).toBeNull();
  });

  it('shows the error on an unfinished unit row', async () => {
    await open({ initialValues: { ...filled, otherUnits: [{ unit: 'Set', factor: '0' }] } });
    await click('Save & Continue');
    await userEvent.click(await screen.findByRole('button', { name: 'Save & Continue' }));
    expect(await screen.findByText('Enter a number greater than 0')).toBeTruthy();
  });

  it('shows TDS work type for service only', async () => {
    await open({ initialValues: { ...filled, type: ItemType.SERVICE, category: 'Site Survey', unit: 'Job' } });
    await click('Save & Continue');
    expect(await screen.findByText('Type of Work for TDS')).toBeTruthy();
    expect(screen.queryByLabelText(/Minimum Stock/)).toBeNull();
  });
});

describe('AddItemWizard: suppliers and saving', () => {
  const filled = { category: 'Electrical', name: 'Cable', unit: 'Metre (m)', gstRate: '18' };
  const next = () => click('Save & Continue');
  const toStep3 = async () => {
    await next();
    await next();
  };

  it('saves once on a double click, then closes', async () => {
    server.save = () => new Promise((resolve) => setTimeout(resolve, 20, { status: 201, data: { code: 'MAT-00001' } }));
    const onClose = vi.fn();
    await open({ initialValues: filled, onClose });
    await toStep3();
    await userEvent.dblClick(screen.getByRole('button', { name: 'Add Item' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(server.saves).toHaveLength(1);
    expect(server.saves[0].body).toStrictEqual({ type: 'material', categoryId: 'category-Electrical', name: 'Cable',
      unitId: 'unit-Metre (m)', taxTreatment: 'taxable', gstRate: '18', trackStock: true,
    });
  });

  it('keeps type and category for the next item', async () => {
    await open({ initialValues: filled });
    await toStep3();
    await click('Save and Add Another');
    const name = await screen.findByLabelText(/Item Name/);
    await waitFor(() => expect((name as HTMLInputElement).value).toBe(''));
    await userEvent.type(name, 'Pipe');
    await next();
    expect(screen.queryByText('Choose a category')).toBeNull();
    expect(await screen.findByLabelText(/Purchase Rate/)).toBeTruthy();
  });

  it('clears a preferred supplier that was removed', async () => {
    await open({ initialValues: { ...filled, suppliers: [], preferredSupplier: 'supplier-a' } });
    await toStep3();
    await click('Add Item');
    expect((await sent()).suppliers).toBeUndefined();
  });

  it('makes the only chosen supplier the preferred one', async () => {
    await open({ initialValues: filled });
    await toStep3();
    await userEvent.click(screen.getByRole('combobox', { name: /Suppliers/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Supplier B' }));
    await userEvent.keyboard('{Escape}');
    await click('Add Item');
    expect((await sent()).suppliers).toEqual([{ id: 'supplier-b', preferred: true }]);
  });
});

describe('AddItemWizard: review fixes', () => {
  const filled = { category: 'Electrical', name: 'Cable', unit: 'Metre (m)', gstRate: '18' };

  it('clears an error as soon as the field is fixed', async () => {
    await open();
    await click('Save & Continue');
    await screen.findByText('Enter an item name');
    await userEvent.type(screen.getByLabelText(/Item Name/), 'Cable');
    await waitFor(() => expect(screen.queryByText('Enter an item name')).toBeNull());
    expect(screen.getByText('Choose a category')).toBeTruthy();
  });

  it('focuses the first invalid field, and the first field of a new step', async () => {
    await open({ initialValues: { ...filled, name: '' } });
    await click('Save & Continue');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText(/Item Name/)));
    await userEvent.type(screen.getByLabelText(/Item Name/), 'Cable');
    await click('Save & Continue');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText(/Base Unit/)));
  });

  it('ignores the second click of a double click on the save button', async () => {
    await open({ initialValues: filled });
    await click('Save & Continue');
    await click('Save & Continue');
    fireEvent.click(screen.getByRole('button', { name: 'Add Item' }), { detail: 2 });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(server.saves).toHaveLength(0);
  });

  it('keeps a half-typed number from being lost on Back and on save', async () => {
    await open({ initialValues: { ...filled, suppliers: ['supplier-a'],
      supplierDetails: [{ supplierId: 'supplier-a', name: 'Supplier A', partCode: '', leadTimeDays: '', minOrderQty: '' }] } });
    await click('Save & Continue');
    await click('Save & Continue');
    const days = await screen.findByLabelText(/Lead Time/);
    Object.defineProperty(days, 'validity', { configurable: true, value: { badInput: true } });
    await click('Add Item');
    expect(await screen.findByText('Enter whole days, zero or more')).toBeTruthy();
    expect(server.saves).toHaveLength(0);
    await click('Back');
    expect(screen.getByLabelText(/Lead Time/)).toBeTruthy();
    Object.defineProperty(days, 'validity', { configurable: true, value: { badInput: false } });
    await click('Back');
    expect(await screen.findByLabelText(/Base Unit/)).toBeTruthy();
  });

  it('lets the preferred supplier be cleared', async () => {
    await open({ initialValues: { ...filled, suppliers: ['supplier-a'], preferredSupplier: 'supplier-a',
      supplierDetails: [{ supplierId: 'supplier-a', name: 'Supplier A', partCode: '', leadTimeDays: '', minOrderQty: '' }] } });
    await click('Save & Continue');
    await click('Save & Continue');
    await screen.findByLabelText(/Preferred/);
    await click('Clear');
    await click('Add Item');
    await waitFor(() => expect(server.saves).toHaveLength(1));
    expect(server.saves[0].body.suppliers).toEqual([{ id: 'supplier-a', preferred: false }]);
  });

  it('blocks Next on a half-typed number', async () => {
    await open({ initialValues: filled });
    await click('Save & Continue');
    const stock = await screen.findByLabelText(/Minimum Stock/);
    Object.defineProperty(stock, 'validity', { value: { badInput: true } });
    await click('Save & Continue');
    expect(await screen.findByText('Enter zero or more, up to 2 decimals')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add Item' })).toBeNull();
  });
});

describe('AddItemWizard: item data fixes', () => {
  const filled = { category: 'Electrical', name: 'Cable', unit: 'Kilogram (kg)', gstRate: '18' };
  const pick = async (field: RegExp, option: string) => {
    await userEvent.click(screen.getByLabelText(field));
    await userEvent.click(await screen.findByRole('option', { name: option }));
  };

  it('lists the units under their headings, and searches across them', async () => {
    await open({ initialValues: { ...filled, unit: '' } });
    await click('Save & Continue');
    await userEvent.click(await screen.findByLabelText(/Base Unit/));
    const count = await screen.findByRole('group', { name: 'Count' });
    const names = (within: Element) => Array.from(within.querySelectorAll('[role=option]'), (row) => row.textContent);
    expect(names(count)).toEqual(['Numbers (nos)', 'Bag', 'Set']);
    expect(names(screen.getByRole('group', { name: 'Weight' }))).toEqual(['Kilogram (kg)']);
    await userEvent.type(screen.getByLabelText(/Base Unit/), 'kg');
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Count' })).toBeNull());
    await userEvent.click(screen.getByRole('option', { name: 'Kilogram (kg)' }));
    expect(valueOf(/Base Unit/)).toBe('Kilogram (kg)');
  });

  it('clears conversion factors when the base unit changes', async () => {
    await open({ initialValues: { ...filled, otherUnits: [{ unit: 'Bag', factor: '50' }] } });
    await click('Save & Continue');
    await screen.findByLabelText(/Quantity in Kilogram$/);
    await pick(/Base Unit/, 'Numbers (nos)');
    expect(valueOf(/Quantity in Numbers$/)).toBe('');
    expect(screen.getByText('Enter the quantity again for the new base unit')).toBeTruthy();
  });

  it('offers brand, size and finish for material only', async () => {
    await open();
    expect(screen.getByLabelText(/Brand/)).toBeTruthy();
    expect(screen.getByLabelText(/^Size/)).toBeTruthy();
    expect(screen.getByLabelText(/Finish/)).toBeTruthy();
    await chooseType('Service');
    expect(screen.queryByLabelText(/Brand/)).toBeNull();
  });

  it('hides the GST rate when the item is not taxable', async () => {
    await open({ initialValues: filled });
    await click('Save & Continue');
    await pick(/Tax Treatment/, 'Exempt');
    expect(screen.queryByLabelText(/GST Rate/)).toBeNull();
  });

  it('hides minimum stock when stock is not tracked', async () => {
    await open({ initialValues: filled });
    await click('Save & Continue');
    await userEvent.click(await screen.findByRole('switch', { name: 'Track Stock' }));
    expect(screen.queryByLabelText(/Minimum Stock/)).toBeNull();
  });

  it('lets a chosen TDS work type be cleared', async () => {
    await open({
      initialValues: { ...filled, type: ItemType.SERVICE, category: 'Site Survey', unit: 'Job', tdsWorkType: 'Contract' },
    });
    await click('Save & Continue');
    await pick(/Type of Work for TDS/, 'Not applicable');
    await click('Save & Continue');
    await click('Add Item');
    expect((await sent()).tdsWorkType).toBeUndefined();
  });

  it('asks for supplier details', async () => {
    await open({ initialValues: filled });
    await click('Save & Continue');
    await click('Save & Continue');
    await userEvent.click(screen.getByRole('combobox', { name: /Suppliers/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Supplier B' }));
    await userEvent.keyboard('{Escape}');
    await userEvent.type(screen.getByLabelText(/Supplier Code/), 'P-9');
    await userEvent.type(screen.getByLabelText(/Lead Time/), '7');
    await click('Add Item');
    expect((await sent()).suppliers).toEqual([
      { id: 'supplier-b', preferred: true, partCode: 'P-9', leadTimeDays: 7 },
    ]);
  });
});

describe('AddItemWizard: item image', () => {
  const filled = { category: 'Electrical', name: 'Cable', unit: 'Metre (m)', gstRate: '18' };
  const photo = (name = 'cable.jpg', type = 'image/jpeg', size = 1000) => {
    const file = new File(['x'], name, { type });
    Object.defineProperty(file, 'size', { value: size });
    return file;
  };
  // Past the picker's own filter, as a dropped file is.
  const choose = (file: File) => fireEvent.change(screen.getByLabelText('Item Image'), { target: { files: [file] } });
  const preview = () => screen.findByRole('img', { name: 'Item Image preview' });
  const toLast = async () => {
    await click('Save & Continue');
    await click('Save & Continue');
  };

  it('uploads the file as it is, shows it and saves its id', async () => {
    await open({ initialValues: filled });
    const file = photo();
    choose(file);
    expect((await preview()).getAttribute('src')).toBe('/api/v1/purchase/links/code-1/file');
    expect(server.uploads).toHaveLength(1);
    expect(server.uploads[0].file).toBe(file);
    expect(server.uploads[0].type).toBe('image/jpeg');
    await toLast();
    await click('Add Item');
    expect((await sent()).imageId).toBe('image-1');
  });

  it('shows the whole picture over the wizard, and closes back to it', async () => {
    await open({ initialValues: filled });
    choose(photo());
    await preview();
    for (const way of ['Escape', 'Close']) {
      await click('View');
      const modal = within(await screen.findByRole('dialog', { name: 'Item Image' }));
      expect(modal.getByRole('img', { name: 'Item Image' }).getAttribute('src')).toBe('/api/v1/purchase/links/code-1/file');
      expect(modal.getByText('Download').closest('a')?.getAttribute('href')).toBe('/api/v1/purchase/links/code-1/file?download=1');
      if (way === 'Close') await userEvent.click(modal.getByRole('button', { name: 'Close' }));
      else await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Item Image' })).toBeNull());
      expect(valueOf(/Item Name/)).toBe('Cable');
    }
  });

  it('can be removed, and goes with none to the next item', async () => {
    await open({ initialValues: filled });
    choose(photo());
    await preview();
    await click('Remove');
    expect(screen.queryByRole('img', { name: 'Item Image preview' })).toBeNull();
    choose(photo());
    await preview();
    await toLast();
    await click('Save and Add Another');
    await waitFor(() => expect(valueOf(/Item Name/)).toBe(''));
    expect(screen.queryByRole('img', { name: 'Item Image preview' })).toBeNull();
  });

  it('refuses a wrong type or size without sending it, and shows why the service refused one', async () => {
    await open({ initialValues: filled });
    choose(photo('a.pdf', 'application/pdf'));
    expect(await screen.findByText(/file type isn't allowed/)).toBeTruthy();
    choose(photo('a.jpg', 'image/jpeg', 10 * 1024 * 1024 + 1));
    expect(await screen.findByText(/larger than 10 MB/)).toBeTruthy();
    expect(server.uploads).toHaveLength(0);
    server.upload = () => ({ status: 422, data: { validationError: [{ path: 'image', message: 'This image is damaged and cannot be opened' }] } });
    choose(photo());
    expect(await screen.findByText('This image is damaged and cannot be opened')).toBeTruthy();
    server.upload = () => ({ status: 503 });
    choose(photo());
    expect(await screen.findByText(/You can save the item without one/)).toBeTruthy();
  });

  it('holds the save until the upload ends, on whatever step', async () => {
    let finish = (_reply: { status: number; data: unknown }) => {};
    server.upload = () => new Promise((resolve) => { finish = resolve; });
    await open({ initialValues: filled });
    choose(photo());
    await waitFor(() => expect(server.uploads).toHaveLength(1));
    await toLast();
    const add = screen.getByRole('button', { name: 'Add Item' }) as HTMLButtonElement;
    expect(add.disabled).toBe(true);
    finish({ status: 201, data: { id: 'late', code: 'late' } });
    await waitFor(() => expect(add.disabled).toBe(false));
    await click('Add Item');
    expect((await sent()).imageId).toBe('late');
  });

  it('shows on its step that the image is gone when a save says so', async () => {
    server.save = () => ({ status: 422, data: { validationError: [{ path: 'image', message: 'This image is no longer available. Upload it again' }] } });
    await open({ initialValues: filled });
    choose(photo());
    await preview();
    await toLast();
    await click('Add Item');
    expect(await screen.findByText(/no longer available/)).toBeTruthy();
  });

  it('is for materials only', async () => {
    await open({ initialValues: { ...filled, type: ItemType.SERVICE, category: 'Site Survey', unit: 'Job', image: { id: 'old', code: 'x', url: 'x' } } });
    expect(screen.queryByLabelText('Item Image')).toBeNull();
    await toLast();
    await click('Add Item');
    expect((await sent()).imageId).toBeUndefined();
  });
});
