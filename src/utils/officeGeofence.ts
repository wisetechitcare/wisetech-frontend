/**
 * The office check-in fence, as one pure rule.
 *
 * Twin of wisetech-backend/src/services/attendance/officeGeofence.ts — the server enforces the
 * same rule on check-in, so this copy only decides whether the button is usable and what the
 * employee is told. Change both together.
 *
 * The radius is what the admin typed, in metres. Nothing multiplies it. A phone fix is not a
 * point, so the device's reported accuracy is added, and only up to
 * GPS_ACCURACY_CREDIT_CAP_METERS — the same cap the server enforces. Change both together.
 */
import { distanceInMeters } from '@utils/file';

/** Largest GPS error the fence will believe, in metres. Twin of the backend constant. */
export const GPS_ACCURACY_CREDIT_CAP_METERS = 100;

export type GeofenceVerdict = 'inside' | 'outside' | 'unconfigured' | 'misconfigured';

export interface GeoPoint {
    latitude: number;
    longitude: number;
}

export interface GeofenceResult {
    verdict: GeofenceVerdict;
    distanceMeters: number | null;
}

export const hasLocation = (p: GeoPoint | null | undefined): p is GeoPoint =>
    !!p &&
    Number.isFinite(p.latitude) &&
    Number.isFinite(p.longitude) &&
    !(p.latitude === 0 && p.longitude === 0);

/**
 * Inside when the distance to the branch pin is at most the radius plus capped GPS error.
 *
 * - 'unconfigured' — no radius set anywhere → no fence, nobody refused.
 * - 'misconfigured' — radius IS set but the branch center or the employee point is missing/0/0.
 *   The admin intended a fence but the data is incomplete → callers should BLOCK, not allow.
 * - 'inside' / 'outside' — fence is fully operational.
 */

/** A usable radius: a positive whole number of metres. 0, negatives and junk mean "not set". */
function toRadius(value: unknown): number | null {
    const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return null;
    return Math.round(n);
}

/**
 * Metres of GPS error to allow on top of the typed radius.
 * Twin of the backend: non-positive or junk adds nothing; anything above the cap counts as the cap.
 */
export function gpsAccuracyCreditMeters(accuracyMeters: unknown): number {
    const n = typeof accuracyMeters === 'string' && accuracyMeters.trim() !== ''
        ? Number(accuracyMeters)
        : accuracyMeters;
    if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return 0;
    return Math.min(GPS_ACCURACY_CREDIT_CAP_METERS, n);
}

function asPoint(value: unknown): GeoPoint | null {
    if (!value || typeof value !== 'object') return null;
    const raw = value as { latitude?: unknown; longitude?: unknown };
    const latitude = typeof raw.latitude === 'string' ? Number(raw.latitude) : raw.latitude;
    const longitude = typeof raw.longitude === 'string' ? Number(raw.longitude) : raw.longitude;
    if (typeof latitude !== 'number' || typeof longitude !== 'number') return null;
    return { latitude, longitude };
}

export function evaluateOfficeGeofence(input: {
    center: GeoPoint | null | undefined;
    point: GeoPoint | null | undefined;
    radiusMeters: number | null | undefined;
    /** Device-reported accuracy in metres. Capped; omitted means the typed radius exactly. */
    accuracyMeters?: number | null;
}): GeofenceResult {
    const radius = toRadius(input.radiusMeters);
    if (radius === null) {
        return { verdict: 'unconfigured', distanceMeters: null };
    }
    const center = asPoint(input.center);
    const point = asPoint(input.point);
    if (!hasLocation(center) || !hasLocation(point)) {
        return { verdict: 'misconfigured', distanceMeters: null };
    }
    const distance = distanceInMeters(
        center.latitude, center.longitude,
        point.latitude, point.longitude,
    );
    const allowed = radius + gpsAccuracyCreditMeters(input.accuracyMeters);
    return {
        verdict: distance <= allowed ? 'inside' : 'outside',
        distanceMeters: Math.round(distance),
    };
}

/** "On-site", "on site", "Onsite" → "onsite". Used only to find the built-in check-in methods. */
export function workingMethodKey(type?: string | null): string {
    return String(type ?? '').trim().toLowerCase().replace(/[\s_-]/g, '');
}

export type BuiltinWorkingMethod = 'office' | 'onsite' | 'hybrid';

/** The built-in method of this kind, wherever it sits in an alphabetically sorted list. */
export function findBuiltinWorkingMethod<T extends { type?: string | null }>(
    options: readonly T[],
    kind: BuiltinWorkingMethod,
): T | undefined {
    return options.find((option) => workingMethodKey(option.type) === kind);
}

/** "Office", "office", " OFFICE " → true. The working-methods table is user-editable. */
export function isOfficeWorkingMethod(type?: string | null): boolean {
    return String(type ?? '').trim().toLowerCase() === 'office';
}

/** The sentence an employee reads when the fence refuses them. Same wording as the server. */
export function outsideFenceMessage(result: GeofenceResult, radiusMeters: number, branchName?: string | null): string {
    const where = branchName ? branchName : 'your office';
    const away = result.distanceMeters !== null ? `You're about ${result.distanceMeters} m from ${where}. ` : '';
    return `${away}Office check-in works within ${radiusMeters} m of the office. Move closer, or choose another working method.`;
}

/** When a radius is set but the branch has no map pin or the device sent no coordinates. */
export function misconfiguredFenceMessage(branchName?: string | null, hasCenter?: boolean): string {
    if (!hasCenter) {
        const where = branchName ? `"${branchName}"` : 'Your branch';
        return `${where} has an office check-in radius set but no map coordinates. Ask your administrator to set the branch location.`;
    }
    return 'Could not read your location. Please enable GPS and try again.';
}
