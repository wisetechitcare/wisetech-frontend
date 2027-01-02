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
  await waitFor(() => expect((screen.getByLabelText(/^Category/) as HTMLInputElement).disabled).toBe(false));
};
const sent = async () => {
  await waitFor(() => expect(server.saves).toHaveLength(1));
  return server.saves[0].body;
};
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const valueOf = (label: RegExp) => (screen.getByLabelText(label) as HTMLInputElement).value;

describe('AddItemWizard: details step', () => {
  it('blocks Next and shows the errors', async () => {
    await open();
    await click('Save & Continue');
    expect(await screen.findByText('Enter an item name')).toBeTruthy();
    expect(screen.getByText('Choose a category')).toBeTruthy();
  });

  it.each([
    [ItemType.MATERIAL, 'Add Material Item', ['Item Name', 'Category', 'Sub-Category', 'Sub-Service', 'Model Number', 'Size / Specification', 'Base Unit', 'Rate per Unit', 'Item Code', 'Description']],
    [ItemType.SERVICE, 'Add Service Item', ['Service Name', 'Category', 'Sub-Category', 'Sub-Service', 'Unit', 'Rate per Unit', 'Service Code', 'Scope of Work']],
    [ItemType.LABOUR, 'Add Labour Work', ['Work Title', 'Category', 'Sub-Category', 'Sub-Service', 'Pay Basis', 'Rate per Worker', 'Labour Code', 'Work Description']],
  ])('asks a %s for its own fields, the name first', async (type, title, labels) => {
    await open({ initialValues: { type } });
    expect(screen.getAllByText(title).length).toBeGreaterThan(0);
    const fields = labels.map((label) => screen.getByLabelText(new RegExp(`^${label}`)));
    const shown = [...document.querySelectorAll('input:not([type=file]):not([tabindex="-1"]), textarea')];
    expect(shown.filter((field) => fields.includes(field as HTMLElement))).toEqual(fields);
    expect(screen.queryByLabelText(type === ItemType.MATERIAL ? /^(Type|Brand|Finish)/ : /^(Type|Brand|Model|Finish|Size)/)).toBeNull();
  });

  it('shows the code the item is expected to get, and never asks for one', async () => {
    await open({ initialValues: { category: 'Electrical', name: 'Cable' } });
    const code = screen.getByLabelText(/^Item Code/) as HTMLInputElement;
    expect([code.value, code.disabled]).toEqual(['EL-0012', true]);
    expect(screen.getByText('Expected code, confirmed on save')).toBeTruthy();
    expect((screen.getByLabelText('QR Code') as HTMLInputElement).value).toBe('Automatic');
  });

  it('only says how the code starts, for a service that does not send the next one', async () => {
    await open({ initialValues: { category: 'Plumbing' } });
    expect((screen.getByLabelText(/^Item Code/) as HTMLInputElement).value).toBe('Automatic');
    expect(screen.getByText('Given on save: PL- and the next number')).toBeTruthy();
  });

  it('adds a variant under its main item, without showing a code before it is saved', async () => {
    const parent = { id: 'item-1', code: 'EL-0001', name: 'Cable' };
    await open({ initialValues: { category: 'Electrical', name: 'Cable', unit: 'Metre (m)', gstRate: '18', parent } });
    expect(screen.getByText('Cable', { selector: 'strong' })).toBeTruthy();
    expect(screen.queryByLabelText(/^Item Code/)).toBeNull();
    await userEvent.type(screen.getByLabelText(/^Size/), '15mm');
    await click('Save and Add Another');
    await waitFor(() => expect(server.saves).toHaveLength(1));
    expect(server.saves[0].body).toMatchObject({ parentId: 'item-1', name: 'Cable', size: '15mm' });
    expect(server.saves[0].body).not.toHaveProperty('ownNumber');
    // The next one starts like the first, without its size.
    await waitFor(() => expect((screen.getByLabelText(/^Size/) as HTMLInputElement).value).toBe(''));
    expect((screen.getByLabelText(/^Item Name/) as HTMLInputElement).value).toBe('Cable');
    await userEvent.type(screen.getByLabelText(/^Size/), '20mm');
    await click('Save and Add Another');
    await waitFor(() => expect(server.saves).toHaveLength(2));
    expect(server.saves[1].body).toMatchObject({ parentId: 'item-1', size: '20mm' });
  });

  it('goes back to the choice of type, asking first when something was typed', async () => {
    const onChangeType = vi.fn();
    await open({ onChangeType });
    await userEvent.type(screen.getByLabelText(/Item Name/), 'x');
    await click('Back');
    expect(onChangeType).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /^discard/i }));
    expect(onChangeType).toHaveBeenCalledTimes(1);
  });

  it('clears the sub-category when the category changes', async () => {
    await open({ initialValues: { category: 'Electrical', subCategory: 'Cables & wires' } });
    await userEvent.click(screen.getByLabelText(/^Category/));
    await userEvent.click(await screen.findByRole('option', { name: 'Plumbing' }));
    expect(screen.queryByDisplayValue('Cables & wires')).toBeNull();
  });

  it.each(Object.values(ItemType))('offers a %s the sub-services under the choice above, and greys the field out where there are none', async (type) => {
    await open({ initialValues: { type, name: 'Cable' } });
    const pick = async (label: RegExp, option: string) => {
      await userEvent.click(screen.getByLabelText(label));
      await userEvent.click(await screen.findByRole('option', { name: option }));
    };
    const options = async (label: RegExp) => {
      await userEvent.click(screen.getByLabelText(label));
      const names = (await screen.findAllByRole('option')).map((one) => one.textContent);
      await userEvent.keyboard('{Escape}');
      return names;
    };
    expect((screen.getByLabelText(/^Sub-Category/) as HTMLInputElement).disabled).toBe(true);
    await pick(/^Category/, 'Plumbing');
    expect(screen.getByRole('combobox', { name: /^Sub-Service/ })).toHaveProperty('disabled', true);
    await pick(/^Category/, 'Electrical');
    expect(await options(/^Sub-Service/)).toEqual(['None', 'Earthing']);
    expect(await options(/^Sub-Category/)).toEqual(['None', 'Cables & wires', 'Cable trays']);
    await pick(/^Sub-Category/, 'Cables & wires');
    await pick(/^Sub-Service/, 'Armoured');
    expect(screen.getAllByDisplayValue('Armoured').length).toBeGreaterThan(0);
    await pick(/^Sub-Category/, 'None');
    expect(screen.queryByDisplayValue('Cables & wires')).toBeNull();
    expect(screen.queryByDisplayValue('Armoured')).toBeNull();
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

describe('AddItemWizard: rate and tax step', () => {
  const filled = { category: 'Electrical', name: 'Cable', unit: 'Metre (m)', gstRate: '18' };

  it('shows the rate in rupees', async () => {
    await open({ initialValues: filled });
    await userEvent.type(screen.getByLabelText(/^Rate per Metre, excluding GST/i), '125000');
    expect(screen.getByText(`${getCurrencySymbol('INR')}1,25,000`)).toBeTruthy();
  });

  it('shows TDS work type for service only', async () => {
    await open({ initialValues: { ...filled, type: ItemType.SERVICE, category: 'Electrical', unit: 'Job' } });
    expect(screen.queryByLabelText(/QR Code/)).toBeNull();
    await click('Save & Continue');
    expect(await screen.findByText('Type of Work for TDS')).toBeTruthy();
  });

  it('ends with the HSN code for a material, and sends no barcode', async () => {
    await open({ initialValues: filled });
    await click('Save & Continue');
    await userEvent.type(await screen.findByLabelText(/HSN Code/), '8544');
    expect(screen.queryByLabelText(/QR Code/)).toBeNull();
    expect(screen.queryByLabelText(/Purchase Unit|Minimum Stock|Other Unit|Suppliers/)).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
    await click('Add Item');
    const body = await sent();
    expect(body.taxCode).toBe('8544');
    expect(body.barcode).toBeUndefined();
  });

  it('offers only the tax treatments the company chose', async () => {
    await open({ initialValues: filled });
    await click('Save & Continue');
    await userEvent.click(await screen.findByLabelText(/Tax Treatment/));
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual(['GST', 'Non-GST']);
  });
});

describe('AddItemWizard: suppliers and saving', () => {
  const filled = { category: 'Electrical', name: 'Cable', unit: 'Metre (m)', gstRate: '18' };
  const next = () => click('Save & Continue');
  const service = { ...filled, type: ItemType.SERVICE, category: 'Electrical', unit: 'Job' };
  const toVendors = async () => {
    await open({ initialValues: service });
    await next();
    await next();
  };

  it('saves once on a double click, then closes', async () => {
    server.save = () => new Promise((resolve) => setTimeout(resolve, 20, { status: 201, data: { code: 'MAT-00001' } }));
    const onClose = vi.fn();
    await open({ initialValues: filled, onClose });
    await next();
    await userEvent.dblClick(screen.getByRole('button', { name: 'Add Item' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(server.saves).toHaveLength(1);
    expect(server.saves[0].body).toStrictEqual({ type: 'material', categoryId: 'category-Electrical', name: 'Cable',
      unitId: 'unit-Metre (m)', taxTreatment: 'taxable', gstRate: '18', trackStock: true,
    });
  });

  it('keeps type and category for the next item', async () => {
    await open({ initialValues: filled });
    await next();
    await click('Save and Add Another');
    const name = await screen.findByLabelText(/Item Name/);
    await waitFor(() => expect((name as HTMLInputElement).value).toBe(''));
    await userEvent.type(name, 'Pipe');
    await userEvent.click(screen.getByLabelText(/Base Unit/));
    await userEvent.click(await screen.findByRole('option', { name: 'Metre (m)' }));
    await next();
    expect(screen.queryByText('Choose a category')).toBeNull();
    expect(await screen.findByLabelText(/HSN Code/)).toBeTruthy();
  });

  it('clears a preferred supplier that was removed', async () => {
    await open({ initialValues: { ...filled, suppliers: [], preferredSupplier: 'supplier-a' } });
    await next();
    await click('Add Item');
    expect((await sent()).suppliers).toBeUndefined();
  });

  it('makes the only chosen supplier the preferred one', async () => {
    await toVendors();
    await userEvent.click(screen.getByRole('combobox', { name: /Vendors/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Supplier B' }));
    await userEvent.keyboard('{Escape}');
    await click('Add Service');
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
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText(/HSN Code/)));
  });

  it('ignores the second click of a double click on the save button', async () => {
    await open({ initialValues: filled });
    await click('Save & Continue');
    fireEvent.click(screen.getByRole('button', { name: 'Add Item' }), { detail: 2 });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(server.saves).toHaveLength(0);
  });

  it('keeps a half-typed number from being lost on the step list and on save', async () => {
    await open({ initialValues: filled });
    const rate = screen.getByLabelText(/^Rate per/);
    const tax = () => userEvent.click(screen.getByRole('button', { name: /^Step Tax/ }));
    Object.defineProperty(rate, 'validity', { configurable: true, value: { badInput: true } });
    await click('Save and Add Another');
    expect(await screen.findByText('Enter zero or more, up to 2 decimals')).toBeTruthy();
    expect(server.saves).toHaveLength(0);
    await tax();
    expect(screen.getByLabelText(/^Rate per/)).toBeTruthy();
    Object.defineProperty(rate, 'validity', { configurable: true, value: { badInput: false } });
    await tax();
    expect(await screen.findByLabelText(/HSN Code/)).toBeTruthy();
  });

  it('lets the preferred supplier be cleared', async () => {
    await open({ initialValues: { ...filled, type: ItemType.SERVICE, category: 'Electrical', unit: 'Job',
      suppliers: ['supplier-a'], preferredSupplier: 'supplier-a',
      supplierDetails: [{ supplierId: 'supplier-a', name: 'Supplier A', partCode: '', leadTimeDays: '', minOrderQty: '' }] } });
    await click('Save & Continue');
    await click('Save & Continue');
    await screen.findByLabelText(/Preferred/);
    await click('Clear');
    await click('Add Service');
    expect((await sent()).suppliers).toEqual([{ id: 'supplier-a', preferred: false }]);
  });

  it('blocks Next on a half-typed number', async () => {
    await open({ initialValues: { ...filled, type: ItemType.SERVICE, category: 'Electrical', unit: 'Job' } });
    const rate = screen.getByLabelText(/^Rate per/);
    Object.defineProperty(rate, 'validity', { value: { badInput: true } });
    await click('Save & Continue');
    expect(await screen.findByText('Enter zero or more, up to 2 decimals')).toBeTruthy();
    expect(screen.queryByLabelText(/SAC Code/)).toBeNull();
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
    await userEvent.click(screen.getByLabelText(/Base Unit/));
    const count = await screen.findByRole('group', { name: 'Count' });
    const names = (within: Element) => Array.from(within.querySelectorAll('[role=option]'), (row) => row.textContent);
    expect(names(count)).toEqual(['Numbers (nos)', 'Bag', 'Set']);
    expect(names(screen.getByRole('group', { name: 'Weight' }))).toEqual(['Kilogram (kg)']);
    await userEvent.type(screen.getByLabelText(/Base Unit/), 'kg');
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Count' })).toBeNull());
    await userEvent.click(screen.getByRole('option', { name: 'Kilogram (kg)' }));
    expect(valueOf(/Base Unit/)).toBe('Kilogram (kg)');
  });

  it('hides the GST rate when the item is not taxable', async () => {
    await open({ initialValues: filled });
    await click('Save & Continue');
    await pick(/Tax Treatment/, 'Non-GST');
    expect(screen.queryByLabelText(/GST Rate/)).toBeNull();
  });

  it('lets a chosen TDS work type be cleared', async () => {
    await open({
      initialValues: { ...filled, type: ItemType.SERVICE, category: 'Electrical', unit: 'Job', tdsWorkType: 'Contract' },
    });
    await click('Save & Continue');
    await pick(/Type of Work for TDS/, 'Not applicable');
    await click('Save & Continue');
    await click('Add Service');
    expect((await sent()).tdsWorkType).toBeUndefined();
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
  const toLast = () => click('Save & Continue');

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

  it.each([
    [ItemType.SERVICE, 'Job', 'Add Service'],
    [ItemType.LABOUR, 'Day', 'Add Labour Entry'],
  ])('is there for %s too', async (type, unit, save) => {
    await open({ initialValues: { ...filled, type, unit } });
    choose(photo());
    await preview();
    await toLast();
    await toLast();
    await click(save);
    expect((await sent()).imageId).toBe('image-1');
  });
});
