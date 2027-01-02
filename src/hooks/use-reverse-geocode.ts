import { useEffect, useState } from 'react';

import { reverseGeocode, toGeoPick } from '@/services/geocoding';

export interface GeoPoint {
    lat: number;
    lng: number;
}

const addressCache = new Map<string, Promise<string | null>>();

const keyOf = ({ lat, lng }: GeoPoint): string => `${lat.toFixed(5)},${lng.toFixed(5)}`;

const lookUp = (point: GeoPoint): Promise<string | null> => {
    const key = keyOf(point);
    const cached = addressCache.get(key);
    if (cached) return cached;
    const pending = reverseGeocode(point.lat, point.lng)
        .then((result) => (result ? toGeoPick(result).formatted || null : null))
        .catch(() => {
            addressCache.delete(key);
            return null;
        });
    addressCache.set(key, pending);
    return pending;
};

/** The street address at a point, looked up once per point for the session. */
export function useReverseGeocode(point: GeoPoint | null) {
    const [address, setAddress] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(Boolean(point));
    const lat = point?.lat;
    const lng = point?.lng;

    useEffect(() => {
        if (lat === undefined || lng === undefined) {
            setAddress(null);
            setIsLoading(false);
            return;
        }
        let isCurrent = true;
        setIsLoading(true);
        lookUp({ lat, lng }).then((found) => {
            if (!isCurrent) return;
            setAddress(found);
            setIsLoading(false);
        });
        return () => {
            isCurrent = false;
        };
    }, [lat, lng]);

    return { address, isLoading };
}
