import { afterEach, describe, expect, it, vi } from 'vitest';
import { readDeviceFix } from './deviceLocation';

function fix(latitude: number, longitude: number, accuracy: number): GeolocationPosition {
    return { coords: { latitude, longitude, accuracy } } as GeolocationPosition;
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('readDeviceFix', () => {
    it('uses the high-accuracy fix when it arrives', async () => {
        const getCurrentPosition = vi.fn((success: PositionCallback) => {
            success(fix(19.1, 72.8, 12));
        });
        vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } });

        await expect(readDeviceFix()).resolves.toEqual({ latitude: 19.1, longitude: 72.8, accuracyMeters: 12 });
        expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    });

    it('falls back to a network fix when the precise one fails', async () => {
        const getCurrentPosition = vi.fn((
            success: PositionCallback,
            error: PositionErrorCallback,
            options?: PositionOptions,
        ) => {
            if (options?.enableHighAccuracy) error({} as GeolocationPositionError);
            else success(fix(19.2, 72.9, 80));
        });
        vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } });

        await expect(readDeviceFix()).resolves.toEqual({ latitude: 19.2, longitude: 72.9, accuracyMeters: 80 });
        expect(getCurrentPosition).toHaveBeenCalledTimes(2);
    });
});
