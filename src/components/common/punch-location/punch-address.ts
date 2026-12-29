import type { GeoPoint } from '@/hooks/use-reverse-geocode';

const FULL_ADDRESS_PARTS = 3;
const SHORT_NAME_PARTS = 2;

const addressParts = (text: string): string[] => text.split(',').map((part) => part.trim()).filter(Boolean);

export const mapsUrl = ({ lat, lng }: GeoPoint): string =>
    `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

export const formatCoords = ({ lat, lng }: GeoPoint): string => `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

/** The app saves the whole street address with a punch; a typed place name is shorter than that. */
export const isFullAddress = (text?: string | null): text is string =>
    Boolean(text && addressParts(text).length >= FULL_ADDRESS_PARTS);

/** "Swami Vivekanand Road, Jogeshwari West" out of the full street address. */
export const shortPlaceName = (address: string): string => addressParts(address).slice(0, SHORT_NAME_PARTS).join(', ');

/** A point from stored coordinates, or null for a punch typed in by hand (stored as 0, 0). */
export const toGeoPoint = (lat: unknown, lng: unknown): GeoPoint | null => {
    const la = Number(lat);
    const ln = Number(lng);
    return Number.isFinite(la) && Number.isFinite(ln) && (la !== 0 || ln !== 0) ? { lat: la, lng: ln } : null;
};
