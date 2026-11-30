import { describe, expect, it } from 'vitest';
import { rosterIsPersisted } from './rosterPersisted';

describe('rosterIsPersisted', () => {
    it('treats a saved roster as the project’s own list, even when it is empty', () => {
        expect(rosterIsPersisted(true, 0)).toBe(true);
    });

    it('treats any existing row as saved, for projects written before the flag', () => {
        expect(rosterIsPersisted(false, 2)).toBe(true);
    });

    it('leaves an untouched project on the execution team', () => {
        expect(rosterIsPersisted(false, 0)).toBe(false);
        expect(rosterIsPersisted(null, 0)).toBe(false);
        expect(rosterIsPersisted(undefined, 0)).toBe(false);
    });
});
