// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';

import AddItemWizard from './AddItemWizard';
import { SAMPLE_LISTS } from './lists.fixtures';
import { fakeServer, renderWithQueries } from './test-server';
import { PURCHASE_LISTS_KEY, SIMILAR_ITEMS_KEY } from './usePurchaseLists';
import { usePurchaseRealtime } from './usePurchaseRealtime';

const socket = vi.hoisted(() => {
  const handlers = new Map<string, (arg?: unknown) => void>();
  return {
    handlers,
    active: true,
    on: vi.fn((event: string, handler: (arg?: unknown) => void) => void handlers.set(event, handler)),
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
});
const io = vi.hoisted(() => vi.fn());
vi.mock('socket.io-client', () => ({ io }));

beforeAll(() => {
  // jsdom lacks what the kit Select's popup uses to animate (same stand-ins as AddItemWizard.test).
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
let listCalls: number;
let lists: typeof SAMPLE_LISTS;
beforeEach(() => {
  server = fakeServer();
  listCalls = 0;
  lists = SAMPLE_LISTS;
  server.lists = () => {
    listCalls += 1;
    return { status: 200, data: lists };
  };
  socket.handlers.clear();
  socket.active = true;
  vi.clearAllMocks();
  io.mockReturnValue(socket);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const receive = (event: string, arg?: unknown) => act(() => socket.handlers.get(event)!(arg));

function Screen() {
  usePurchaseRealtime();
  return <AddItemWizard show onClose={vi.fn()} />;
}

/** A change is refetched after a short, random wait. */
const LATER = { timeout: 6_000 };

const open = async () => {
  const view = renderWithQueries(<Screen />);
  await waitFor(() => expect((screen.getByLabelText(/^Category/) as HTMLInputElement).disabled).toBe(false));
  return view;
};

const addCategory = () => {
  lists = {
    ...SAMPLE_LISTS,
    categories: [...SAMPLE_LISTS.categories, { id: 'category-Solar', type: SAMPLE_LISTS.categories[0].type, name: 'Solar', parentId: null }],
  };
};

describe('usePurchaseRealtime', () => {
  it('connects to the purchase socket with the session cookie', async () => {
    await open();
    expect(io).toHaveBeenCalledTimes(1);
    expect(io.mock.calls[0][1]).toMatchObject({
      path: '/api/v1/purchase/socket.io', transports: ['websocket'], withCredentials: true,
      // A handshake refused for too many calls is retried by Socket.IO itself, so not often.
      reconnectionDelayMax: 30_000,
    });
  });

  it('gives an open wizard a new category without losing what was typed', async () => {
    await open();
    await userEvent.type(screen.getByLabelText(/Item Name/), 'Panel');
    addCategory();
    receive('purchase:lists.changed', { ids: ['category-Solar'] });
    await waitFor(() => expect(listCalls).toBe(2), LATER);
    await userEvent.click(screen.getByLabelText(/^Category/));
    expect(await screen.findByRole('option', { name: 'Solar' })).toBeTruthy();
    expect((screen.getByLabelText(/Item Name/) as HTMLInputElement).value).toBe('Panel');
  });

  it('refetches similar names after a saved item, and not the lists', async () => {
    await open();
    const invalidate = vi.spyOn(QueryClient.prototype, 'invalidateQueries');
    vi.useFakeTimers();
    receive('purchase:items.changed', { ids: ['item-1'] });
    act(() => vi.advanceTimersByTime(10_000));
    expect(invalidate.mock.calls).toEqual([[{ queryKey: SIMILAR_ITEMS_KEY }]]);
  });

  it('waits a moment and refetches once for a burst of changes', async () => {
    const view = await open();
    const invalidate = vi.spyOn(QueryClient.prototype, 'invalidateQueries');
    vi.useFakeTimers();
    for (let n = 0; n < 5; n++) {
      receive('purchase:items.changed', { ids: [`item-${n}`] });
      receive('purchase:lists.changed', { ids: [`category-${n}`] });
    }
    expect(invalidate).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(10_000));
    expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey).sort()).toEqual(
      [PURCHASE_LISTS_KEY, SIMILAR_ITEMS_KEY],
    );

    // A later change is not swallowed by the earlier one, and nothing is left after the screen closes.
    receive('purchase:lists.changed', { ids: ['category-9'] });
    act(() => vi.advanceTimersByTime(10_000));
    expect(invalidate).toHaveBeenCalledTimes(3);
    receive('purchase:lists.changed', { ids: ['category-10'] });
    view.unmount();
    act(() => vi.advanceTimersByTime(10_000));
    expect(invalidate).toHaveBeenCalledTimes(3);
  });

  it('refetches after a reconnect, for what was missed', async () => {
    await open();
    addCategory();
    receive('connect');
    await waitFor(() => expect(listCalls).toBe(2));
  });

  it('connects again when the server drops it, and not for other reasons', async () => {
    await open();
    receive('disconnect', 'transport close');
    expect(socket.connect).not.toHaveBeenCalled();
    receive('disconnect', 'io server disconnect');
    expect(socket.connect).toHaveBeenCalledTimes(1);
  });

  it('tries again later after a passing refusal, and stops at a final one', async () => {
    const view = await open();
    vi.useFakeTimers();
    socket.active = false;
    for (const message of ['Unauthorized', 'Forbidden']) receive('connect_error', new Error(message));
    act(() => vi.advanceTimersByTime(60_000));
    expect(socket.connect).not.toHaveBeenCalled();

    receive('connect_error', new Error('Service Unavailable'));
    act(() => vi.advanceTimersByTime(5_000));
    expect(socket.connect).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(30_000));
    expect(socket.connect).toHaveBeenCalledTimes(1);

    // Socket.IO is already retrying a connection that never opened.
    socket.active = true;
    receive('connect_error', new Error('websocket error'));
    act(() => vi.advanceTimersByTime(60_000));
    expect(socket.connect).toHaveBeenCalledTimes(1);

    socket.active = false;
    receive('connect_error', new Error('Too Many Requests'));
    view.unmount();
    expect(socket.disconnect).toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(60_000));
    expect(socket.connect).toHaveBeenCalledTimes(1);
  });
});
