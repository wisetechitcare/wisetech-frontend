// Mirrors `wisetech-backend/src/utils/meetingMode.ts`, which enforces the same rule. Change both together.

export const MEETING_MODES = ['ONLINE', 'OFFLINE', 'HYBRID'] as const;
export type MeetingMode = (typeof MEETING_MODES)[number];

export const isMeetingMode = (v: unknown): v is MeetingMode =>
    typeof v === 'string' && (MEETING_MODES as readonly string[]).includes(v);

export const MEETING_MODE_META: Record<MeetingMode, { label: string; icon: string; hint: string }> = {
    ONLINE: {
        label: 'Online',
        icon: 'video',
        hint: 'Everyone joins on a link.',
    },
    OFFLINE: {
        label: 'Offline',
        icon: 'geolocation',
        hint: 'Everyone is in the same room.',
    },
    HYBRID: {
        label: 'Hybrid',
        icon: 'hybrid',
        hint: 'Some in the room, some on the link — so give both.',
    },
};

/** Both are true for HYBRID. */
export const modeHasLink = (mode: MeetingMode): boolean => mode !== 'OFFLINE';
export const modeHasPlace = (mode: MeetingMode): boolean => mode !== 'ONLINE';

/** For the screens that still read the old flag. A hybrid meeting counts as online: it has a link. */
export const isOnlineFor = (mode: MeetingMode): boolean => modeHasLink(mode);

/** Rows from before the column existed have no mode. None of them can be HYBRID. */
export const modeOfExisting = (
    meeting: { meetingMode?: string | null; isOnline?: boolean | null } | null | undefined,
): MeetingMode => {
    if (isMeetingMode(meeting?.meetingMode)) return meeting.meetingMode;
    return meeting?.isOnline ? 'ONLINE' : 'OFFLINE';
};

/** Where the meeting is, as one line. A hybrid one names the room and says it is hybrid. */
export const meetingWhere = (mode: MeetingMode, location?: string | null): string => {
    const place = location?.trim();
    if (mode === 'ONLINE') return MEETING_MODE_META.ONLINE.label;
    if (mode === 'OFFLINE') return place || MEETING_MODE_META.OFFLINE.label;
    return place ? `${MEETING_MODE_META.HYBRID.label} · ${place}` : MEETING_MODE_META.HYBRID.label;
};
