import { Tooltip, TooltipContent, TooltipTrigger } from '@/ds/ui/tooltip';

import type { GeoPoint } from '@/hooks/use-reverse-geocode';
import { PunchChip, type PunchChipTone } from './PunchChip';
import { formatCoords, isFullAddress, mapsUrl, shortPlaceName } from './punch-address';

export enum PunchSide {
    IN = 'In',
    OUT = 'Out',
}

export interface PunchPlace {
    side: PunchSide;
    place?: string | null;
    coords: GeoPoint | null;
}

interface PlaceLine {
    label: string;
    tone: PunchChipTone;
    punch: PunchPlace;
    name: string;
}

const SIDE_TONE: Record<PunchSide, PunchChipTone> = {
    [PunchSide.IN]: 'green',
    [PunchSide.OUT]: 'rose',
};

const nameOf = ({ place, coords }: PunchPlace): string => {
    const name = place?.trim();
    if (name) return isFullAddress(name) ? shortPlaceName(name) : name;
    return coords ? formatCoords(coords) : '';
};

/** One line per punch; check-in and check-out at the same place share a line. */
const linesOf = (punches: PunchPlace[]): PlaceLine[] => {
    const lines = punches
        .map((punch) => ({ punch, name: nameOf(punch), label: punch.side, tone: SIDE_TONE[punch.side] }))
        .filter((line) => line.name);
    const [first, second] = lines;
    if (lines.length === 2 && first.name === second.name) {
        return [{ ...first, label: `${PunchSide.IN} · ${PunchSide.OUT}`, tone: 'slate' }];
    }
    return lines;
};

function PlaceLink({ line }: { line: PlaceLine }) {
    const { punch, name, label, tone } = line;
    const fullAddress = punch.place?.trim() || name;
    const content = (
        <>
            <PunchChip tone={tone} label={label} />
            <span className="min-w-0 truncate leading-4.5 underline-offset-4 group-hover:underline">{name}</span>
        </>
    );

    return (
        <Tooltip>
            <TooltipTrigger
                render={
                    punch.coords ? (
                        <a
                            href={mapsUrl(punch.coords)}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${label} location: ${fullAddress}. Opens in Google Maps`}
                            className="group flex min-w-0 items-center gap-2 text-xs text-foreground hover:text-primary"
                        />
                    ) : (
                        <span className="flex min-w-0 items-center gap-2 text-xs" />
                    )
                }
            >
                {content}
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">{fullAddress}</TooltipContent>
        </Tooltip>
    );
}

/** Each punch's place, linked to Google Maps — the compact form for a table cell. */
export function PunchLocationLinks({ punches }: { punches: PunchPlace[] }) {
    const lines = linesOf(punches);
    if (!lines.length) return <span className="text-muted-foreground">—</span>;
    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            {lines.map((line) => (
                <PlaceLink key={line.label} line={line} />
            ))}
        </div>
    );
}
