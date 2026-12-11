import { io, Socket } from 'socket.io-client';

const BACKEND_URL = import.meta.env.VITE_APP_WISE_TECH_BACKEND as string;

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(BACKEND_URL, {
      transports: ['websocket'],
      path: '/socket.io/',
      // Send the httpOnly auth cookie with the handshake. The server now DERIVES
      // room membership from that session instead of trusting a client-supplied
      // employee id, so without this a socket authenticates as nobody and receives
      // no personal events — approvals, notifications — at all.
      //
      // Cross-origin deployments (app and API on different domains) additionally
      // need COOKIE_SAME_SITE=none on the server, the same condition the HTTP auth
      // cookie already depends on.
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socket.on('connect', () => {
      console.log('[Socket] Connected:', socket!.id);
    });
    socket.on('connect_error', (err) => {
      console.error('[Socket] Connection error:', err.message);
    });
    socket.on('disconnect', (reason) => {
      console.warn('[Socket] Disconnected:', reason);
      // The server drops a user's sockets when a password change ends their sessions, and the client
      // never reconnects on its own after that. Reconnecting re-runs the handshake: a current session
      // gets its rooms back, an ended one connects as nobody.
      if (reason === 'io server disconnect') socket?.connect();
    });
  }
  return socket;
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
