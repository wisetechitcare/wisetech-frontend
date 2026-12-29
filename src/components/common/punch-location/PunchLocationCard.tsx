import { ExternalLink, MapPin } from 'lucide-react';

import { IconBox } from '@/ds/patterns/icon-box';
import { Item, ItemActions, ItemContent, ItemDescription, ItemHeader, ItemTitle } from '@/ds/ui/item';
import { Skeleton } from '@/ds/ui/skeleton';
import { PunchLocationMap } from './PunchLocationMap';

import { useReverseGeocode, type GeoPoint } from '@/hooks/use-reverse-geocode';
import { formatCoords, isFullAddress, mapsUrl, shortPlaceName } from './punch-address';

export interface PunchLocation {
    /** Which punch this was, e.g. "Check-in location". */
    label: string;
    /** The place name saved with the punch, when there is one. */
    place?: string | null;
    coords: GeoPoint | null;
}

/**
 * Where a punch was made: a map preview, the saved place name, and the street address at that point.
 * The whole card is one link to Google Maps, so the location itself is what the reader clicks.
 */
export function PunchLocationCard({ label, place, coords }: PunchLocation) {
    const placeName = place?.trim() || null;
    const savedAddress = isFullAddress(placeName) ? placeName : null;
    const { address: foundAddress, isLoading } = useReverseGeocode(savedAddress ? null : coords);
    const address = savedAddress ?? foundAddress;
    const shortName = address ? shortPlaceName(address) : null;
    const title = (savedAddress ? shortName : placeName) ?? shortName ?? (coords ? formatCoords(coords) : 'Location not recorded');
    const showAddress = Boolean(address && address !== title);

    const body = (
        <>
            <IconBox icon={<MapPin />} tone="danger" size="sm" />
            <ItemContent className="min-w-0 gap-0.5">
                <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</span>
                <ItemTitle className="line-clamp-2 font-semibold">{title}</ItemTitle>
                {coords && isLoading && !address && <Skeleton className="h-4 w-4/5" />}
                {showAddress && <ItemDescription className="line-clamp-3 text-xs">{address}</ItemDescription>}
                {coords && <span className="text-xs text-muted-foreground tabular-nums">{formatCoords(coords)}</span>}
            </ItemContent>
        </>
    );

    if (!coords) {
        return <Item variant="outline" size="sm">{body}</Item>;
    }

    return (
        <Item
            variant="outline"
            size="sm"
            className="overflow-hidden pt-0"
            render={
                <a
                    href={mapsUrl(coords)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${label}: ${title}. Opens in Google Maps`}
                />
            }
        >
            <ItemHeader className="-mx-3.5 border-b">
                <PunchLocationMap point={coords} />
            </ItemHeader>
            {body}
            <ItemActions className="self-start text-muted-foreground">
                <ExternalLink className="size-4" aria-hidden />
            </ItemActions>
        </Item>
    );
}
