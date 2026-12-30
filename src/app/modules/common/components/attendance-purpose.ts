import { purposeNameOf } from '@/components/common/punch-purpose/punch-purpose-name';
import { PUNCH_PURPOSE_LABEL, PunchPurposeType } from '@constants/attendance';

export interface AttendancePurpose {
    /** What the chip says: "Project", "Lead", "Other", or "Note" for a row with only typed remarks. */
    kind: string;
    type: PunchPurposeType | null;
    /** The project or lead by name, then what the employee typed. */
    text: string;
    /** "WT/PROJECT/22-23/325 - RNA Mirage", when `text` leaves the number out. */
    record: string | null;
}

interface PurposeSource {
    purposeType?: PunchPurposeType | null;
    purposeLabel?: string | null;
    purposeSummary?: string | null;
}

/** A punch's purpose cut down to what fits a table cell; null when no one stated one. */
export const attendancePurposeOf = ({ purposeType, purposeLabel, purposeSummary }: PurposeSource): AttendancePurpose | null => {
    if (!purposeSummary) return null;
    if (!purposeType) return { kind: 'Note', type: null, text: purposeSummary, record: null };

    const kind = PUNCH_PURPOSE_LABEL[purposeType];
    const notePrefix = `${purposeLabel ? `${kind}: ${purposeLabel}` : kind} — `;
    const note = purposeSummary.startsWith(notePrefix) ? purposeSummary.slice(notePrefix.length) : null;
    const name = purposeLabel ? purposeNameOf(purposeLabel) : null;
    const text = [name, note].filter(Boolean).join(' — ');
    return { kind, type: purposeType, text, record: purposeLabel && name !== purposeLabel ? purposeLabel : null };
};
