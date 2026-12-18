// Mirrors `wisetech-backend/src/utils/meetingType.ts`, which enforces the same rule. Change both together.

export const MEETING_KINDS = ['PROJECT', 'GENERAL', 'SITE_VISIT'] as const;
/** The Project/General switch. A site visit is chosen up front, never switched to. */
export const MEETING_SWITCH_KINDS = ['PROJECT', 'GENERAL'] as const;
export type MeetingKind = (typeof MEETING_KINDS)[number];

export const isMeetingKind = (v: unknown): v is MeetingKind =>
    typeof v === 'string' && (MEETING_KINDS as readonly string[]).includes(v);

export const MEETING_KIND_META: Record<MeetingKind, { label: string; icon: string; hint: string }> = {
    PROJECT: {
        label: 'Project',
        icon: 'briefcase',
        hint: 'About a project or a lead, and shown on its record. Needs the project.',
    },
    GENERAL: {
        label: 'General',
        icon: 'people',
        hint: 'Anything else — a call with a contact, an internal sync. Needs nothing, but may still name a project and outside guests.',
    },
    SITE_VISIT: {
        label: 'Site Visit',
        icon: 'geolocation',
        hint: 'An on-site inspection of a project, numbered per project. Needs the project and the site location.',
    },
};

export interface MeetingKindLinks {
    projectId?: string;
    contactIds?: string[];
    location?: string;
}

/** What is still missing for this kind, as an instruction; null when the meeting can be saved. */
export const validateMeetingKind = (kind: MeetingKind, links: MeetingKindLinks): string | null => {
    switch (kind) {
        case 'PROJECT':
            return links.projectId ? null : 'Pick the project or lead this meeting is for.';
        case 'GENERAL':
            return null;
        case 'SITE_VISIT':
            if (!links.projectId) return 'Pick the project this site visit is for.';
            return links.location?.trim() ? null : 'Add the site location.';
    }
};

/** Rows from before the column existed have no type, so their project link decides. */
export const kindOfExisting = (
    meeting: { meetingType?: string | null; projectId?: string | null } | null | undefined,
): MeetingKind => {
    if (isMeetingKind(meeting?.meetingType)) return meeting.meetingType;
    return meeting?.projectId ? 'PROJECT' : 'GENERAL';
};
