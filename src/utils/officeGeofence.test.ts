/**
 * Twin of the backend's officeGeofence tests — same cases, so the button and the server agree.
 */
import { describe, expect, it } from 'vitest';
import { evaluateOfficeGeofence, findBuiltinWorkingMethod, GPS_ACCURACY_CREDIT_CAP_METERS, isOfficeWorkingMethod, misconfiguredFenceMessage, outsideFenceMessage } from './officeGeofence';

// A branch pin, and points due north of it. 0.0001° of latitude is ~11.1 m.
const office = { latitude: 19.076, longitude: 72.8777 };
const north = (metres: number) => ({ latitude: office.latitude + metres / 111_195, longitude: office.longitude });

describe('the radius is exactly what the admin typed', () => {
    it('inside the radius is inside', () => {
        expect(evaluateOfficeGeofence({ center: office, point: north(10), radiusMeters: 12 }).verdict).toBe('inside');
    });
    it('exactly on the radius is inside ("within 12 m")', () => {
        expect(evaluateOfficeGeofence({ center: office, point: north(11.99), radiusMeters: 12 }).verdict).toBe('inside');
    });
    it('one step past the radius is outside when the phone reports no GPS error', () => {
        expect(evaluateOfficeGeofence({ center: office, point: north(13), radiusMeters: 12 }).verdict).toBe('outside');
    });
    it('a 12 m setting fences at 12 m, not 72 m (the hidden ×6 is gone)', () => {
        expect(evaluateOfficeGeofence({ center: office, point: north(60), radiusMeters: 12 }).verdict).toBe('outside');
    });
});

describe('reported GPS error counts, and only up to the cap', () => {
    it('a fix whose accuracy reaches the pin is inside', () => {
        expect(evaluateOfficeGeofence({ center: office, point: north(60), radiusMeters: 12, accuracyMeters: 50 }).verdict).toBe('inside');
    });
    it('does not bring back the hidden ×6 when no accuracy is reported', () => {
        expect(evaluateOfficeGeofence({ center: office, point: north(60), radiusMeters: 12, accuracyMeters: 0 }).verdict).toBe('outside');
    });
    it('a claimed accuracy of kilometres cannot open the fence past the cap', () => {
        expect(evaluateOfficeGeofence({
            center: office,
            point: north(12 + GPS_ACCURACY_CREDIT_CAP_METERS - 1),
            radiusMeters: 12,
            accuracyMeters: 50_000,
        }).verdict).toBe('inside');
        expect(evaluateOfficeGeofence({
            center: office,
            point: north(12 + GPS_ACCURACY_CREDIT_CAP_METERS + 30),
            radiusMeters: 12,
            accuracyMeters: 50_000,
        }).verdict).toBe('outside');
    });
    it('accepts decimal strings for the branch pin', () => {
        expect(evaluateOfficeGeofence({
            center: { latitude: '19.076' as unknown as number, longitude: '72.8777' as unknown as number },
            point: north(10),
            radiusMeters: 12,
        }).verdict).toBe('inside');
    });
});

describe('the Office card is found by name, not by list position', () => {
    const options = [
        { id: 'field', type: 'Field' },
        { id: 'hybrid', type: 'Hybrid' },
        { id: 'office', type: 'Office' },
        { id: 'site', type: 'On-site' },
    ];
    it('still finds Office when another method sorts first', () => {
        expect(findBuiltinWorkingMethod(options, 'office')?.id).toBe('office');
        expect(findBuiltinWorkingMethod(options, 'onsite')?.id).toBe('site');
        expect(findBuiltinWorkingMethod(options, 'hybrid')?.id).toBe('hybrid');
    });
    it('treats "On site" and "On-site" as the same built-in', () => {
        expect(findBuiltinWorkingMethod([{ id: 'a', type: 'On site' }], 'onsite')?.id).toBe('a');
    });
});

describe('no radius means no fence — nobody refused', () => {
    it('null or zero radius is unconfigured', () => {
        expect(evaluateOfficeGeofence({ center: office, point: north(9000), radiusMeters: null }).verdict).toBe('unconfigured');
        expect(evaluateOfficeGeofence({ center: office, point: north(9000), radiusMeters: 0 }).verdict).toBe('unconfigured');
    });
});

describe('radius set but data incomplete is misconfigured — BLOCKS', () => {
    it('branch center is 0/0', () => {
        expect(evaluateOfficeGeofence({ center: { latitude: 0, longitude: 0 }, point: north(10), radiusMeters: 12 }).verdict).toBe('misconfigured');
    });
    it('no GPS reading from the device', () => {
        expect(evaluateOfficeGeofence({ center: office, point: undefined, radiusMeters: 12 }).verdict).toBe('misconfigured');
    });
    it('no branch pin at all', () => {
        expect(evaluateOfficeGeofence({ center: null, point: north(10), radiusMeters: 12 }).verdict).toBe('misconfigured');
    });
});

describe('labels and wording', () => {
    it('matches the editable Office label loosely', () => {
        expect(isOfficeWorkingMethod(' OFFICE ')).toBe(true);
        expect(isOfficeWorkingMethod('Hybrid')).toBe(false);
    });
    it('says how far, the limit, and what to do', () => {
        const r = evaluateOfficeGeofence({ center: office, point: north(140), radiusMeters: 12 });
        expect(outsideFenceMessage(r, 12, 'Andheri')).toBe(
            "You're about 140 m from Andheri. Office check-in works within 12 m of the office. Move closer, or choose another working method.",
        );
    });
    it('says what to fix when the branch has no pin', () => {
        expect(misconfiguredFenceMessage('Andheri', false)).toContain('no map coordinates');
    });
    it('says to enable GPS when the device has no reading', () => {
        expect(misconfiguredFenceMessage('Andheri', true)).toContain('enable GPS');
    });
});
