import React, { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { Autocomplete, Chip, Dialog, DialogContent, MenuItem, Stack, TextField, Typography, Box } from '@mui/material';
import { AppIcon } from '@app/modules/common/components/ui/AppIcon';
import { BrandHeader } from '@/ds/patterns/brand-header';
import { Button } from '@/ds/ui/button';
import { getMyMeetingReminders, setMyMeetingReminders } from '@services/employee';
import { errorConfirmation, successConfirmation } from '@utils/modal';
import { apiErrorMessage } from '@app/pages/employee/tasks/taskDomain';

/**
 * The notice periods on offer.
 *
 * A short list of the answers people actually give, not a number box: "how many minutes
 * before?" is a question with about five real answers, and typing one is slower than picking
 * it. A day ahead is included because that is when you prepare, not when you walk in.
 */
export const REMINDER_CHOICES = [
    { minutes: 10, label: '10 minutes' },
    { minutes: 20, label: '20 minutes' },
    { minutes: 30, label: '30 minutes' },
    { minutes: 60, label: '1 hour' },
    { minutes: 120, label: '2 hours' },
    { minutes: 1440, label: '1 day' },
];

/**
 * The row of notice periods, shared by this dialog and the meeting form.
 *
 * Picked reads as filled, unpicked as an outline — the two states have to differ in more than
 * a shade, or a row of chips becomes a puzzle about which are on. A `sent` offset is shown
 * ticked and refuses to be unpicked: removing it would let it re-arm and buzz somebody a
 * second time about a meeting they have already been told about.
 */
/** "45 minutes", "3 hours", "2 days" — any offset, not only the presets. */
export const reminderLabel = (minutes: number) => {
    const preset = REMINDER_CHOICES.find((c) => c.minutes === minutes);
    if (preset) return preset.label;
    if (minutes % 1440 === 0) return `${minutes / 1440} day${minutes === 1440 ? '' : 's'}`;
    if (minutes % 60 === 0) return `${minutes / 60} hour${minutes === 60 ? '' : 's'}`;
    return `${minutes} minute${minutes === 1 ? '' : 's'}`;
};

const UNIT_MINUTES = { minutes: 1, hours: 60, days: 1440 } as const;
/** The server keeps reminders up to a week ahead. */
const MAX_REMINDER_MINUTES = 7 * 24 * 60;

/**
 * Notice periods as ONE multi-select dropdown (was a row of pills), with "Custom…" for any
 * other offset. Already-sent reminders show ticked and can't be removed — removing would re-arm
 * them and notify the person twice.
 */
export const ReminderChips: React.FC<{
    picked: number[];
    onChange: (next: number[]) => void;
    sent?: number[];
    disabled?: boolean;
}> = ({ picked, onChange, sent = [], disabled }) => {
    const [customOpen, setCustomOpen] = useState(false);
    const [amount, setAmount] = useState('15');
    const [unit, setUnit] = useState<keyof typeof UNIT_MINUTES>('minutes');
    const options = [...new Set([...REMINDER_CHOICES.map((c) => c.minutes), ...picked])].sort((a, b) => a - b);
    const customMinutes = Math.round(Number(amount) * UNIT_MINUTES[unit]);
    const customValid = Number.isFinite(customMinutes) && customMinutes > 0 && customMinutes <= MAX_REMINDER_MINUTES;

    return (
        <Stack spacing={1}>
            <Autocomplete
                multiple
                size="small"
                disableCloseOnSelect
                disabled={disabled}
                options={options}
                value={picked}
                onChange={(_, next) => {
                    // Sent ones stay: they can't be un-sent.
                    onChange([...new Set([...next, ...sent.filter((m) => picked.includes(m))])]);
                }}
                getOptionLabel={(m) => `${reminderLabel(m)} before`}
                getOptionDisabled={(m) => sent.includes(m)}
                renderTags={(value, getTagProps) => value.map((m, i) => (
                    <Chip
                        {...getTagProps({ index: i })}
                        key={m}
                        size="small"
                        label={`${reminderLabel(m)}${sent.includes(m) ? ' ✓' : ''}`}
                        onDelete={sent.includes(m) ? undefined : getTagProps({ index: i }).onDelete}
                    />
                ))}
                renderInput={(params) => (
                    <TextField
                        {...params}
                        placeholder={picked.length ? '' : 'No reminder — pick one or more'}
                        // Pick-only: there is nothing to type (custom offsets go through "Custom…").
                        inputProps={{ ...params.inputProps, readOnly: true, inputMode: 'none' }}
                        sx={{ '& input': { cursor: 'pointer', caretColor: 'transparent' } }}
                    />
                )}
            />
            {/* Custom sits outside the list: a separate, explicit action. */}
            {!customOpen && (
                <Button type="button" size="sm" variant="ghost" disabled={disabled} className="self-start" onClick={() => setCustomOpen(true)}>
                    + Custom reminder
                </Button>
            )}
            {customOpen && (
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    <TextField
                        size="small" type="number" value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        inputProps={{ min: 1, 'aria-label': 'Custom reminder amount' }}
                        sx={{ width: 90 }}
                    />
                    <TextField
                        select size="small" value={unit}
                        onChange={(e) => setUnit(e.target.value as keyof typeof UNIT_MINUTES)}
                        inputProps={{ 'aria-label': 'Custom reminder unit' }}
                        sx={{ width: 120 }}
                    >
                        {Object.keys(UNIT_MINUTES).map((u) => <MenuItem key={u} value={u}>{u}</MenuItem>)}
                    </TextField>
                    <Typography variant="body2" color="text.secondary">before</Typography>
                    <Button
                        type="button" size="sm" disabled={!customValid}
                        onClick={() => { onChange([...new Set([...picked, customMinutes])]); setCustomOpen(false); }}
                    >
                        Add
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setCustomOpen(false)}>Cancel</Button>
                    {!customValid && (
                        <Typography variant="caption" color="error">Up to 7 days before.</Typography>
                    )}
                </Stack>
            )}
        </Stack>
    );
};

export interface MeetingRemindersDialogProps {
    open: boolean;
    onClose: () => void;
    onSaved?: () => void;
    employeeId: string;
    meeting: { id: string; title: string; startDate: string } | null;
}

/**
 * "Remind me before this meeting."
 *
 * ─── YOURS, NOT THE MEETING'S ────────────────────────────────────────────────
 * Every person on a meeting sets their own. The organizer who needs twenty minutes to prepare
 * and the attendee who needs to walk down a corridor are both right, and one shared setting
 * makes one of them wrong — so this dialog only ever reads and writes the CALLER's reminders,
 * and is open to anyone on the meeting rather than to whoever may edit it.
 *
 * A reminder that has already fired is shown as sent and cannot be unpicked: removing it would
 * let it re-arm and buzz somebody a second time about a meeting they have already been told
 * about, which is the one thing a reminder must never do.
 */
const MeetingRemindersDialog: React.FC<MeetingRemindersDialogProps> = ({
    open, onClose, onSaved, employeeId, meeting,
}) => {
    const [picked, setPicked] = useState<number[]>([]);
    const [sent, setSent] = useState<number[]>([]);
    const [saving, setSaving] = useState(false);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!open || !meeting) return;
        let cancelled = false;
        setLoading(true);
        getMyMeetingReminders(meeting.id, employeeId)
            .then((res: any) => {
                if (cancelled) return;
                const rows = (res?.data ?? []) as Array<{ minutesBefore: number; sent: boolean }>;
                setPicked(rows.map((r) => r.minutesBefore));
                setSent(rows.filter((r) => r.sent).map((r) => r.minutesBefore));
            })
            .catch(() => { if (!cancelled) { setPicked([]); setSent([]); } })
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
        // Keyed on the meeting's ID, not the object: a re-render that hands us an equal-but-new
        // meeting must not refetch and wipe what the reader has just ticked.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, meeting?.id, employeeId]);

    const save = async () => {
        if (!meeting) return;
        setSaving(true);
        try {
            await setMyMeetingReminders(meeting.id, employeeId, picked);
            successConfirmation(picked.length ? 'Reminders saved' : 'Reminders turned off');
            onSaved?.();
            onClose();
        } catch (error) {
            errorConfirmation(apiErrorMessage(error, 'Could not save your reminders.'));
        } finally {
            setSaving(false);
        }
    };

    const startsIn = meeting ? dayjs(meeting.startDate) : null;
    const past = !!startsIn && startsIn.isBefore(dayjs());

    return (
        <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="xs" fullWidth
            PaperProps={{ sx: { borderRadius: 3, overflow: 'hidden' } }}>
            <BrandHeader
                size="compact"
                icon={<AppIcon name="notification-bing" className="fs-2" />}
                title="Remind me"
                subtitle={meeting
                    ? `${meeting.title} · ${dayjs(meeting.startDate).format('ddd DD MMM, h:mm A')}`
                    : undefined}
                onClose={saving ? undefined : onClose}
            />

            <DialogContent sx={{ p: 2.5 }}>
                <Typography variant="caption" sx={{ display: 'block', mb: 1.5, color: 'text.secondary' }}>
                    Only you get these. Everyone on the meeting sets their own.
                </Typography>

                {past && (
                    <Typography variant="caption" sx={{ display: 'block', mb: 1.5, color: 'warning.main' }}>
                        This meeting has already started, so new reminders will not fire.
                    </Typography>
                )}

                <ReminderChips picked={picked} onChange={setPicked} sent={sent} disabled={loading} />

                {sent.length > 0 && (
                    <Typography variant="caption" sx={{ display: 'block', mt: 1.5, color: 'text.secondary' }}>
                        Ticked reminders have already been sent and cannot be removed.
                    </Typography>
                )}

                <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 2.5 }}>
                    <Button type="button" variant="outline" onClick={onClose} disabled={saving}>cancel</Button>
                    <Button type="button" onClick={save} disabled={loading} loading={saving}>
                        {saving ? 'saving…' : 'save'}
                    </Button>
                </Stack>
            </DialogContent>
        </Dialog>
    );
};

export default MeetingRemindersDialog;
