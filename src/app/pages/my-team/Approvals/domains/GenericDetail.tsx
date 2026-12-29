import { Box, Stack, Typography } from '@mui/material';
import { KTIcon } from '@metronic/helpers';
import { Badge } from '@/ds/ui/badge';
import { GlassDialog, WtButton, tonePair } from '@app/modules/common/components/ui';
import { BrandHeader } from '@/ds/patterns/brand-header';
import { DynamicIcon } from '@/ds/ui/dynamic-icon';
import { PunchLocationCard } from '@/components/common/punch-location/PunchLocationCard';
import { PunchPurposeCard } from '@/components/common/punch-purpose/PunchPurposeCard';
import { formatDate } from '@utils/dateFormats';
import { summarise } from '../InboxItem';
import { getApprovalDomain } from './registry';
import type { ApprovalDetailProps } from './types';

/**
 * The detail view for a domain that has no canonical one of its own.
 *
 * The registry lets a domain omit `Detail`, and used to say such a domain "degrades gracefully to
 * the row's expandable panel". That panel belonged to the old list layout. Once the queue became a
 * card grid there was nothing left to degrade to, so clicking an attendance, task, project,
 * requisition or offer card set the detail state and rendered nothing at all — a dead click with
 * no dialog and no error.
 *
 * This renders what the queue already knows — the row summary, who it is from, where it is in its
 * chain — and carries the same Approve/Reject the card offers, so a decision is still one click
 * from the thing being decided. It is deliberately generic: registering a real `Detail` for a
 * domain still wins, and nothing else changes.
 */
export default function GenericDetail({
    step, onClose, canDecide, onApprove, onReject,
}: ApprovalDetailProps) {
    const domain = getApprovalDomain(step.instance.workflowType);
    const summary = summarise(step);
    const pair = tonePair(domain?.tone ?? 'brand');
    /**
     * Only ever open http(s).
     *
     * `window.open` runs a `javascript:` URL in THIS page's origin, so a link whose href
     * reached us from tenant data would execute with the approver's session — a recruiter
     * escalating into an approver, which is the one boundary this screen exists to hold.
     * Today's only producer is a presigned S3 link the server mints, so this rejects
     * nothing in practice; it is here so the next producer of `ItemSummary.link` cannot
     * quietly reintroduce the hole. Anything unrecognised fails closed.
     */
    const doc = summary.link && /^https?:\/\//i.test(summary.link.url) ? summary.link : null;

    const requester = step.instance.employee?.users
        ? `${step.instance.employee.users.firstName} ${step.instance.employee.users.lastName}`.trim()
        : 'Employee';
    const submitted = (step.requestDetails as any)?.submittedAt ?? step.instance.createdAt;

    return (
        <GlassDialog
            open
            onClose={onClose}
            maxWidth="sm"
            fullWidth
            header={
                <BrandHeader
                    title={summary.title}
                    subtitle={`${requester}${submitted ? ` · submitted ${formatDate(submitted)}` : ''}`}
                    icon={<DynamicIcon name={domain?.icon ?? 'information'} />}
                    onClose={onClose}
                />
            }
        >
            <Stack gap={1.75} sx={{ p: { xs: 1.5, sm: 2 }, minWidth: 0 }}>
                <Stack direction="row" gap={0.75} flexWrap="wrap" alignItems="center">
                    <Badge variant={domain?.tone ?? 'brand'}>{domain?.label ?? 'Request'}</Badge>
                    {step.instance.totalLevels > 1 && (
                        <Badge variant='neutral'>{`Level ${step.instance.currentLevel} of ${step.instance.totalLevels}`}</Badge>
                    )}
                    {summary.chips?.map((c) => <Badge variant={c.tone} key={c.label}>{c.label}</Badge>)}
                </Stack>

                {/* Labelled rows where the domain provides them. A modal has the room to say
                    which value is which, and "2026.08.18 · 12:01 → 19:15 · 7h 14m" on one line
                    still asks the reader to work out what each number is. */}
                {summary.rows?.length ? (
                    <Stack gap={0.75} sx={{ p: 1.25, borderRadius: '10px', bgcolor: 'action.hover' }}>
                        {summary.rows.map((r) => (
                            <Stack key={r.label} direction="row" gap={1.5} alignItems="baseline" sx={{ minWidth: 0 }}>
                                <Typography sx={{
                                    fontSize: 10.5, fontWeight: 800, letterSpacing: '.06em',
                                    textTransform: 'uppercase', color: 'text.secondary',
                                    width: 82, flex: 'none',
                                }}>
                                    {r.label}
                                </Typography>
                                <Typography sx={{
                                    fontSize: 13.5, fontWeight: 700, color: 'text.primary',
                                    fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere',
                                }}>
                                    {r.value}
                                </Typography>
                            </Stack>
                        ))}
                    </Stack>
                ) : summary.facts.length > 0 && (
                    <Typography sx={{ fontSize: 13.5, color: 'text.primary', fontWeight: 600 }}>
                        {summary.facts.join(' · ')}
                    </Typography>
                )}

                {summary.purpose && <PunchPurposeCard {...summary.purpose} />}

                {summary.locations?.map((location) => (
                    <PunchLocationCard key={location.label} {...location} />
                ))}

                {summary.value && (
                    <Typography sx={{ fontSize: 20, fontWeight: 800, color: pair.fg, fontVariantNumeric: 'tabular-nums' }}>
                        {summary.value}
                    </Typography>
                )}

                {/* The requester's own words. For most of these domains — an attendance
                    correction, a leave-shaped request — this IS the thing being judged. */}
                {summary.note && !summary.purpose && (
                    <Box sx={{ p: 1.25, borderRadius: '10px', bgcolor: 'action.hover', minWidth: 0 }}>
                        <Typography sx={{
                            fontSize: 10.5, fontWeight: 800, letterSpacing: '.06em',
                            textTransform: 'uppercase', color: 'text.secondary', mb: 0.5,
                        }}>
                            {summary.noteLabel ?? 'Reason'}
                        </Typography>
                        <Typography sx={{ fontSize: 13, lineHeight: 1.55, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                            {summary.note}
                        </Typography>
                    </Box>
                )}

                {/* The document being decided on — today only an offer letter. The API has
                    always returned it and nothing rendered it, so an approver had to leave the queue
                    and open the candidate's record to read what they were signing.
                    Same button, icon and label as recruitment/OfferPanel, which opens this exact
                    URL: the letter should not look like a different thing depending on which
                    screen you reached it from. window.open rather than an <a> because WtButton is
                    pinned to HTMLButtonElement, and OfferPanel already settled that. Audit L3. */}
                {doc && (
                    <WtButton
                        size="small"
                        ghost
                        onClick={() => window.open(doc.url, '_blank', 'noopener,noreferrer')}
                        startIcon={<KTIcon iconName="cloud-download" className="fs-6" />}
                        sx={{ alignSelf: 'flex-start' }}
                    >
                        {doc.label}
                    </WtButton>
                )}

                {step.waitingOn?.name && (
                    <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                        {step.waitingOn.role === 'EMPLOYEE' ? 'Waiting on ' : 'Next: '}
                        <Box component="span" sx={{ fontWeight: 700, color: 'text.primary' }}>
                            {step.waitingOn.name}
                        </Box>
                    </Typography>
                )}

                {canDecide && (onApprove || onReject) && (
                    <Stack direction="row" gap={1} sx={{ pt: 0.5 }}>
                        {/* Same tones as the queue card and LeaveDetail — a grey "Reject" beside a
                            brand-blue "Approve" read as the cancel button of the dialog. */}
                        {onApprove && (
                            <WtButton size="small" tone="success" onClick={onApprove} sx={{ flex: 1 }}>Approve</WtButton>
                        )}
                        {onReject && (
                            <WtButton size="small" tone="danger" onClick={onReject} sx={{ flex: 1 }}>Reject</WtButton>
                        )}
                    </Stack>
                )}
            </Stack>
        </GlassDialog>
    );
}
