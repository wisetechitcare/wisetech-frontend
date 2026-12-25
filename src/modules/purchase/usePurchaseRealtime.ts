import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';

import { PURCHASE_LISTS_KEY, SIMILAR_ITEMS_KEY } from './usePurchaseLists';

const BACKEND_URL = (import.meta.env.VITE_APP_WISE_TECH_BACKEND as string | undefined) || '';
const SOCKET_PATH = '/api/v1/purchase/socket.io';
/** Refusals that asking again will not change. */
const FINAL_REFUSALS = ['Unauthorized', 'Forbidden'];
/** A busy or unwell server is asked again after this long, spread so screens do not return at once. */
const RETRY_MS = 15_000;
/** Changes are gathered for this long to twice it: an office shares one limit of calls a minute. */
const COALESCE_MS = 2_000;

/** Refetches what another person's change made stale. The service sends ids only. */
export function usePurchaseRealtime() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const socket = io(BACKEND_URL, {
      path: SOCKET_PATH,
      transports: ['websocket'],
      withCredentials: true,
      // A handshake refused for too many calls is retried by Socket.IO itself, so not often.
      reconnectionDelayMax: 30_000,
    });
    let retry: ReturnType<typeof setTimeout> | undefined;
    const refetch = (queryKey: readonly string[]) => void queryClient.invalidateQueries({ queryKey });
    const waiting = new Map<readonly string[], ReturnType<typeof setTimeout>>();
    /** Once for a burst of changes, and not at the same moment on every screen. */
    const soon = (queryKey: readonly string[]) => {
      if (waiting.has(queryKey)) return;
      const later = () => {
        waiting.delete(queryKey);
        refetch(queryKey);
      };
      waiting.set(queryKey, setTimeout(later, COALESCE_MS * (1 + Math.random())));
    };

    socket.on('purchase:lists.changed', () => soon(PURCHASE_LISTS_KEY));
    // A saved item changes what a name is similar to. A sub-category it added is a change of the lists.
    socket.on('purchase:items.changed', () => soon(SIMILAR_ITEMS_KEY));
    // Whatever changed while there was no connection was never announced.
    socket.on('connect', () => {
      refetch(PURCHASE_LISTS_KEY);
      refetch(SIMILAR_ITEMS_KEY);
    });
    // Socket.IO does not come back by itself after the server drops or refuses a socket.
    socket.on('disconnect', (reason) => {
      if (reason === 'io server disconnect') socket.connect();
    });
    socket.on('connect_error', (error) => {
      if (socket.active || FINAL_REFUSALS.includes(error.message)) return;
      clearTimeout(retry);
      retry = setTimeout(() => socket.connect(), RETRY_MS * (1 + Math.random()));
    });

    return () => {
      clearTimeout(retry);
      waiting.forEach(clearTimeout);
      socket.disconnect();
    };
  }, [queryClient]);
}
