import { describe, test, it, expect } from 'vitest';
import { joinAddress, mapsUrl } from './meeting-address';

// Real rows: some hold the full address and its parts, others only the parts.
describe('joinAddress', () => {
    test('a geocoded address does not repeat its own city, state and country', () => {
        expect(joinAddress([
            'Thakurwadi, Matheran, Karjat Taluka, Raigad, Maharashtra, 410102, India',
            '', '', 'Maharashtra', '410102', 'India',
        ])).toBe('Thakurwadi, Matheran, Karjat Taluka, Raigad, Maharashtra, 410102, India');
    });

    test('parts alone still assemble, for the rows that carry no full string', () => {
        expect(joinAddress(['', 'Mira Road', 'Thane', 'Maharashtra', '', 'India']))
            .toBe('Mira Road, Thane, Maharashtra, India');
    });

    test('keeps a part the full string genuinely omits', () => {
        expect(joinAddress([
            'Uran, Uran Subdistrict, Raigad, Maharashtra, 400702, India',
            'Beach Side', '', 'Maharashtra', '400702', 'India',
        ])).toBe('Uran, Uran Subdistrict, Raigad, Maharashtra, 400702, India, Beach Side');
    });

    test('blanks, nulls and undefined contribute nothing', () => {
        expect(joinAddress([null, undefined, '  ', ''])).toBe('');
        expect(joinAddress([])).toBe('');
    });

    test('is case-insensitive about repeats', () => {
        expect(joinAddress(['Mumbai, Maharashtra', 'MUMBAI', 'maharashtra'])).toBe('Mumbai, Maharashtra');
    });
});

describe('mapsUrl', () => {
    it('encodes the address as a maps query', () => {
        const url = mapsUrl('Sector 30A, Vashi, Navi Mumbai, Maharashtra 400703');
        expect(url).toBe('https://www.google.com/maps/search/?api=1&query=Sector%2030A%2C%20Vashi%2C%20Navi%20Mumbai%2C%20Maharashtra%20400703');
    });

    it('has no link for a missing or blank address', () => {
        expect(mapsUrl('')).toBeNull();
        expect(mapsUrl('   ')).toBeNull();
        expect(mapsUrl(null)).toBeNull();
        expect(mapsUrl(undefined)).toBeNull();
    });
});
