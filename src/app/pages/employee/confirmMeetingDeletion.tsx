import { createElement, useRef, useState, type MutableRefObject } from 'react';
import { getMeetingDeletionImpact } from '@services/employee';
import { confirmDialog } from '@app/modules/common/components/ui/feedback';
import { showDialog } from '@app/modules/common/components/ui/dialogStore';
import { RadioGroup, RadioGroupItem } from '@/ds/ui/radio-group';
import { Label } from '@/ds/ui/label';
import { Textarea } from '@/ds/ui/textarea';

export interface MeetingDeletionChoice {
    deleteTimesheets: boolean;
    reason: string;
}

interface DeletionFormProps {
    title: string;
    timesheetCount: number;
    attendanceCount: number;
    agendaItemCount: number;
    minutesCount: number;
    choiceRef: MutableRefObject<MeetingDeletionChoice>;
}

function DeletionForm({ title, timesheetCount, attendanceCount, agendaItemCount, minutesCount, choiceRef }: DeletionFormProps) {
    const [mode, setMode] = useState<'keep' | 'delete'>('keep');
    const [reason, setReason] = useState<string>('');

    const handleModeChange = (v: string) => {
        const m = v as 'keep' | 'delete';
        setMode(m);
        choiceRef.current = { ...choiceRef.current, deleteTimesheets: m === 'delete' };
    };

    const handleReasonChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        setReason(e.target.value);
        choiceRef.current = { ...choiceRef.current, reason: e.target.value };
    };

    const records = [
        timesheetCount && `${timesheetCount} timesheet record${timesheetCount > 1 ? 's' : ''}`,
        attendanceCount && `${attendanceCount} attendance record${attendanceCount > 1 ? 's' : ''}`,
        agendaItemCount && `${agendaItemCount} agenda item${agendaItemCount > 1 ? 's' : ''}`,
        minutesCount && `${minutesCount} minute${minutesCount > 1 ? 's' : ''}`,
    ].filter(Boolean);

    return (
        <div className="grid gap-4 text-sm">
            <p className="text-muted-foreground">
                This meeting has {records.join(', ')} connected to it.
            </p>

            <RadioGroup value={mode} onValueChange={handleModeChange} className="grid gap-3">
                <label className="flex items-start gap-3 cursor-pointer rounded-lg border border-border p-3 has-[[data-state=checked]]:border-primary">
                    <RadioGroupItem value="keep" className="mt-0.5" />
                    <div>
                        <span className="font-medium">Keep timesheet records</span>
                        <p className="text-muted-foreground text-xs mt-0.5">
                            Timesheets will show as project work from &ldquo;{title}&rdquo;
                        </p>
                    </div>
                </label>
                <label className="flex items-start gap-3 cursor-pointer rounded-lg border border-border p-3 has-[[data-state=checked]]:border-destructive">
                    <RadioGroupItem value="delete" className="mt-0.5" />
                    <div>
                        <span className="font-medium">Delete all connected timesheet records</span>
                        <p className="text-muted-foreground text-xs mt-0.5">
                            {timesheetCount} timesheet record{timesheetCount > 1 ? 's' : ''} will be permanently removed
                        </p>
                    </div>
                </label>
            </RadioGroup>

            <div className="grid gap-1.5">
                <Label className="text-sm">Reason for deletion (optional)</Label>
                <Textarea
                    value={reason}
                    onChange={handleReasonChange}
                    placeholder="Why is this meeting being deleted?"
                    maxLength={300}
                    rows={2}
                />
            </div>
        </div>
    );
}

/**
 * Smart meeting deletion: checks for connected records and shows an appropriate dialog.
 *
 * - Zero timesheets → simple danger confirm (fast path).
 * - Has timesheets → radio choice (keep / delete records) + optional reason.
 *
 * Returns `null` if the user cancelled, otherwise the choice to pass to `deleteMeeting`.
 */
export async function confirmMeetingDeletion(meetingId: string): Promise<MeetingDeletionChoice | null> {
    let impact: Awaited<ReturnType<typeof getMeetingDeletionImpact>>;
    try {
        impact = await getMeetingDeletionImpact(meetingId);
    } catch {
        const confirmed = await confirmDialog({
            title: 'Delete this meeting?',
            text: 'This action cannot be undone.',
            confirmText: 'Delete',
            danger: true,
        });
        return confirmed ? { deleteTimesheets: false, reason: '' } : null;
    }

    if (impact.timesheetCount === 0) {
        const confirmed = await confirmDialog({
            title: 'Delete this meeting?',
            text: 'This action cannot be undone.',
            confirmText: 'Delete',
            danger: true,
        });
        return confirmed ? { deleteTimesheets: false, reason: '' } : null;
    }

    const choiceRef: MutableRefObject<MeetingDeletionChoice> = { current: { deleteTimesheets: false, reason: '' } };

    const result = await showDialog({
        variant: 'delete',
        title: `Delete "${impact.meetingTitle}"?`,
        messageNode: createElement(DeletionForm, { ...impact, title: impact.meetingTitle, choiceRef }),
        confirmLabel: 'Delete',
        cancelLabel: 'Cancel',
        danger: true,
    });

    return result.isConfirmed ? choiceRef.current : null;
}
