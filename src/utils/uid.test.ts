import { describe, it, expect, vi } from 'vitest';
import { uid } from './uid';

describe('uid', () => {
    it('still works where crypto.randomUUID is missing (http over the LAN)', () => {
        vi.stubGlobal('crypto', { getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto) });
        try {
            const a = uid();
            expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
            expect(uid()).not.toBe(a);
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
