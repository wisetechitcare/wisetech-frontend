/**
 * Joins the parts of an address, skipping any already said: some sources send the full address and its parts.
 *
 * shortcut: a plain substring test, so "Thane" is also dropped after "Thanewadi"; compare whole parts if that matters.
 */
export const joinAddress = (parts: Array<string | null | undefined>): string => {
    const kept: string[] = [];
    for (const raw of parts) {
        const part = String(raw ?? '').trim();
        if (!part) continue;
        if (kept.join(', ').toLowerCase().includes(part.toLowerCase())) continue;
        kept.push(part);
    }
    return kept.join(', ').trim();
};

/** Maps' text search, because meetings store no coordinates. Null for an empty address. */
export const mapsUrl = (address?: string | null): string | null => {
    const q = String(address ?? '').trim();
    if (!q) return null;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
};
