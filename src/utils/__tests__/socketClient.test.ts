// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

const handlers = new Map<string, (reason: string) => void>();
const fakeSocket = {
  on: vi.fn((event: string, handler: (reason: string) => void) => { handlers.set(event, handler); }),
  connect: vi.fn(),
  disconnect: vi.fn(),
};
vi.mock('socket.io-client', () => ({ io: vi.fn(() => fakeSocket) }));

describe('socketClient', () => {
  it('reconnects when the server drops the socket (a password change ended the session)', async () => {
    const { getSocket } = await import('../socketClient');
    getSocket();
    handlers.get('disconnect')?.('io server disconnect');
    expect(fakeSocket.connect).toHaveBeenCalledTimes(1);
  });

  it('leaves other disconnects to the built-in reconnection', async () => {
    fakeSocket.connect.mockClear();
    handlers.get('disconnect')?.('transport close');
    expect(fakeSocket.connect).not.toHaveBeenCalled();
  });
});
