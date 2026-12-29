import type { CSSProperties } from 'react';

import { Badge } from '@/ds/ui/badge';

import { toneStyle } from '@/ds/lib/tone';

export type PunchChipTone = 'indigo' | 'cyan' | 'green' | 'rose' | 'slate';

/** A soft chip: the tone's tint behind its own ink, in light and dark alike. */
const chipStyle = (tone: PunchChipTone): CSSProperties =>
    ({ ...toneStyle(tone), '--tone-ink-dark': 'var(--tone-ink)' }) as CSSProperties;

/** The label in front of a punch's purpose or place. One fixed width, so the text beside them lines up. */
export function PunchChip({ tone, label }: { tone: PunchChipTone; label: string }) {
    return (
        <Badge variant="tinted" style={chipStyle(tone)} className="h-4.5 w-14 shrink-0 justify-center px-1 text-2xs font-semibold">
            {label}
        </Badge>
    );
}
