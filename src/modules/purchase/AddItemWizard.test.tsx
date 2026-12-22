// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import AddItemWizard, { type AddItemWizardProps } from './AddItemWizard';
import { ItemType } from './item-form';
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
afterEach(cleanup);

const open = (props: Partial<AddItemWizardProps> = {}) =>
  render(<AddItemWizard show onClose={vi.fn()} onSave={vi.fn()} {...props} />);
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const valueOf = (label: RegExp) => (screen.getByLabelText(label) as HTMLInputElement).value;

describe('AddItemWizard: details step', () => {
  it('blocks Next and shows the errors', async () => {
    open();
    await click('Next');
    expect(await screen.findByText('Enter an item name')).toBeTruthy();
    expect(screen.getByText('Choose a category')).toBeTruthy();
  });

  it('relabels by type and keeps the typed name', async () => {
    open();
    await userEvent.type(screen.getByLabelText(/Item Name/), 'Cable');
    await userEvent.click(screen.getByRole('radio', { name: /Labour/ }));
    expect(valueOf(/Work Title/)).toBe('Cable');
    expect(screen.queryByText('Sub-Category')).toBeNull();
  });

  it('clears the sub-category when the category changes', async () => {
    open({ initialValues: { category: 'Electrical', subCategory: 'Cables & wires' } });
    await userEvent.click(screen.getByLabelText(/^Category/));
    await userEvent.click(await screen.findByRole('option', { name: 'Plumbing' }));
    expect(screen.queryByDisplayValue('Cables & wires')).toBeNull();
  });

  it('closes at once when untouched', async () => {
    const onClose = vi.fn();
    open({ onClose });
    await click('Cancel');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('asks before discarding typed values', async () => {
    const onClose = vi.fn();
    open({ onClose });
    await userEvent.type(screen.getByLabelText(/Item Name/), 'x');
    await click('Cancel');
    expect(screen.getByRole('button', { name: /keep editing/i })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('AddItemWizard: units and tax step', () => {
  const filled = { category: 'Electrical', name: 'Cable', unit: 'Mtr', gstRate: '18' };

  it('shows the rate in rupees', async () => {
    open({ initialValues: filled });
    await click('Next');
    await userEvent.type(await screen.findByLabelText(/Standard Rate/), '125000');
    expect(screen.getByText(`${getCurrencySymbol('INR')}1,25,000`)).toBeTruthy();
  });

  it('adds and removes another unit', async () => {
    open({ initialValues: filled });
    await click('Next');
    await userEvent.click(await screen.findByRole('button', { name: 'Add Unit' }));
    await click('Remove Unit');
    expect(screen.queryByRole('button', { name: 'Remove Unit' })).toBeNull();
  });

  it('shows the error on an unfinished unit row', async () => {
    open({ initialValues: { ...filled, otherUnits: [{ unit: 'Set', factor: '0' }] } });
    await click('Next');
    await userEvent.click(await screen.findByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Enter a number greater than 0')).toBeTruthy();
  });

  it('shows TDS work type for service only', async () => {
    open({ initialValues: { ...filled, type: ItemType.SERVICE, category: 'Site Survey', unit: 'Job' } });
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
    const onSave = vi.fn(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
    const onClose = vi.fn();
    open({ initialValues: filled, onSave, onClose });
    await toStep3();
    await userEvent.dblClick(screen.getByRole('button', { name: 'Add Item' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({ type: 'material', category: 'Electrical', name: 'Cable', unit: 'Mtr', gstRate: 18 });
  });

  it('keeps type and category for the next item', async () => {
    open({ initialValues: filled });
    await toStep3();
    await click('Save and Add Another');
    const name = await screen.findByLabelText(/Item Name/);
    expect((name as HTMLInputElement).value).toBe('');
    await userEvent.type(name, 'Pipe');
    await next();
    expect(screen.queryByText('Choose a category')).toBeNull();
    expect(await screen.findByLabelText(/Standard Rate/)).toBeTruthy();
  });

  it('clears a preferred supplier that was removed', async () => {
    const onSave = vi.fn();
    open({ initialValues: { ...filled, suppliers: [], preferredSupplier: 'Sample Supplier A' }, onSave });
    await toStep3();
    await click('Add Item');
    expect(onSave.mock.calls[0][0].preferredSupplier).toBeUndefined();
  });

  it('makes the only chosen supplier the preferred one', async () => {
    const onSave = vi.fn();
    open({ initialValues: filled, onSave });
    await toStep3();
    await userEvent.click(screen.getByRole('combobox', { name: /Suppliers/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Sample Supplier B' }));
    await userEvent.keyboard('{Escape}');
    await click('Add Item');
    expect(onSave.mock.calls[0][0].preferredSupplier).toBe('Sample Supplier B');
  });
});
