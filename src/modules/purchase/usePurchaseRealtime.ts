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

/** Refetches what another person's change made stale. The service sends ids only. */
export function usePurchaseRealtime() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const socket = io(BACKEND_URL, { path: SOCKET_PATH, transports: ['websocket'], withCredentials: true });
    let retry: ReturnType<typeof setTimeout> | undefined;
    const lists = () => void queryClient.invalidateQueries({ queryKey: PURCHASE_LISTS_KEY });
    // A saved item may have added a sub-category, and changes what a name is similar to.
    const items = () => {
      lists();
      void queryClient.invalidateQueries({ queryKey: SIMILAR_ITEMS_KEY });
    };

    socket.on('purchase:lists.changed', lists);
    socket.on('purchase:items.changed', items);
    // Whatever changed while there was no connection was never announced.
    socket.on('connect', items);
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
      socket.disconnect();
    };
  }, [queryClient]);
}
