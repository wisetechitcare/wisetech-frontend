import { describe, expect, it } from 'vitest';
import { PunchPurposeType } from '@constants/attendance';
import { EMPTY_PURPOSE, purposeFromSaved, purposePayload, purposeProblem, purposeText, withType } from '../punchPurpose';

const project = { type: PunchPurposeType.PROJECT, leadId: 'l1', label: 'WT/PROJECT/1 - Kurla', note: ' site walk ' };

describe('purposeProblem', () => {
    it('asks for the kind first, then the record, then the explanation for Other', () => {
        expect(purposeProblem(EMPTY_PURPOSE)).toEqual({ field: 'type', message: 'Choose what this attendance is for.' });
        expect(purposeProblem({ ...EMPTY_PURPOSE, type: PunchPurposeType.PROJECT })).toEqual({ field: 'record', message: 'Choose the project.' });
        expect(purposeProblem({ ...EMPTY_PURPOSE, type: PunchPurposeType.LEAD })).toEqual({ field: 'record', message: 'Choose the lead.' });
        expect(purposeProblem({ ...EMPTY_PURPOSE, type: PunchPurposeType.OTHER, note: '  ' })).toEqual({ field: 'note', message: 'Mention the purpose to continue.' });
    });

    it('is satisfied by a record, or by words for Other, and the note is otherwise optional', () => {
        expect(purposeProblem(project)).toBeNull();
        expect(purposeProblem({ ...project, note: '' })).toBeNull();
        expect(purposeProblem({ ...EMPTY_PURPOSE, type: PunchPurposeType.OTHER, note: 'Vendor visit' })).toBeNull();
    });
});

describe('withType', () => {
    it('drops the record chosen for the old kind and keeps the note', () => {
        expect(withType(project, PunchPurposeType.LEAD)).toEqual({ type: PunchPurposeType.LEAD, leadId: null, label: null, note: ' site walk ' });
    });

    it('is a no-op for the same kind, so choosing it again keeps the record', () => {
        expect(withType(project, PunchPurposeType.PROJECT)).toBe(project);
    });
});

describe('purposePayload', () => {
    it('sends the kind, the record id and the trimmed note, and never a label', () => {
        expect(purposePayload(project)).toEqual({ purposeType: 'PROJECT', purposeLeadId: 'l1', remarks: 'site walk' });
    });

    it('sends no record for Other and no note when there is none', () => {
        expect(purposePayload({ type: PunchPurposeType.OTHER, leadId: 'stale', label: 'stale', note: 'Vendor visit' }))
            .toEqual({ purposeType: 'OTHER', remarks: 'Vendor visit' });
        expect(purposePayload({ ...project, note: '' })).toEqual({ purposeType: 'PROJECT', purposeLeadId: 'l1' });
    });

    it('sends nothing before a kind is chosen', () => {
        expect(purposePayload(EMPTY_PURPOSE)).toEqual({});
    });
});

describe('purposeFromSaved', () => {
    it('starts a check-out from what the day already said', () => {
        expect(purposeFromSaved({ purposeType: PunchPurposeType.LEAD, purposeLeadId: 'l9', purposeLabel: 'WT/OFFER/9 - X', note: null }))
            .toEqual({ type: 'LEAD', leadId: 'l9', label: 'WT/OFFER/9 - X', note: '' });
        expect(purposeFromSaved(null)).toBe(EMPTY_PURPOSE);
    });
});

describe('purposeText', () => {
    it('says the kind and the name, then the note', () => {
        expect(purposeText({ purposeType: PunchPurposeType.PROJECT, purposeLabel: 'WT/PROJECT/1 - Kurla', remarks: 'Site walk' }))
            .toBe('Project: WT/PROJECT/1 - Kurla — Site walk');
        expect(purposeText({ purposeType: PunchPurposeType.LEAD, purposeLabel: 'WT/OFFER/2 - Pune' })).toBe('Lead: WT/OFFER/2 - Pune');
        expect(purposeText({ purposeType: PunchPurposeType.OTHER, remarks: 'Vendor visit' })).toBe('Other — Vendor visit');
    });

    it('leaves a request from before purposes were structured as it was', () => {
        expect(purposeText({ remarks: 'Forgot to punch out' })).toBe('Forgot to punch out');
        expect(purposeText({})).toBeNull();
    });
});
