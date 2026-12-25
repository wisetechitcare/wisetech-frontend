// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';

import ItemMasterPage from './ItemMasterPage';
import { fakeServer, renderWithQueries } from './test-server';

import { store } from '@redux/store';
import { fetchAuthzCapabilities } from '@redux/slices/authz';
import { DEFAULT_TENANT_PACKS } from '@constants/entitlements';

const io = vi.hoisted(() => vi.fn(() => ({ on: vi.fn(), connect: vi.fn(), disconnect: vi.fn() })));
vi.mock('socket.io-client', () => ({ io }));

const signIn = (read: boolean, write: boolean, psa = true) =>
  store.dispatch(
    fetchAuthzCapabilities.fulfilled(
      {
        tier: null,
        access: { 'purchase.items': { read, write } },
        keys: [],
        records: {},
        deniedTabs: [],
        packs: { ...DEFAULT_TENANT_PACKS, psa },
      },
      '',
    ),
  );

const open = () =>
  renderWithQueries(
    <Provider store={store}>
      <MemoryRouter>
        <ItemMasterPage />
      </MemoryRouter>
    </Provider>,
  );

const addItem = () => screen.queryByRole('button', { name: 'Add Item' });

beforeEach(() => {
  fakeServer();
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
