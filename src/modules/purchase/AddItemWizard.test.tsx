// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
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
const valueOf = (label: RegExp) => (screen.getByLabelText(label) as HTMLInputElement).value;

describe('AddItemWizard: details step', () => {
  it('blocks Next and shows the errors', async () => {
    await open();
    await click('Next');
    expect(await screen.findByText('Enter an item name')).toBeTruthy();
    expect(screen.getByText('Choose a category')).toBeTruthy();
  });

  it('relabels by type and keeps the typed name', async () => {
    await open();
    await userEvent.type(screen.getByLabelText(/Item Name/), 'Cable');
    await userEvent.click(screen.getByRole('radio', { name: /Labour/ }));
    expect(valueOf(/Work Title/)).toBe('Cable');
    expect(screen.queryByText('Sub-Category')).toBeNull();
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
  const filled = { category: 'Electrical', name: 'Cable', unit: 'Mtr', gstRate: '18' };

  it('shows the rate in rupees', async () => {
    await open({ initialValues: filled });
    await click('Next');
    await userEvent.type(await screen.findByLabelText(/Purchase Rate per Mtr, excluding GST/i), '125000');
    expect(screen.getByText(`${getCurrencySymbol('INR')}1,25,000`)).toBeTruthy();
  });

  it('adds and removes another unit', async () => {
    await open({ initialValues: filled });
    await click('Next');
    await userEvent.click(await screen.findByRole('button', { name: 'Add Unit' }));
    await click('Remove Unit');
    expect(screen.queryByRole('button', { name: 'Remove Unit' })).toBeNull();
  });

  it('shows the error on an unfinished unit row', async () => {
    await open({ initialValues: { ...filled, otherUnits: [{ unit: 'Set', factor: '0' }] } });
    await click('Next');
    await userEvent.click(await screen.findByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Enter a number greater than 0')).toBeTruthy();
  });

  it('shows TDS work type for service only', async () => {
    await open({ initialValues: { ...filled, type: ItemType.SERVICE, category: 'Site Survey', unit: 'Job' } });
    await click('Next');
    expect(await screen.findByText('Type of Work for TDS')).toBeTruthy();
    expect(screen.queryByLabelText(/Minimum Stock/)).toBeNull();
  });
});

describe('AddItemWizard: suppliers and saving', () => {
  const filled = { category: 'Electrical', name: 'Cable', unit: 'Mtr', gstRate: '18' };
  const next = () => click('Next');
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
      unitId: 'unit-Mtr', taxTreatment: 'taxable', gstRate: '18', trackStock: true,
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
  const filled = { category: 'Electrical', name: 'Cable', unit: 'Mtr', gstRate: '18' };

  it('clears an error as soon as the field is fixed', async () => {
    await open();
    await click('Next');
    await screen.findByText('Enter an item name');
    await userEvent.type(screen.getByLabelText(/Item Name/), 'Cable');
    await waitFor(() => expect(screen.queryByText('Enter an item name')).toBeNull());
    expect(screen.getByText('Choose a category')).toBeTruthy();
  });

  it('focuses the first invalid field, and the first field of a new step', async () => {
    await open({ initialValues: { ...filled, name: '' } });
    await click('Next');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText(/Item Name/)));
    await userEvent.type(screen.getByLabelText(/Item Name/), 'Cable');
    await click('Next');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText(/Base Unit/)));
  });

  it('ignores the second click of a double click on the save button', async () => {
    await open({ initialValues: filled });
    await click('Next');
    await click('Next');
    fireEvent.click(screen.getByRole('button', { name: 'Add Item' }), { detail: 2 });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(server.saves).toHaveLength(0);
  });

  it('blocks Next on a half-typed number', async () => {
    await open({ initialValues: filled });
    await click('Next');
    const stock = await screen.findByLabelText(/Minimum Stock/);
    Object.defineProperty(stock, 'validity', { value: { badInput: true } });
    await click('Next');
    expect(await screen.findByText('Enter zero or more, up to 2 decimals')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add Item' })).toBeNull();
  });
});

describe('AddItemWizard: item data fixes', () => {
  const filled = { category: 'Electrical', name: 'Cable', unit: 'Kg', gstRate: '18' };
  const pick = async (field: RegExp, option: string) => {
    await userEvent.click(screen.getByLabelText(field));
    await userEvent.click(await screen.findByRole('option', { name: option }));
  };

  it('clears conversion factors when the base unit changes', async () => {
    await open({ initialValues: { ...filled, otherUnits: [{ unit: 'Bag', factor: '50' }] } });
    await click('Next');
    await screen.findByLabelText(/Quantity in Kg/);
    await pick(/Base Unit/, 'Nos');
    expect(valueOf(/Quantity in Nos/)).toBe('');
    expect(screen.getByText('Enter the quantity again for the new base unit')).toBeTruthy();
  });

  it('offers brand, size and finish for material only', async () => {
    await open();
    expect(screen.getByLabelText(/Brand/)).toBeTruthy();
    expect(screen.getByLabelText(/^Size/)).toBeTruthy();
    expect(screen.getByLabelText(/Finish/)).toBeTruthy();
    await userEvent.click(screen.getByRole('radio', { name: /Service/ }));
    expect(screen.queryByLabelText(/Brand/)).toBeNull();
  });

  it('hides the GST rate when the item is not taxable', async () => {
    await open({ initialValues: filled });
    await click('Next');
    await pick(/Tax Treatment/, 'Exempt');
    expect(screen.queryByLabelText(/GST Rate/)).toBeNull();
  });

  it('hides minimum stock when stock is not tracked', async () => {
    await open({ initialValues: filled });
    await click('Next');
    await userEvent.click(await screen.findByRole('switch', { name: 'Track Stock' }));
    expect(screen.queryByLabelText(/Minimum Stock/)).toBeNull();
  });

  it('lets a chosen TDS work type be cleared', async () => {
    await open({
      initialValues: { ...filled, type: ItemType.SERVICE, category: 'Site Survey', unit: 'Job', tdsWorkType: 'Contract' },
    });
    await click('Next');
    await pick(/Type of Work for TDS/, 'Not applicable');
    await click('Next');
    await click('Add Item');
    expect((await sent()).tdsWorkType).toBeUndefined();
  });

  it('asks for supplier details and offers no photo field', async () => {
    await open({ initialValues: filled });
    await click('Next');
    await click('Next');
    expect(screen.queryByText('Item Photo')).toBeNull();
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
