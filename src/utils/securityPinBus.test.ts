import { afterEach, describe, expect, it } from 'vitest';
import { securityPinBus } from './securityPinBus';

const AREA = 'app.roles-permissions' as const;

describe('securityPinBus.waitForUnlock after leaving a protected tab', () => {
    afterEach(() => securityPinBus.cancel());

    it('fails a late read without opening the prompt', async () => {
        securityPinBus.registerGate(AREA)();
        await expect(securityPinBus.waitForUnlock(AREA, 'get')).rejects.toThrow('Unlock cancelled');
        expect(securityPinBus.getSnapshot().pending).toBe(false);
    });

    it('prompts for a write and lets it finish once unlocked', async () => {
        securityPinBus.registerGate(AREA)();
        const save = securityPinBus.waitForUnlock(AREA, 'put');
        expect(securityPinBus.getSnapshot()).toMatchObject({ pending: true, pendingArea: AREA });
        securityPinBus.markAreaUnlocked(AREA, null, undefined, false);
        await expect(save).resolves.toBeUndefined();
    });
});
