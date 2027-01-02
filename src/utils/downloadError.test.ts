import { afterEach, describe, expect, it } from 'vitest';
import { downloadErrorMessage } from './downloadError';
import { securityPinBus } from './securityPinBus';

const AREA = 'finance.salary/my-salary' as const;
const blobFailure = (status: number, body: string) => ({
    response: { status, data: new Blob([body], { type: 'application/json' }) },
});

describe('downloadErrorMessage', () => {
    afterEach(() => securityPinBus.markAreaLocked(undefined, false));

    it('names the locked tab and brings its PIN screen back', async () => {
        securityPinBus.markAreaUnlocked(AREA, null, undefined, false);
        const error = blobFailure(403, JSON.stringify({ detail: 'x', meta: { code: 'SECURITY_LOCKED', area: AREA } }));
        expect(await downloadErrorMessage(error, 'Failed')).toBe(
            'My Salary is locked. Enter your security PIN there, then try again.',
        );
        expect(securityPinBus.getSnapshot().unlockedAreas[AREA]).toBeUndefined();
    });

    it("shows the server's own reason for any other failure", async () => {
        const error = blobFailure(404, JSON.stringify({ message: 'Not found', detail: 'Salary record not found' }));
        expect(await downloadErrorMessage(error, 'Failed')).toBe('Salary record not found');
    });

    it('falls back when there is no readable reason', async () => {
        expect(await downloadErrorMessage(blobFailure(502, '<html>'), 'Failed')).toBe('Failed');
        expect(await downloadErrorMessage(new Error('Network Error'), 'Failed')).toBe('Failed');
    });
});
