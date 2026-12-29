import { describe, expect, it } from 'vitest';

import { PunchPurposeType } from '@constants/attendance';
import { attendancePurposeOf } from './attendance-purpose';

describe('attendancePurposeOf', () => {
    it('leads with the project name and keeps the number for the tooltip', () => {
        expect(attendancePurposeOf({
            purposeType: PunchPurposeType.PROJECT,
            purposeLabel: 'WT/PROJECT/22-23/325 - RNA Mirage',
            purposeSummary: 'Project: WT/PROJECT/22-23/325 - RNA Mirage — Site walk',
        })).toEqual({
            kind: 'Project',
            type: PunchPurposeType.PROJECT,
            text: 'RNA Mirage — Site walk',
            record: 'WT/PROJECT/22-23/325 - RNA Mirage',
        });
    });

    it('does not mistake part of an unnumbered name for a number', () => {
        expect(attendancePurposeOf({
            purposeType: PunchPurposeType.LEAD, purposeLabel: 'Kurla - Wing B', purposeSummary: 'Lead: Kurla - Wing B',
        })).toMatchObject({ text: 'Kurla - Wing B', record: null });
    });

    it('shows the typed reason for Other', () => {
        expect(attendancePurposeOf({
            purposeType: PunchPurposeType.OTHER, purposeLabel: null, purposeSummary: 'Other — Vendor visit',
        })?.text).toBe('Vendor visit');
    });

    it('shows older free-text remarks as a note, and nothing when none was stated', () => {
        expect(attendancePurposeOf({ purposeSummary: 'Client call' })).toMatchObject({ kind: 'Note', text: 'Client call' });
        expect(attendancePurposeOf({ purposeSummary: null })).toBeNull();
    });
});
