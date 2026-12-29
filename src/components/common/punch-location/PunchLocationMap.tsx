import { useEffect } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet';

import type { GeoPoint } from '@/hooks/use-reverse-geocode';

const PIN_ICON = L.divIcon({
    className: '',
    html: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="size-8 text-destructive drop-shadow-md"><path fill="currentColor" stroke="white" stroke-width="1.5" d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Z"/><circle cx="12" cy="9" r="2.6" fill="white"/></svg>',
    iconSize: [32, 32],
    iconAnchor: [16, 31],
});

const MAP_ZOOM = 16;
const DIALOG_SETTLE_MS = 250;

/** A dialog animates in, so the map measures its box again once the dialog has settled. */
function ResizeWhenSettled() {
    const map = useMap();
    useEffect(() => {
        const timer = window.setTimeout(() => map.invalidateSize(), DIALOG_SETTLE_MS);
        return () => window.clearTimeout(timer);
    }, [map]);
    return null;
}

interface PunchLocationMapProps {
    point: GeoPoint;
}

/** A still preview of one point. It takes no input, so a click falls through to the link around it. */
export function PunchLocationMap({ point }: PunchLocationMapProps) {
    const center: [number, number] = [point.lat, point.lng];
    return (
        <MapContainer
            center={center}
            zoom={MAP_ZOOM}
            className="pointer-events-none isolate z-0 h-36 w-full"
            attributionControl={false}
            zoomControl={false}
            dragging={false}
            scrollWheelZoom={false}
            doubleClickZoom={false}
            touchZoom={false}
            boxZoom={false}
            keyboard={false}
        >
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <Marker position={center} icon={PIN_ICON} interactive={false} keyboard={false} />
            <ResizeWhenSettled />
        </MapContainer>
    );
}
