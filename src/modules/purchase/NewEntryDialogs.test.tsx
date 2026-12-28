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
  await waitFor(() => expect(field(/^Category/).disabled).toBe(false));
};
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const dialog = () => screen.findByRole('dialog', { name: 'New Unit' });
const gone = () =>
  waitFor(() => expect(screen.queryByRole('dialog', { name: 'New Unit' })).toBeNull());
const openDialog = async () => {
  await userEvent.click(field(/^(Base Unit|Unit|Pay Basis)/));
  await userEvent.click(await screen.findByRole('option', { name: 'New Unit' }));
  return within(await dialog());
};
const toUnits = async () => {
  await click('Save & Continue');
  await screen.findByLabelText(/^(Base Unit|Unit|Pay Basis)/);
};
const filled = { category: 'Electrical', name: 'Cable', unit: 'Metre (m)', gstRate: '18' };

describe('New Unit', () => {
  it('is offered with Write only, and a category never: those are the company types', async () => {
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

  it('is offered whatever is typed, and leaves the chosen unit alone', async () => {
    await open({ initialValues: filled });
    await toUnits();
    await userEvent.clear(field(/^Base Unit/));
    await userEvent.type(field(/^Base Unit/), 'zzz');
    await waitFor(() => expect(screen.getAllByRole('option').map((row) => row.textContent)).toEqual(['New Unit']));
    await userEvent.click(screen.getByRole('option', { name: 'New Unit' }));
    await userEvent.click(within(await dialog()).getByRole('button', { name: 'Cancel' }));
    await gone();
    // Neither the typed text nor the entry's own label is left behind as if it were a unit.
    await waitFor(() => expect(field(/^Base Unit/).value).toBe(''));
  });

  it('can be reached with the keyboard', async () => {
    await open({ initialValues: filled });
    await toUnits();
    field(/^Base Unit/).focus();
    await userEvent.keyboard('{ArrowDown}');
    const entry = await screen.findByRole('option', { name: 'New Unit' });
    // Past the units, wherever the menu starts.
    for (let presses = 0; presses < 8 && !entry.hasAttribute('data-highlighted'); presses += 1) {
      await userEvent.keyboard('{ArrowDown}');
    }
    expect(entry.hasAttribute('data-highlighted')).toBe(true);
    await userEvent.keyboard('{Enter}');
    expect(await dialog()).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    await gone();
    await waitFor(() => expect(field(/^Base Unit/).value).toBe('Metre (m)'));
  });

  it('is in the menu at once, before the lists are read again, and clears the error', async () => {
    await open({ initialValues: { ...filled, unit: '' } });
    await toUnits();
    await click('Add Item');
    expect(await screen.findByText('Choose a unit')).toBeTruthy();
    const form = await openDialog();
    // From here on the server never answers with its lists.
    const create = server.create;
    server.create = (config) => {
      const reply = create(config);
      server.lists = () => new Promise(() => {});
      return reply;
    };
    await userEvent.type(form.getByLabelText(/Unit Name/), '  Pair ');
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    await gone();
    await waitFor(() => expect(field(/^Base Unit/).value).toBe('Pair'));
    expect(screen.queryByText('Choose a unit')).toBeNull();
    await userEvent.click(field(/^Base Unit/));
    expect(await screen.findByRole('option', { name: 'Pair' })).toBeTruthy();
  });

  it('needs a name, and shows what the server refuses on its field', async () => {
    server.create = () => ({ status: 422, data: { validationError: [{ path: 'name', message: 'Invalid value' }] } });
    await open({ initialValues: filled });
    await toUnits();
    const form = await openDialog();
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByText('Enter a unit name')).toBeTruthy();
    expect(server.creates).toHaveLength(0);
    await userEvent.type(form.getByLabelText(/Unit Name/), 'Pair');
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByText('Invalid value')).toBeTruthy();
  });

  it('offers the existing unit on a 409, even one the screen did not have yet', async () => {
    const theirs = { id: 'theirs', name: 'Pair', decimals: 0, types: [ItemType.MATERIAL], group: 'Other' };
    server.create = () => {
      server.lists = () => ({ status: 200, data: { ...SAMPLE_LISTS, units: [...SAMPLE_LISTS.units, theirs] } });
      return { status: 409, data: { field: 'name', message: 'A unit with this name already exists', existingId: 'theirs' } };
    };
    await open({ initialValues: filled });
    await toUnits();
    const form = await openDialog();
    await userEvent.type(form.getByLabelText(/Unit Name/), 'pair');
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByText('A unit with this name already exists')).toBeTruthy();
    await userEvent.click(form.getByRole('button', { name: 'Use Existing' }));
    await gone();
    await waitFor(() => expect(field(/^Base Unit/).value).toBe('Pair'));
  });

  it('keeps the name after a failed save, and asks before discarding it', async () => {
    server.create = () => ({ status: 503 });
    await open({ initialValues: filled });
    await toUnits();
    const form = await openDialog();
    await userEvent.type(form.getByLabelText(/Unit Name/), 'Pair');
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(server.creates).toHaveLength(1));
    expect((form.getByLabelText(/Unit Name/) as HTMLInputElement).value).toBe('Pair');
    await userEvent.click(form.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('button', { name: /keep editing/i })).toBeTruthy();
  });

  it('sends the GST unit code that was chosen', async () => {
    await open({ initialValues: filled });
    await toUnits();
    const form = await openDialog();
    await userEvent.type(form.getByLabelText(/Unit Name/), 'Pair');
    await userEvent.click(form.getByLabelText(/GST Unit Code/));
    await userEvent.click(await screen.findByRole('option', { name: 'PRS' }));
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    await gone();
    expect(server.creates[0].body).toEqual({ name: 'Pair', decimals: 0, types: ['material'], uqc: 'PRS' });
  });

  it('saves for the current type, selects it and keeps what was typed', async () => {
    await open({ initialValues: filled });
    await toUnits();
    await userEvent.type(screen.getByLabelText(/^Rate per/), '12');
    const form = await openDialog();
    await userEvent.type(form.getByLabelText(/Unit Name/), 'Pair');
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    await gone();
    expect(server.creates[0].body).toEqual({ name: 'Pair', decimals: 0, types: ['material'] });
    await waitFor(() => expect(field(/^Base Unit/).value).toBe('Pair'));
    expect(field(/^Rate per/).value).toBe('12');
    await click('Add Item');
    await waitFor(() => expect(server.saves).toHaveLength(1));
    expect(server.saves[0].body).toMatchObject({ unitId: 'new-Pair', rate: '12' });
  });

  it('is offered only for its item types', async () => {
    await open({ initialValues: filled });
    await toUnits();
    const form = await openDialog();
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
    cleanup();
    await open({ initialValues: { ...filled, type: ItemType.LABOUR, category: 'Electrical' } });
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
    const form = await openDialog();
    await userEvent.type(form.getByLabelText(/Unit Name/), 'job');
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByText(/It is not used for materials/)).toBeTruthy();
    expect(form.queryByRole('button', { name: 'Use Existing' })).toBeNull();
  });

  it('returns focus to the unit field on Escape', async () => {
    await open({ initialValues: filled });
    await toUnits();
    await openDialog();
    await userEvent.keyboard('{Escape}');
    await gone();
    await waitFor(() => expect(document.activeElement).toBe(field(/^Base Unit/)));
  });
});
