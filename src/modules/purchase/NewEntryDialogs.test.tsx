// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import AddItemWizard, { type AddItemWizardProps } from './AddItemWizard';
import { ItemType } from './item-form';
import { SAMPLE_LISTS } from './lists.fixtures';
import { fakeServer, renderWithQueries } from './test-server';

import { store } from '@redux/store';
import { fetchAuthzCapabilities } from '@redux/slices/authz';
import { DEFAULT_TENANT_PACKS } from '@constants/entitlements';

beforeAll(() => {
  // jsdom lacks what the kit Select's popup uses to animate.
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
        tier: null,
        access: { 'purchase.items': { read: true, write } },
        keys: [],
        records: {},
        deniedTabs: [],
        packs: { ...DEFAULT_TENANT_PACKS, psa: true },
      },
      '',
    ),
  );

let server: ReturnType<typeof fakeServer>;
beforeEach(() => {
  server = fakeServer();
  signIn(true);
});
afterEach(cleanup);

const field = (label: RegExp) => screen.getByLabelText(label) as HTMLInputElement;
const open = async (props: Partial<AddItemWizardProps> = {}) => {
  renderWithQueries(<AddItemWizard show onClose={vi.fn()} {...props} />);
  await waitFor(() => expect(field(/^(Category|Trade)/).disabled).toBe(false));
};
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const dialog = () => screen.findByRole('dialog', { name: /^New (Category|Unit)$/ });
const gone = () =>
  waitFor(() => expect(screen.queryByRole('dialog', { name: /^New (Category|Unit)$/ })).toBeNull());
const openDialog = async (name: 'New Category' | 'New Unit') => {
  await userEvent.click(field(name === 'New Category' ? /^(Category|Trade)/ : /^(Base Unit|Unit|Pay Basis)/));
  await userEvent.click(await screen.findByRole('option', { name }));
  return within(await dialog());
};
const toUnits = async () => {
  await click('Save & Continue');
  await screen.findByLabelText(/^(Base Unit|Unit|Pay Basis)/);
};
const saveItem = async () => {
  await click('Save & Continue');
  await click('Add Item');
  await waitFor(() => expect(server.saves).toHaveLength(1));
  return server.saves[0].body;
};
const filled = { category: 'Electrical', name: 'Cable', unit: 'Metre (m)', gstRate: '18' };

describe('New Category', () => {
  it('is offered with Write only', async () => {
    signIn(false);
    await open({ initialValues: filled });
    await userEvent.click(field(/^Category/));
    await screen.findByRole('option', { name: 'Plumbing' });
    expect(screen.queryByRole('option', { name: 'New Category' })).toBeNull();
    await userEvent.keyboard('{Escape}');
    await toUnits();
    await userEvent.click(field(/^Base Unit/));
    await screen.findByRole('option', { name: 'Kilogram (kg)' });
    expect(screen.queryByRole('option', { name: 'New Unit' })).toBeNull();
  });

  it('is offered whatever is typed, and leaves the chosen category alone', async () => {
    await open({ initialValues: filled });
    await userEvent.clear(field(/^Category/));
    await userEvent.type(field(/^Category/), 'zzz');
    await waitFor(() => expect(screen.getAllByRole('option').map((row) => row.textContent)).toEqual(['New Category']));
    await userEvent.click(screen.getByRole('option', { name: 'New Category' }));
    await userEvent.click(within(await dialog()).getByRole('button', { name: 'Cancel' }));
    await gone();
    // Neither the typed text nor the entry's own label is left behind as if it were a category.
    await waitFor(() => expect(field(/^Category/).value).toBe(''));
  });

  it('can be reached with the keyboard', async () => {
    await open({ initialValues: filled });
    field(/^Category/).focus();
    await userEvent.keyboard('{ArrowDown}');
    const entry = await screen.findByRole('option', { name: 'New Category' });
    // Past the two categories, wherever the menu starts.
    for (let presses = 0; presses < 3 && !entry.hasAttribute('data-highlighted'); presses += 1) {
      await userEvent.keyboard('{ArrowDown}');
    }
    expect(entry.hasAttribute('data-highlighted')).toBe(true);
    await userEvent.keyboard('{Enter}');
    expect(await dialog()).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    await gone();
    await waitFor(() => expect(field(/^Category/).value).toBe('Electrical'));
  });

  it('is in the menu at once, before the lists are read again', async () => {
    await open({ initialValues: filled });
    const form = await openDialog('New Category');
    // From here on the server never answers with its lists.
    const create = server.create;
    server.create = (config) => {
      const reply = create(config);
      server.lists = () => new Promise(() => {});
      return reply;
    };
    await userEvent.type(form.getByLabelText(/Category Name/), 'Solar');
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    await gone();
    await waitFor(() => expect(field(/^Category/).value).toBe('Solar'));
    await userEvent.click(field(/^Category/));
    expect(await screen.findByRole('option', { name: 'Solar' })).toBeTruthy();
  });

  it('saves, selects the new category and keeps what was typed', async () => {
    await open({ initialValues: { ...filled, category: '', subCategory: 'Cables & wires', brand: 'Acme' } });
    await userEvent.type(field(/Item Code/), 'C-9');
    const form = await openDialog('New Category');
    await userEvent.type(form.getByLabelText(/Category Name/), '  Solar {Enter}');
    await gone();
    expect(server.creates).toEqual([{ url: expect.stringMatching(/categories$/), body: { type: 'material', name: 'Solar' } }]);
    await waitFor(() => expect(field(/^Category/).value).toBe('Solar'));
    // Enter saved the dialog alone: the wizard is still on its first step.
    expect([field(/Item Name/).value, field(/Item Code/).value, field(/Brand/).value]).toEqual(['Cable', 'C-9', 'Acme']);
    // A sub-category belonged to the old category.
    expect(screen.queryByDisplayValue('Cables & wires')).toBeNull();
    await click('Save & Continue');
    expect(await saveItem()).toMatchObject({ categoryId: 'new-Solar', name: 'Cable', code: 'C-9' });
  });

  it('clears the error on the category it selects', async () => {
    await open({ initialValues: { name: 'Cable' } });
    await click('Save & Continue');
    expect(await screen.findByText('Choose a category')).toBeTruthy();
    const form = await openDialog('New Category');
    await userEvent.type(form.getByLabelText(/Category Name/), 'Solar');
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    await gone();
    await waitFor(() => expect(screen.queryByText('Choose a category')).toBeNull());
  });

  it('needs a name, and shows what the server refuses on its field', async () => {
    server.create = () => ({ status: 422, data: { validationError: [{ path: 'name', message: 'Invalid value' }] } });
    await open();
    const form = await openDialog('New Category');
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByText('Enter a category name')).toBeTruthy();
    expect(server.creates).toHaveLength(0);
    await userEvent.type(form.getByLabelText(/Category Name/), 'Solar');
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByText('Invalid value')).toBeTruthy();
  });

  it('offers the existing category on a 409, even one the screen did not have yet', async () => {
    const theirs = { id: 'theirs', type: ItemType.MATERIAL, name: 'Solar', parentId: null };
    server.create = () => {
      server.lists = () => ({
        status: 200, data: { ...SAMPLE_LISTS, categories: [...SAMPLE_LISTS.categories, theirs] },
      });
      return { status: 409, data: { field: 'name', message: 'A category with this name already exists', existingId: 'theirs' } };
    };
    await open({ initialValues: { name: 'Cable' } });
    const form = await openDialog('New Category');
    await userEvent.type(form.getByLabelText(/Category Name/), 'solar');
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByText('A category with this name already exists')).toBeTruthy();
    await userEvent.click(form.getByRole('button', { name: 'Use Existing' }));
    await gone();
    await waitFor(() => expect(field(/^Category/).value).toBe('Solar'));
    expect(field(/Item Name/).value).toBe('Cable');
  });

  it.each(['Cancel', 'Escape'])('returns focus to the field on %s', async (how) => {
    await open();
    await openDialog('New Category');
    if (how === 'Escape') await userEvent.keyboard('{Escape}');
    else await userEvent.click(within(await dialog()).getByRole('button', { name: 'Cancel' }));
    await gone();
    await waitFor(() => expect(document.activeElement).toBe(field(/^Category/)));
    // The wizard stays open.
    expect(screen.getByLabelText(/Item Name/)).toBeTruthy();
  });

  it('keeps the name after a failed save, and asks before discarding it', async () => {
    server.create = () => ({ status: 503 });
    await open();
    const form = await openDialog('New Category');
    await userEvent.type(form.getByLabelText(/Category Name/), 'Solar');
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(server.creates).toHaveLength(1));
    expect((form.getByLabelText(/Category Name/) as HTMLInputElement).value).toBe('Solar');
    await userEvent.click(form.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('button', { name: /keep editing/i })).toBeTruthy();
  });
});

describe('New Unit', () => {
  it('sends the GST unit code that was chosen', async () => {
    await open({ initialValues: filled });
    await toUnits();
    const form = await openDialog('New Unit');
    await userEvent.type(form.getByLabelText(/Unit Name/), 'Pair');
    await userEvent.click(form.getByLabelText(/GST Unit Code/));
    await userEvent.click(await screen.findByRole('option', { name: 'PRS' }));
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    await gone();
    expect(server.creates[0].body).toEqual({ name: 'Pair', decimals: 0, types: ['material'], uqc: 'PRS' });
  });

  it('saves for the current type, selects it and keeps what was typed', async () => {
    await open({ initialValues: { ...filled, otherUnits: [{ unit: 'Set', factor: '2' }] } });
    await toUnits();
    await userEvent.type(screen.getByLabelText(/Purchase Rate/), '12');
    const form = await openDialog('New Unit');
    await userEvent.type(form.getByLabelText(/Unit Name/), 'Pair');
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    await gone();
    expect(server.creates[0].body).toEqual({ name: 'Pair', decimals: 0, types: ['material'] });
    await waitFor(() => expect(field(/^Base Unit/).value).toBe('Pair'));
    expect(field(/Purchase Rate/).value).toBe('12');
    // The factor was for the old base unit.
    expect(field(/Quantity in Pair/).value).toBe('');
    await userEvent.type(field(/Quantity in Pair/), '3');
    await click('Save & Continue');
    await click('Add Item');
    await waitFor(() => expect(server.saves).toHaveLength(1));
    expect(server.saves[0].body).toMatchObject({ unitId: 'new-Pair', rate: '12' });
  });

  it('is offered only for its item types', async () => {
    await open({ initialValues: filled });
    await toUnits();
    const form = await openDialog('New Unit');
    await userEvent.type(form.getByLabelText(/Unit Name/), 'Shift');
    await userEvent.click(form.getByRole('checkbox', { name: 'Material' }));
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByText('Choose at least one item type')).toBeTruthy();
    await userEvent.click(form.getByRole('checkbox', { name: 'Labour' }));
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    await gone();
    // Not for materials, so the material keeps its unit.
    expect(field(/^Base Unit/).value).toBe('Metre (m)');
    await userEvent.click(field(/^Base Unit/));
    await screen.findByRole('option', { name: 'Kilogram (kg)' });
    expect(screen.queryByRole('option', { name: 'Shift' })).toBeNull();
    await userEvent.keyboard('{Escape}');
    await click('Back');
    await userEvent.click(field(/^Type/));
    await userEvent.click(await screen.findByRole('option', { name: 'Labour' }));
    await userEvent.click(field(/^Trade/));
    await userEvent.click(await screen.findByRole('option', { name: 'Electrician' }));
    await toUnits();
    await userEvent.click(field(/^Pay Basis/));
    expect(await screen.findByRole('option', { name: 'Shift' })).toBeTruthy();
  });

  it('does not offer an existing unit of another type', async () => {
    server.create = () => ({
      status: 409, data: { field: 'name', message: 'A unit with this name already exists', existingId: 'unit-Job' },
    });
    await open({ initialValues: filled });
    await toUnits();
    const form = await openDialog('New Unit');
    await userEvent.type(form.getByLabelText(/Unit Name/), 'job');
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByText(/It is not used for materials/)).toBeTruthy();
    expect(form.queryByRole('button', { name: 'Use Existing' })).toBeNull();
  });

  it('returns focus to the unit field on Escape', async () => {
    await open({ initialValues: filled });
    await toUnits();
    await openDialog('New Unit');
    await userEvent.keyboard('{Escape}');
    await gone();
    await waitFor(() => expect(document.activeElement).toBe(field(/^Base Unit/)));
  });
});
