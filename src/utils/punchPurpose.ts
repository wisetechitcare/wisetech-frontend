import { PUNCH_PURPOSE_LABEL, PunchPurposeType } from '@constants/attendance';
import type { PunchPurposeFields, SavedPunchPurpose } from '@models/employee';

/**
 * What an On-site or Hybrid punch is for, as the punch screen holds it: the kind, the project or
 * lead chosen (with the name it was chosen under), and the note. The server decides whether the
 * choice is allowed and writes the name; this only says whether the form is complete.
 */
export interface PunchPurposeValue {
    type: PunchPurposeType | null;
    leadId: string | null;
    label: string | null;
    note: string;
}

export type PurposeField = 'type' | 'record' | 'note';

export interface PurposeProblem {
    field: PurposeField;
    message: string;
}

export const EMPTY_PURPOSE: PunchPurposeValue = { type: null, leadId: null, label: null, note: '' };

export const NOTE_MAX = 200;

/** The kinds that name a record; Other is explained by its note. */
export const isReferenced = (type: PunchPurposeType | null): type is PunchPurposeType.PROJECT | PunchPurposeType.LEAD =>
    type === PunchPurposeType.PROJECT || type === PunchPurposeType.LEAD;

export const recordNoun = (type: PunchPurposeType.PROJECT | PunchPurposeType.LEAD): string =>
    type === PunchPurposeType.PROJECT ? 'project' : 'lead';

/** The day's saved purpose as a value, so a check-out starts from what the check-in said. */
export const purposeFromSaved = (saved: SavedPunchPurpose | null | undefined): PunchPurposeValue =>
    saved
        ? { type: saved.purposeType, leadId: saved.purposeLeadId, label: saved.purposeLabel, note: saved.note ?? '' }
        : EMPTY_PURPOSE;

/** A different kind drops the record chosen for the old one; the note stays. */
export const withType = (value: PunchPurposeValue, type: PunchPurposeType): PunchPurposeValue =>
    type === value.type ? value : { ...value, type, leadId: null, label: null };

/** What is still missing, in the order the form asks for it; null = complete. */
export const purposeProblem = (value: PunchPurposeValue): PurposeProblem | null => {
    if (!value.type) return { field: 'type', message: 'Choose what this attendance is for.' };
    if (isReferenced(value.type) && !value.leadId) {
        return { field: 'record', message: `Choose the ${recordNoun(value.type)}.` };
    }
    if (value.type === PunchPurposeType.OTHER && !value.note.trim()) {
        return { field: 'note', message: 'Mention the purpose to continue.' };
    }
    return null;
};

/** The fields a check-in or check-out sends: no label (the server writes it), no stray record. */
export const purposePayload = (value: PunchPurposeValue): PunchPurposeFields => {
    if (!value.type) return {};
    const note = value.note.trim();
    return {
        purposeType: value.type,
        ...(isReferenced(value.type) && value.leadId ? { purposeLeadId: value.leadId } : {}),
        ...(note ? { remarks: note } : {}),
    };
};

/**
 * A request's purpose in one line for a person to read: "Project: WT/PROJECT/1 - Kurla — site walk".
 * A request from before purposes were structured has none, so its remarks stand as they were.
 */
export const purposeText = (row: {
    purposeType?: PunchPurposeType | null;
    purposeLabel?: string | null;
    remarks?: string | null;
}): string | null => {
    if (!row.purposeType) return row.remarks || null;
    const kind = PUNCH_PURPOSE_LABEL[row.purposeType];
    const subject = row.purposeLabel ? `${kind}: ${row.purposeLabel}` : kind;
    return row.remarks ? `${subject} — ${row.remarks}` : subject;
};
