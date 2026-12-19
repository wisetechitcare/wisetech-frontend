import { useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { AutoGrid, GlassDialog, GlassDialogActions, IconBox, OptionCard, TRIO } from '@app/modules/common/components/ui';
import { BrandHeader } from '@/ds/patterns/brand-header';
import { DynamicIcon } from '@/ds/ui/dynamic-icon';
import { useDiscardConfirm } from '@app/modules/common/components/ui/useDiscardConfirm';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/ds/ui/button';
import MeetingFormBody, { type MeetingFormBodyHandle, type MeetingFormBodyProps } from './MeetingFormBody';
import { MEETING_KIND_META, type MeetingKind } from '@/lib/utils/meetings/meeting-types';
import { SeriesScope, useSeriesScope } from '@/components/meetings/SeriesScope';

/**
 * The meeting dialog — a PLAIN white sheet.
 *
 * ─── NO GLASS HERE, ON PURPOSE ───────────────────────────────────────────────
 * `GlassDialog` is still the shell, for its scroll region, its phone full-screen and its
 * transition — but its frosted Paper and gradient header are overridden back to a plain white
 * surface. The glass reads well over a dashboard; over a dense scheduling form with a timeline
 * beside it, a translucent panel puts whatever is behind the modal underneath the very grid a
 * person is trying to read a clash off.
 *
 * The day-timeline column that used to sit beside the form is gone. It answered a question
 * ("does this clash?") that the form was not asking often enough to earn a permanent third of
 * the dialog, and it pushed the form itself into a narrow strip. `MeetingAvailability` is left
 * in the tree — it is a self-contained reader of a start/end and a participant list, so it can
 * be dropped back in wherever that question does get asked.
 */
export interface MeetingDialogProps extends Pick<MeetingFormBodyProps, 'selectedDateTimeInfo' | 'defaultProjectId' | 'lockProject' | 'leadName' | 'defaultExternalParticipant' | 'editing'> {
    open: boolean;
    onClose: () => void;
    onSaved?: () => void;
}

/** The first question on a NEW booking: an ordinary meeting, or a numbered site visit. */
const KIND_CHOICES: Array<{ kind: MeetingKind; title: string; caption: string; icon: string; trio: (typeof TRIO)[keyof typeof TRIO] }> = [
    { kind: 'PROJECT', title: 'Meeting', caption: 'Project or general — online, in person or hybrid.', icon: 'calendar', trio: TRIO.blue },
    { kind: 'SITE_VISIT', title: 'Site Visit', caption: 'On-site project inspection, numbered per project.', icon: MEETING_KIND_META.SITE_VISIT.icon, trio: TRIO.amber },
];

export default function MeetingDialog({ open, onClose, onSaved, ...bodyProps }: MeetingDialogProps) {
    const bodyRef = useRef<MeetingFormBodyHandle>(null);
    const [saving, setSaving] = useState(false);
    // Edits and lead bookings skip the question: the kind is already known.
    const asksKind = !bodyProps.editing && !bodyProps.leadName;
    const [chosenKind, setChosenKind] = useState<MeetingKind | null>(null);
    useEffect(() => { if (!open) setChosenKind(null); }, [open]);
    const choosing = asksKind && !chosenKind;
    const siteVisit = chosenKind === 'SITE_VISIT' || bodyProps.editing?.meetingType === 'SITE_VISIT';
    // Cancel, the X, a backdrop click and Escape all route through this: with changes it asks
    // first, without it simply closes. A successful save closes directly (below).
    const discard = useDiscardConfirm(() => !!bodyRef.current?.isDirty(), onClose, {
        title: bodyProps.editing ? 'Discard your changes?' : 'Discard this meeting?',
        message: bodyProps.editing
            ? 'Your edits to this meeting have not been saved.'
            : 'The details you entered will be lost.',
    });
    const requestClose = saving ? undefined : discard.requestClose;
    // A new booking came from the Meeting / Site Visit choice: the footer button goes back to it (the X still
    // closes everything). Going back drops the form, so typed details are confirmed away first.
    const canGoBack = asksKind && !!chosenKind;
    const back = useDiscardConfirm(() => !!bodyRef.current?.isDirty(), () => setChosenKind(null), {
        title: 'Go back and discard this meeting?',
        message: 'The details you entered will be lost.',
    });

    const seriesScope = useSeriesScope();
    const submit = async () => {
        // Editing one occurrence of a repeating meeting: ask how far the change reaches.
        const series = bodyRef.current?.series();
        let scope: SeriesScope | undefined;
        if (bodyProps.editing && (series?.isSeries || series?.ruleChanged)) {
            const picked = series.isSeries
                ? await seriesScope.ask({ title: 'Edit recurring event', allowThis: !series.ruleChanged })
                : SeriesScope.ALL;
            if (!picked) return;
            scope = picked;
        }
        setSaving(true);
        try {
            if (await bodyRef.current?.submit(scope)) { onSaved?.(); onClose(); }
        } finally {
            setSaving(false);
        }
    };

    return (
        <GlassDialog
            open={open}
            onClose={requestClose}
            // Narrow while choosing, like the Leads pickers; full width for the form.
            // Narrower and taller than before: ~900px wide, up to the full viewport height.
            maxWidth={choosing ? "sm" : "md"}
            // The Meeting / Site Visit choice is a small centred popup on phones; the form is full screen.
            mobileFullScreen={!choosing}
            // The Repeat dropdowns and the "this / following / all" question open in portals
            // outside this dialog; a focus trap would pull focus back and leave the form stuck.
            disableEnforceFocus
            plain
            preset={choosing ? "form" : "default"}
            header={
                <BrandHeader
                    size="compact"
                    icon={<DynamicIcon name="calendar-add" />}
                    // The header says which of the two things this is. A form pre-filled with
                    // somebody's meeting under a heading that says "Schedule Meeting" is the kind of
                    // detail that makes people close a dialog to check.
                    title={bodyProps.editing
                        ? (siteVisit ? 'Edit Site Visit' : 'Edit Meeting')
                        : bodyProps.leadName ? 'New Lead Meeting'
                            : siteVisit ? 'New Site Visit' : 'Schedule Meeting'}
                    onClose={requestClose}
                />
            }
        >

            <Box
                className="min-h-0 flex-1"
                sx={{ minWidth: 0, overflowY: 'auto', px: 2.5, py: 2 }}
            >
                {choosing ? (
                    // Same option cards as the Leads choosers (OptionCard in an AutoGrid).
                    <AutoGrid min={210} gap={12} stretch>
                        {KIND_CHOICES.map((c) => (
                            <OptionCard
                                key={c.kind}
                                label={c.title}
                                caption={c.caption}
                                color={c.trio.c}
                                leading={<IconBox icon={c.icon} trio={c.trio} size={56} fs="fs-1" />}
                                selected={false}
                                onClick={() => setChosenKind(c.kind)}
                            />
                        ))}
                    </AutoGrid>
                ) : (
                    <MeetingFormBody
                        ref={bodyRef}
                        onSaved={onSaved}
                        {...bodyProps}
                        initialKind={chosenKind ?? undefined}
                    />
                )}
            </Box>

            {!choosing && <GlassDialogActions
                sx={{
                    // Side by side and full height on phones too: stacked thin bars invited mis-taps.
                    flexDirection: 'row',
                    '& > :not(style) ~ :not(style)': { ml: { xs: 0, sm: 1 } },
                    gap: 1.5,
                    py: 1.5,
                }}
            >
                <Button
                    type="button" variant="outline" size="lg"
                    onClick={canGoBack ? back.requestClose : discard.requestClose}
                    disabled={saving} className="h-11 shrink-0 flex-1 sm:flex-none"
                >
                    {canGoBack ? <><ArrowLeft data-icon="inline-start" /> Back</> : 'Cancel'}
                </Button>
                <Button
                    type="button"
                    onClick={submit}
                    loading={saving}
                    size="lg"
                    className="h-11 shrink-0 flex-[2] sm:min-w-[160px] sm:flex-none"
                >
                    {saving ? 'Saving…' : bodyProps.editing ? 'Save changes' : siteVisit ? 'Create site visit' : 'Create meeting'}
                </Button>
            </GlassDialogActions>}
            {discard.dialog}
            {back.dialog}
            {seriesScope.dialog}
        </GlassDialog>
    );
}
