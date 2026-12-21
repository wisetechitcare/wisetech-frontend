import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Box, Stack, Typography, CircularProgress, LinearProgress, DialogContent, Link as MuiLink } from "@mui/material";
import { Pencil, UserCheck, FileDown, FileText, ExternalLink, ArrowRight, Briefcase, Trash2 } from "lucide-react";
import { Badge } from '@/ds/ui/badge';
import { BrandHeader } from "@/ds/patterns/brand-header";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";
import { Tooltip } from "@/ds/ui/tooltip";
import {
    GlassDialog,
    WtField,
    SettingsSection,
    TRIO,
    toast,
    confirmDialog,
    WtEmptyState,
} from "@app/modules/common/components/ui";
import Button from "@/components/common/button/Button";
import IconButton from "@/components/common/button/IconButton";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import type { RootState } from "@redux/store";
import { queryKeys } from "@/lib/queryKeys";
import { COPY } from "./terms";
import { formatCurrency } from "@utils/currency";
import { formatDate, formatDateTime } from "@utils/dateFormats";
import { apiErrorMessage } from "@utils/apiError";
import { can, canSection } from "@utils/can";
import {
    getApplicationById, getApplicationNotes, createApplicationNote, deleteApplicationNote,
    exportApplicantSubjectAccess,
    SCORE_FACTORS,
    type Application, type ApplicationDetail, type ApplicationStatus, type StageHistoryEntry,
} from "@services/recruitment";
import { ScoreChip } from "./applicationColumns";
import { AddToRoleDialog } from "./AddToRoleDialog";
import InterviewsPanel from "./InterviewsPanel";
import OfferPanel from "./OfferPanel";
import { VersionHistory } from "@modules/audit/VersionHistory";
import { RecruitmentAuditSection } from "./RecruitmentAuditSection";

/** The server's limit on a note body; the field says so before the API has to. */
const NOTE_MAX = 4000;

/**
 * A resume link is presigned for five minutes. Refreshing the record a minute inside that keeps
 * the Resume button working for as long as the modal stays open, instead of silently turning into
 * an expired link.
 */
const RESUME_LINK_REFRESH_MS = 4 * 60_000;

interface Props {
    application: Application;
    statuses: ApplicationStatus[];
    onClose: () => void;
    /** Move the candidate. The board owns the move, including the reason prompt a stage may need. */
    onMove?: (application: Application, status: ApplicationStatus) => void;
    /** A move is in flight — the stage control waits for it. */
    moving?: boolean;
    /** Hand a hired candidate to onboarding. */
    onConvert?: (application: Application) => void;
    /** Recruitment shell org filter — passed through to Offer Branch options. */
    companyId?: string;
}

const fullName = (a: Application) =>
    `${a.applicant?.firstName ?? ""} ${a.applicant?.lastName ?? ""}`.trim() || "Candidate";

const experience = (months?: number | null) => {
    if (months == null) return null;
    const y = Math.floor(months / 12);
    const m = months % 12;
    return [y ? `${y} yr` : null, m ? `${m} mo` : null].filter(Boolean).join(" ") || "Fresher";
};

/** A stored link may have no scheme ("linkedin.com/in/…"); without one the browser treats it as a path inside this app. */
const externalUrl = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

/** One labelled fact. Renders nothing when there is no value, so the grid stays dense. */
const Fact = ({ label, value, href }: { label: string; value?: string | number | null; href?: string }) =>
    value === null || value === undefined || value === "" ? null : (
        <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 11.5, color: "text.secondary", lineHeight: 1.4 }}>{label}</Typography>
            <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: "text.primary", overflowWrap: "anywhere" }}>
                {href ? (
                    <MuiLink
                        href={href}
                        underline="hover"
                        color="inherit"
                        {...(href.startsWith("http")
                            ? { target: "_blank", rel: "noopener noreferrer" }
                            : {})}
                    >
                        {value}
                    </MuiLink>
                ) : value}
            </Typography>
        </Box>
    );

/**
 * Everything known about one candidate, in one scroll: who they are, where they stand, what the
 * team thinks, and the two workflows that follow — interviews and the offer.
 *
 * Interviews and Offer stay as their own panels rather than being reimplemented; this screen
 * composes them. Every block is a kit `SettingsSection`, so each one has the same frame, heading
 * and action slot, and the panels no longer print a second heading under the modal's own.
 */
const downloadJson = (payload: unknown, fileName: string) => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
};

const CandidateDrawer = ({ application, statuses, onClose, onMove, moving, onConvert, companyId }: Props) => {
    const canWrite = canSection("recruitment", "write");
    /** Same gate as DELETE …/erase and GET …/export — full PII dump. */
    const canManage = can("recruitment.manage.all");
    const navigate = useNavigate();
    const qc = useQueryClient();
    const [draft, setDraft] = useState("");
    const [addingToRole, setAddingToRole] = useState(false);
    const viewerId = useSelector((st: RootState) => st.employee?.currentEmployee?.id as string | undefined);
    // The board row paints the modal instantly as a placeholder — never as cached data, because
    // it has no stage history, no currency and an unsigned resume key. Until the record arrives
    // those parts show that they are loading instead of an empty history and a dead Resume link.
    const detailQuery = useQuery({
        queryKey: queryKeys.recruitment.application(application.id),
        queryFn: () => getApplicationById(application.id),
        placeholderData: application,
        refetchInterval: RESUME_LINK_REFRESH_MS,
    });
    const { data: notes = [], isLoading: notesLoading, isError: notesError } = useQuery({
        queryKey: queryKeys.recruitment.notes(application.id),
        queryFn: () => getApplicationNotes(application.id),
    });

    const a: ApplicationDetail = detailQuery.data ?? application;
    const loaded = !detailQuery.isPlaceholderData && !!detailQuery.data;
    const statusName = (id?: string | null) => statuses.find((s) => s.id === id)?.name;
    const currentStatus = statuses.find((s) => s.id === a.statusId) ?? a.status ?? null;
    const invalidateNotes = () => qc.invalidateQueries({ queryKey: queryKeys.recruitment.notes(application.id) });

    const noteTooLong = draft.length > NOTE_MAX;
    const canAddNote = !!draft.trim() && !noteTooLong;

    const addNote = useMutation({
        mutationFn: () => createApplicationNote(application.id, draft.trim()),
        onSuccess: () => { setDraft(""); invalidateNotes(); toast({ icon: "success", title: "Note added" }); },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not add the note") }),
    });

    const removeNote = useMutation({
        mutationFn: (id: string) => deleteApplicationNote(id),
        onSuccess: () => { invalidateNotes(); toast({ icon: "success", title: "Note removed" }); },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not remove the note") }),
    });

    const exportMut = useMutation({
        mutationFn: (applicantId: string) => exportApplicantSubjectAccess(applicantId),
        onSuccess: (payload, applicantId) => {
            const stamp = new Date().toISOString().slice(0, 10);
            downloadJson(payload, `applicant-${applicantId.slice(0, 8)}-${stamp}.json`);
            toast({ icon: "success", title: "Subject-access export downloaded" });
        },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not export candidate data") }),
    });

    const submitNote = () => { if (canAddNote && !addNote.isPending) addNote.mutate(); };

    const confirmRemove = async (id: string) => {
        const ok = await confirmDialog({ title: "Remove this note?", text: "It will no longer appear on the candidate.", confirmText: "Remove" });
        if (ok) removeNote.mutate(id);
    };

    const moveTo = (statusId: string) => {
        const next = statuses.find((s) => s.id === statusId);
        if (next && onMove && next.id !== a.statusId) onMove(a, next);
    };

    const subtitle = [a.applicant?.currentTitle, a.applicant?.currentEmployer].filter(Boolean).join(" · ") || a.requisition?.title || "Candidate";
    const salary = (v?: number | string | null) => (v != null && v !== "" ? `${formatCurrency(Number(v), a.currency)} per year` : null);

    return (
        <GlassDialog
            open
            onClose={onClose}
            maxWidth="md"
            header={
                <BrandHeader
                    title={fullName(a)}
                    subtitle={subtitle}
                    icon={<DynamicIcon name="profile-circle" />}
                    onClose={onClose}
                />
            }
        >
            <DialogContent sx={{ px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 2.5 } }}>
                <Stack spacing={2}>
                    {/* ── Where they stand, and the two actions that change it ── */}
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ xs: "stretch", sm: "center" }}>
                        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap sx={{ flex: 1, minWidth: 0 }}>
                            <ScoreChip application={a} />
                            {a.prefix && <Badge variant='neutral'>{a.prefix}</Badge>}
                            {a.requisition?.title && <Badge variant='neutral'>{a.requisition.title}</Badge>}
                            {a.convertedEmployeeId && <Badge variant='success'>Converted to Employee</Badge>}
                        </Stack>
                        {/* The same person can be considered for more than one role. */}
                        {canWrite && <IconButton icon={<Briefcase size={16} />} label="Add to Another Role" variant={ButtonVariant.TINTED} tooltip onClick={() => setAddingToRole(true)} />}
                        {canWrite && a.applicantId && (
                            <Button
                                size={ButtonSize.SM}
                                variant={ButtonVariant.GHOST}
                                startIcon={<Pencil size={16} />}
                                onClick={() => {
                                    onClose();
                                    navigate(`/recruitment/candidates/${a.applicantId}/edit`);
                                }}
                                className="shrink-0 whitespace-nowrap"
                            >
                                Edit profile
                            </Button>
                        )}
                        {canWrite && onConvert && currentStatus?.isHiredOutcome && !a.convertedEmployeeId && (
                            <Button size={ButtonSize.SM} variant={ButtonVariant.SUCCESS} startIcon={<UserCheck size={16} />} onClick={() => onConvert(a)}
                                className="shrink-0 whitespace-nowrap">
                                Convert to Employee
                            </Button>
                        )}
                        {canManage && a.applicantId && (
                            <Button
                                size={ButtonSize.SM}
                                variant={ButtonVariant.GHOST}
                                disabled={!loaded || exportMut.isPending}
                                startIcon={<FileDown size={16} />}
                                onClick={() => exportMut.mutate(a.applicantId!)}
                                className="shrink-0 whitespace-nowrap"
                            >
                                {exportMut.isPending ? "Exporting…" : "Export data"}
                            </Button>
                        )}
                        {canWrite && onMove && statuses.length > 0 ? (
                            <WtField
                                label="Stage"
                                value={a.statusId ?? ""}
                                onChange={moveTo}
                                options={statuses.map((s) => ({ value: s.id, label: s.name }))}
                                disabled={moving || !loaded}
                                icon="abstract-26"
                                fullWidth={false}
                                sx={{ width: { xs: "100%" }, flexShrink: 0 }}
                            />
                        ) : (
                            currentStatus && <Badge
                                variant='custom'
                                style={{
                                    '--tone': currentStatus.color ?? undefined
                                } as React.CSSProperties}>{currentStatus.name}</Badge>
                        )}
                    </Stack>

                    {detailQuery.isError && (
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ p: 1.25, borderRadius: 1.5, bgcolor: "action.hover" }}>
                            <Typography sx={{ flex: 1, fontSize: 13, color: "error.main" }}>
                                {apiErrorMessage(detailQuery.error, "Could not load the full record.")}
                            </Typography>
                            <Button size={ButtonSize.SM} variant={ButtonVariant.GHOST} onClick={() => detailQuery.refetch()}>Retry</Button>
                        </Stack>
                    )}

                    {/* ── Profile ── */}
                    <SettingsSection tone={TRIO.blue} icon="profile-user" title="Profile">
                        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" } }}>
                            <Fact label="Email" value={a.applicant?.email} href={a.applicant?.email ? `mailto:${a.applicant.email}` : undefined} />
                            <Fact label="Phone" value={a.applicant?.phone} href={a.applicant?.phone ? `tel:${a.applicant.phone.replace(/\s+/g, "")}` : undefined} />
                            <Fact label="Location" value={a.applicant?.currentLocation} />
                            <Fact label="Experience" value={experience(a.applicant?.totalExperienceMonths)} />
                            <Fact label="Notice Period" value={a.applicant?.noticePeriodDays != null ? (a.applicant.noticePeriodDays === 0 ? "Immediate" : `${a.applicant.noticePeriodDays} days`) : null} />
                            {/* Only once the record is in: the row does not know the requisition's currency. */}
                            {loaded && <Fact label="Current CTC" value={salary(a.applicant?.currentCtc)} />}
                            {loaded && <Fact label="Expected CTC" value={salary(a.applicant?.expectedCtc)} />}
                            <Fact label="Source" value={a.applicant?.source?.name} />
                            <Fact
                                label="Referred by"
                                value={
                                    a.applicant?.referredByName
                                        ?? (a.applicant?.referredById ? "Employee (name unavailable)" : null)
                                }
                            />
                            {/* A date, not a time: applied dates are stored at midnight, which a time-of-day turned into "5:30 AM". */}
                            <Fact label="Applied" value={formatDate(a.appliedDate ?? a.createdAt)} />
                            <Fact label="Consent" value={a.consentAt ? formatDate(a.consentAt) : null} />
                            <Fact
                                label="Applied via posting"
                                value={
                                    a.appliedPosting?.title
                                        ?? (a.appliedPostingId ? "Careers posting (title unavailable)" : null)
                                }
                                href={a.appliedPosting?.publicUrl ?? undefined}
                            />
                        </Box>

                        {(a.applicant?.resumeS3Url || a.applicant?.linkedInUrl) && (
                            <Stack direction="row" spacing={1} sx={{ mt: 2 }} flexWrap="wrap" useFlexGap>
                                {a.applicant?.resumeS3Url && (
                                    <Button size={ButtonSize.SM} variant={ButtonVariant.GHOST} disabled={!loaded} startIcon={<FileText size={16} />}
                                        onClick={() => window.open(a.applicant!.resumeS3Url as string, "_blank", "noopener,noreferrer")}>
                                        Resume
                                    </Button>
                                )}
                                {a.applicant?.linkedInUrl && (
                                    // One control, not a button nested inside a link (two tab stops, invalid markup).
                                    <Button size={ButtonSize.SM} variant={ButtonVariant.GHOST} startIcon={<ExternalLink size={16} />}
                                        onClick={() => window.open(externalUrl(a.applicant!.linkedInUrl as string), "_blank", "noopener,noreferrer")}>
                                        LinkedIn
                                    </Button>
                                )}
                            </Stack>
                        )}

                        {/* Only while they are actually rejected: the reason stays on the record after a candidate is moved back. */}
                        {a.rejectionReason && currentStatus?.isRejectedOutcome && (
                            <Box sx={{ mt: 2 }}>
                                <Badge variant='danger'>{`Rejected — ${a.rejectionReason.reason}`}</Badge>
                                {a.rejectionNote && <Typography sx={{ mt: 0.75, fontSize: 13, color: "text.secondary", overflowWrap: "anywhere" }}>{a.rejectionNote}</Typography>}
                            </Box>
                        )}
                    </SettingsSection>

                    {/*
                      * The score has to be defensible to the person it rejected, so the four
                      * factors are shown with the number each contributed rather than hidden
                      * behind a total. Recomputed server-side from the weights in force, so
                      * this can never explain a score with weights that have since changed.
                      */}
                    {a.scoreBreakdown && (
                        <SettingsSection tone={TRIO.cyan} icon="chart-simple" title="How This Score Was Reached"
                            description="Each factor is scored out of 100 and weighted by your scoring settings.">
                            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" } }}>
                                {SCORE_FACTORS.map((f) => {
                                    const v = Math.round(a.scoreBreakdown![f.key]);
                                    return (
                                        <Tooltip key={f.key} content={f.hint}><Box>
                                            <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                                                <Typography sx={{ fontSize: 12.5 }}>{f.label}</Typography>
                                                <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: "text.secondary" }}>{v}</Typography>
                                            </Stack>
                                            <LinearProgress variant="determinate" value={v} sx={{ height: 6, borderRadius: 3 }} aria-label={`${f.label}: ${v} out of 100`} />
                                        </Box></Tooltip>
                                    );
                                })}
                            </Box>
                        </SettingsSection>
                    )}

                    {/* ── Notes ── */}
                    <SettingsSection tone={TRIO.amber} icon="notepad" title="Notes"
                        description={notes.length ? `${notes.length} ${notes.length === 1 ? "note" : "notes"}` : undefined}>
                        {/* Ctrl/Cmd+Enter adds the note: typing one and reaching for the mouse is the slow path. */}
                        {canWrite && <Box onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submitNote(); } }}>
                            <WtField
                                label="Add a Note"
                                multiline minRows={2}
                                placeholder="What did you learn about this candidate?"
                                value={draft}
                                onChange={setDraft}
                                error={noteTooLong ? `Keep it under ${NOTE_MAX.toLocaleString()} characters (${draft.length.toLocaleString()} now)` : undefined}
                                hint="Ctrl + Enter to add"
                                fullWidth
                            />
                            <Stack direction="row" justifyContent="flex-end" sx={{ mt: 1 }}>
                                <Button size={ButtonSize.SM} disabled={!canAddNote || addNote.isPending} onClick={submitNote}>
                                    {addNote.isPending ? "Adding…" : "Add note"}
                                </Button>
                            </Stack>
                        </Box>}

                        {notesLoading ? (
                            <Stack alignItems="center" sx={{ py: 2 }}><CircularProgress size={20} /></Stack>
                        ) : notesError ? (
                            <Typography sx={{ mt: 2, fontSize: 13, color: "error.main" }}>Could not load notes.</Typography>
                        ) : notes.length === 0 ? (
                            <Box sx={{ mt: 1 }}>
                                <WtEmptyState icon="notepad" title={COPY.noNotes.title} hint={COPY.noNotes.hint} dense />
                            </Box>
                        ) : (
                            <Stack spacing={1} sx={{ mt: 2 }}>
                                {notes.map((n) => {
                                    // Only the author may remove a note (the server enforces it); offering
                                    // Remove to everyone else would only lead to a refusal.
                                    const mine = !n.authorId || n.authorId === viewerId;
                                    return (
                                        <Box key={n.id} sx={{ p: 1.5, borderRadius: 2, bgcolor: "action.hover" }}>
                                            <Stack direction="row" spacing={1} alignItems="flex-start">
                                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                                    <Typography sx={{ fontSize: 12, color: "text.secondary", mb: 0.5 }}>
                                                        <Box component="span" sx={{ fontWeight: 700, color: "text.primary" }}>{n.authorName ?? "Former user"}</Box>
                                                        {" · "}{formatDateTime(n.createdAt)}
                                                    </Typography>
                                                    <Typography sx={{ fontSize: 13.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{n.body}</Typography>
                                                </Box>
                                                {canWrite && mine && (
                                                    <IconButton icon={<Trash2 size={16} />} label="Remove Note" variant={ButtonVariant.DESTRUCTIVE} tooltip
                                                        disabled={removeNote.isPending} onClick={() => confirmRemove(n.id)} />
                                                )}
                                            </Stack>
                                        </Box>
                                    );
                                })}
                            </Stack>
                        )}
                    </SettingsSection>

                    {/* ── Stage history ── */}
                    <SettingsSection tone={TRIO.purple} icon="time" title="Stage History">
                        {!loaded ? (
                            detailQuery.isError
                                ? <Typography sx={{ fontSize: 13, color: "text.secondary" }}>Unavailable until the record loads.</Typography>
                                : <Stack alignItems="center" sx={{ py: 1.5 }}><CircularProgress size={20} /></Stack>
                        ) : !a.stageHistory?.length ? (
                            <Typography sx={{ fontSize: 13, color: "text.secondary" }}>No stage changes recorded yet.</Typography>
                        ) : (
                            <Stack spacing={1.25}>
                                {a.stageHistory.map((h: StageHistoryEntry) => {
                                    const from = statusName(h.fromStatusId);
                                    const to = statusName(h.toStatusId) ?? "A removed stage";
                                    return (
                                        <Box key={h.id} sx={{ minWidth: 0 }}>
                                            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                                                {from && <Badge variant='neutral'>{from}</Badge>}
                                                {from && <ArrowRight size={14} aria-hidden />}
                                                <Badge variant='brand'>{to}</Badge>
                                                {h.isAutomated && <Badge variant='indigo'>Automated</Badge>}
                                            </Stack>
                                            <Typography sx={{ mt: 0.5, fontSize: 12, color: "text.secondary", overflowWrap: "anywhere" }}>
                                                {formatDateTime(h.changedAt)}
                                                {!h.isAutomated && h.changedByName ? ` · by ${h.changedByName}` : ""}
                                                {h.note ? ` — ${h.note}` : ""}
                                            </Typography>
                                        </Box>
                                    );
                                })}
                            </Stack>
                        )}
                    </SettingsSection>

                    <SettingsSection tone={TRIO.slate} icon="abstract-26" title="Change History"
                        description="Notes, stage moves, and other edits on this application.">
                        <VersionHistory type="APPLICATION" id={a.id} isAdmin={false} />
                    </SettingsSection>

                    <RecruitmentAuditSection
                        targetType="Application"
                        targetId={a.id}
                        companyId={companyId ?? a.applicant?.companyId ?? undefined}
                    />

                    <InterviewsPanel applicationId={a.id} applicantName={fullName(a)} />
                    <OfferPanel
                        applicationId={a.id}
                        applicantName={fullName(a)}
                        companyId={companyId ?? a.applicant?.companyId ?? undefined}
                    />
                </Stack>
                {addingToRole && (
                    <AddToRoleDialog open onClose={() => setAddingToRole(false)} applicantId={a.applicantId} applicantName={fullName(a)} />
                )}
            </DialogContent>
        </GlassDialog>
    );
};

export default CandidateDrawer;
