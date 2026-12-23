import { describe, expect, it } from 'vitest';
import { candidateColumns } from '../candidateColumns';

const matches = (id: string, value: string[], applicant: object) => {
    const column = candidateColumns().find((c) => c.id === id)!;
    const filterFn = column.filterFn as unknown as (row: { original: object }, columnId: string, value: string[]) => boolean;
    return filterFn({ original: applicant }, id, value);
};

describe('candidate column filters', () => {
    it('reads the experience filter as a minimum', () => {
        expect(matches('experience', ['36'], { totalExperienceMonths: 48 })).toBe(true);
        expect(matches('experience', ['36'], { totalExperienceMonths: 24 })).toBe(false);
    });

    it('leaves the source pick to the server', () => {
        expect(matches('source', ['source-id'], { sourceId: 'source-id' })).toBe(true);
    });
});
