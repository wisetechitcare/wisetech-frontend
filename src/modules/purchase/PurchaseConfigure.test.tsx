// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import PurchaseConfigure from './PurchaseConfigure';
import { fakeServer, renderWithQueries, stubPopupAnimations } from './test-server';

import { SAMPLE_LISTS } from './lists.fixtures';
import { toast } from '@/ds/ui/sonner';

vi.mock('@/ds/ui/sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

beforeAll(stubPopupAnimations);
let server: ReturnType<typeof fakeServer>;
beforeEach(() => {
  server = fakeServer();
  // Like the service, the next read of the lists has what was saved.
  server.taxSettings = (config) => {
    const saved = JSON.parse(config.data);
    server.lists = () => ({ status: 200, data: { ...SAMPLE_LISTS, ...saved } });
    return { status: 200, data: saved };
  };
  vi.clearAllMocks();
});
afterEach(cleanup);

const open = async () => {
  renderWithQueries(<PurchaseConfigure />);
  await screen.findByText('Non-GST');
};
/** Edit, Delete or Restore on the row of `name`. */
const press = async (action: string, name: string) => {
  const row = screen.getByTitle(name).parentElement!.parentElement!;
  await userEvent.click(within(row).getByRole('button', { name: action }));
};
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const rate = () => screen.getByLabelText(/GST Rate \(%\)/);
const treatment = () => screen.getByLabelText(/^Tax Treatment/);
const answer = async (name: string) =>
  userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name }));
const { taxTreatments, gstRates } = SAMPLE_LISTS;

it('adds a rate, and leaves the treatments as they were', async () => {
  await open();
  expect(gstRates.map(({ rate: one }) => !!screen.getByTitle(`${one}%`))).not.toContain(false);
  await click('New GST Rate');
  await userEvent.type(rate(), '12.50{Enter}');
  expect(await screen.findByTitle('12.5%')).toBeTruthy();
  expect(server.changes).toEqual([{ method: 'put', url: 'tax-settings', body: { taxTreatments, gstRates: [...gstRates, { rate: '12.5', defaultRate: null }] } }]);
  expect(toast.success).toHaveBeenCalledWith('GST Rate added');
});

it('changes a rate, and restores it', async () => {
  await open();
  await press('Edit', '18%');
  await userEvent.clear(rate());
  await userEvent.type(rate(), '28');
  await click('Update');
  expect(await screen.findByTitle('28%')).toBeTruthy();
  expect(server.changes[0].body).toEqual({
    taxTreatments, gstRates: gstRates.map((one) => (one.rate === '18' ? { rate: '28', defaultRate: '18' } : one)),
  });
  await press('Built in — restore 28% to its default', '28%');
  await answer('Restore Default');
  expect(await screen.findByTitle('18%')).toBeTruthy();
  expect(server.changes[1].body).toEqual({ taxTreatments, gstRates });
});

it.each([['0', /above 0/], ['101', /above 0/], ['1.234', /above 0/], ['18.0', /already there/]])('refuses %s as a new rate', async (typed, why) => {
  await open();
  await click('New GST Rate');
  await userEvent.type(rate(), `${typed}{Enter}`);
  expect(await screen.findByText(why)).toBeTruthy();
  expect(server.changes).toEqual([]);
});

it('adds a treatment in the person’s own words, then renames and deletes it', async () => {
  const id = 'own-1';
  const own = { id, name: 'Import Duty', hasRate: true, defaultName: null };
  server.taxSettings = (config) => {
    const { taxTreatments: sent, gstRates: rates } = JSON.parse(config.data);
    const saved = { taxTreatments: sent.map((one: object) => ({ id, defaultName: null, ...one })), gstRates: rates };
    server.lists = () => ({ status: 200, data: { ...SAMPLE_LISTS, ...saved } });
    return { status: 200, data: saved };
  };
  await open();
  await click('New Tax Treatment');
  await userEvent.type(treatment(), 'non-gst');
  await click('Save');
  expect(await screen.findByText(/already there/)).toBeTruthy();
  await userEvent.clear(treatment());
  await userEvent.type(treatment(), ' Import Duty ');
  await userEvent.click(screen.getByRole('checkbox', { name: /Has a GST Rate/ }));
  await click('Save');
  expect(await screen.findByTitle('Import Duty')).toBeTruthy();
  expect(server.changes[0].body).toEqual({ taxTreatments: [...taxTreatments, { name: 'Import Duty', hasRate: true }], gstRates });

  await press('Edit', 'Import Duty');
  expect(screen.queryByRole('checkbox')).toBeNull();
  await userEvent.clear(treatment());
  await userEvent.type(treatment(), 'Customs{Enter}');
  expect(await screen.findByTitle('Customs')).toBeTruthy();
  expect(server.changes[1].body).toEqual({ taxTreatments: [...taxTreatments, { ...own, name: 'Customs' }], gstRates });

  await press('Delete', 'Customs');
  await answer('Delete');
  await waitFor(() => expect(screen.queryByTitle('Customs')).toBeNull());
  expect(server.changes[2].body).toEqual({ taxTreatments, gstRates });
});

it('renames a built-in treatment and restores it, but offers no Delete', async () => {
  await open();
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  await press('Edit', 'GST');
  await userEvent.clear(treatment());
  await userEvent.type(treatment(), 'IGST{Enter}');
  expect(await screen.findByTitle('IGST')).toBeTruthy();
  await press('Built in — restore IGST to its default', 'IGST');
  await answer('Restore Default');
  expect(await screen.findByTitle('GST')).toBeTruthy();
  expect(server.changes[1].body).toEqual({ taxTreatments, gstRates });
  expect(toast.success).toHaveBeenLastCalledWith('GST restored');
});

it('stays open with the reason when a save fails', async () => {
  server.taxSettings = () => ({ status: 403 });
  await open();
  await click('New GST Rate');
  await userEvent.type(rate(), '12{Enter}');
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith('You don’t have permission to change these settings.'));
  expect((rate() as HTMLInputElement).value).toBe('12');
});

it('changes the code of a department that has no items yet, and says why it was refused', async () => {
  await open();
  const refusal = 'EL is already the code of Electrical';
  server.department = () => ({ status: 422, data: { validationError: [{ path: 'code', message: refusal }] } });
  const locked = within(screen.getByTitle('EL · Electrical').parentElement!.parentElement!);
  expect(locked.queryByRole('button', { name: 'Edit' })).toBeNull();
  await press('Edit', 'PL · Plumbing');
  const code = screen.getByLabelText(/^Department Code/);
  await userEvent.clear(code);
  await userEvent.type(code, 'e1l');
  await click('Save');
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith(refusal));
  server.department = () => ({ status: 200, data: {} });
  await userEvent.clear(code);
  await userEvent.type(code, 'pb');
  await click('Save');
  await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Plumbing items will start with PB'));
  expect(server.changes.map(({ url, body }) => [url, body])).toEqual([
    ['departments/category-Plumbing', { code: 'EL' }], ['departments/category-Plumbing', { code: 'PB' }],
  ]);
});
