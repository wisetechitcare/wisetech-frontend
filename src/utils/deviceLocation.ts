/**
 * One read of the device position for office check-in.
 *
 * High accuracy first (the GPS chip). Indoors that often times out, and the old caller then
 * opened nothing — the employee could not check in at all. A network fix is the fallback:
 * coarser, but the fence only trusts its reported error up to the accuracy cap.
 */

export interface DeviceFix {
    latitude: number;
    longitude: number;
    /** Metres, as the browser reported it. Null when the reading had no usable accuracy. */
    accuracyMeters: number | null;
}

const PRECISE_TIMEOUT_MS = 7_000;
const COARSE_TIMEOUT_MS = 8_000;
const COARSE_MAX_AGE_MS = 2 * 60_000;

export function positionFromCoords(coords: Pick<GeolocationCoordinates, 'latitude' | 'longitude' | 'accuracy'>): DeviceFix {
    const accuracy = coords.accuracy;
    return {
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracyMeters: typeof accuracy === 'number' && Number.isFinite(accuracy) && accuracy >= 0 ? accuracy : null,
    };
}

function once(options: PositionOptions): Promise<GeolocationPosition> {
    return new Promise((resolve, reject) => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
            reject(new Error('This browser cannot share its location.'));
            return;
        }
        navigator.geolocation.getCurrentPosition(resolve, reject, options);
    });
}

/** Precise fix, then a network fix. Rejects only when both fail. */
export async function readDeviceFix(): Promise<DeviceFix> {
    try {
        const precise = await once({ enableHighAccuracy: true, timeout: PRECISE_TIMEOUT_MS, maximumAge: 0 });
        return positionFromCoords(precise.coords);
    } catch {
        const coarse = await once({ enableHighAccuracy: false, timeout: COARSE_TIMEOUT_MS, maximumAge: COARSE_MAX_AGE_MS });
        return positionFromCoords(coarse.coords);
    }
}
