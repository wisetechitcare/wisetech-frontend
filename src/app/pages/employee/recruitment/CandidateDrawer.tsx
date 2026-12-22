import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, UserCheck, FileDown, FileText, ExternalLink, ArrowRight, Briefcase, Trash2, UserCircle2, BarChart2, ClipboardList, Clock, History } from "lucide-react";
import { Badge } from '@/ds/ui/badge';
import { Card } from "@/ds/ui/card";
import { Spinner } from "@/ds/ui/spinner";
import { Textarea } from "@/ds/ui/textarea";
import { Tooltip } from "@/ds/ui/tooltip";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ds/ui/select";
import { SectionHeader } from "@/ds/patterns/section-header";
import { EmptyState } from "@/ds/patterns/empty-state";
import { FormDialog } from "@/ds/patterns/form-dialog";
import {
    toast, confirmDialog,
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
        <div className="min-w-0">
            <p className="text-[11.5px] text-muted-foreground leading-[1.4]">{label}</p>
            <p className="text-[13.5px] font-semibold break-words">
                {href ? (
                    <a
                        href={href}
                        className="underline-offset-2 hover:underline"
                        {...(href.startsWith("http")
                            ? { target: "_blank", rel: "noopener noreferrer" }
                            : {})}
                    >
                        {value}
                    </a>
                ) : value}
            </p>
        </div>
    );

/**
 * Everything known about one candidate, in one scroll: who they are, where they stand, what the
 * team thinks, and the two workflows that follow — interviews and the offer.
 *
 * Interviews and Offer stay as their own panels rather than being reimplemented; this screen
 * composes them. Every block is a kit Card + SectionHeader, so each one has the same frame,
 * heading and action slot.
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
        <FormDialog open onOpenChange={(o) => { if (!o) onClose(); }} title={fullName(a)} description={subtitle} size="xl">
            <div className="flex flex-col gap-4">
                {/* ── Where they stand, and the two actions that change it ── */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-wrap">
                    <div className="flex flex-row items-center flex-wrap gap-1.5 flex-1 min-w-0">
                        <ScoreChip application={a} />
                        {a.prefix && <Badge variant='neutral'>{a.prefix}</Badge>}
                        {a.requisition?.title && <Badge variant='neutral'>{a.requisition.title}</Badge>}
                        {a.convertedEmployeeId && <Badge variant='success'>Converted to Employee</Badge>}
                    </div>
                    {/* The same person can be considered for more than one role. */}
                    {canWrite && <IconButton icon={<Briefcase size={16} />} label="Add to Another Role" variant={ButtonVariant.TINTED} size={ButtonSize.SM} tooltip onClick={() => setAddingToRole(true)} />}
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
                        <Select
                            items={statuses.map((s) => ({ value: s.id, label: s.name }))}
                            value={a.statusId ?? ""}
                            onValueChange={(val) => { if (val) moveTo(val); }}
                            disabled={moving || !loaded}
                        >
                            <SelectTrigger className="h-9 w-full sm:w-[200px] flex-shrink-0 text-[13px]" aria-label="Stage">
                                <SelectValue placeholder="Select stage" />
                            </SelectTrigger>
                            <SelectContent>
                                {statuses.map((s) => (
                                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    ) : (
                        currentStatus && <Badge
                            variant='custom'
                            style={{
                                '--tone': currentStatus.color ?? undefined
                            } as React.CSSProperties}>{currentStatus.name}</Badge>
                    )}
                </div>

                {detailQuery.isError && (
                    <div className="flex items-center gap-2 rounded-xl p-3 bg-muted/40">
                        <p className="flex-1 text-[13px] text-destructive">
                            {apiErrorMessage(detailQuery.error, "Could not load the full record.")}
                        </p>
                        <Button size={ButtonSize.SM} variant={ButtonVariant.GHOST} onClick={() => detailQuery.refetch()}>Retry</Button>
                    </div>
                )}

                {/* ── Profile ── */}
                <Card variant="panel" size="sm" className="gap-3 px-(--card-spacing)">
                    <SectionHeader icon={<UserCircle2 size={18} />} tone="blue" title="Profile" />
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
                    </div>

                    {(a.applicant?.resumeS3Url || a.applicant?.linkedInUrl) && (
                        <div className="flex flex-wrap gap-2 mt-1">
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
                        </div>
                    )}

                    {/* Only while they are actually rejected: the reason stays on the record after a candidate is moved back. */}
                    {a.rejectionReason && currentStatus?.isRejectedOutcome && (
                        <div className="mt-1">
                            <Badge variant='danger'>{`Rejected — ${a.rejectionReason.reason}`}</Badge>
                            {a.rejectionNote && <p className="mt-1.5 text-[13px] text-muted-foreground break-words">{a.rejectionNote}</p>}
                        </div>
                    )}
                </Card>

                {/*
                  * The score has to be defensible to the person it rejected, so the four
                  * factors are shown with the number each contributed rather than hidden
                  * behind a total. Recomputed server-side from the weights in force, so
                  * this can never explain a score with weights that have since changed.
                  */}
                {a.scoreBreakdown && (
                    <Card variant="panel" size="sm" className="gap-3 px-(--card-spacing)">
                        <SectionHeader
                            icon={<BarChart2 size={18} />}
                            tone="cyan"
                            title="How This Score Was Reached"
                            description="Each factor is scored out of 100 and weighted by your scoring settings."
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {SCORE_FACTORS.map((f) => {
                                const v = Math.round(a.scoreBreakdown![f.key]);
                                return (
                                    <Tooltip key={f.key} content={f.hint}>
                                        <div>
                                            <div className="flex justify-between mb-1">
                                                <p className="text-[12.5px]">{f.label}</p>
                                                <p className="text-[12.5px] font-bold text-muted-foreground">{v}</p>
                                            </div>
                                            <div
                                                className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                                                role="progressbar"
                                                aria-valuenow={v}
                                                aria-valuemin={0}
                                                aria-valuemax={100}
                                                aria-label={`${f.label}: ${v} out of 100`}
                                            >
                                                <div className="h-full rounded-full bg-primary/70 transition-[width]" style={{ width: `${v}%` }} />
                                            </div>
                                        </div>
                                    </Tooltip>
                                );
                            })}
                        </div>
                    </Card>
                )}

                {/* ── Notes ── */}
                <Card variant="panel" size="sm" className="gap-3 px-(--card-spacing)">
                    <SectionHeader
                        icon={<ClipboardList size={18} />}
                        tone="amber"
                        title="Notes"
                        description={notes.length ? `${notes.length} ${notes.length === 1 ? "note" : "notes"}` : undefined}
                    />
                    {/* Ctrl/Cmd+Enter adds the note: typing one and reaching for the mouse is the slow path. */}
                    {canWrite && (
                        <div onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submitNote(); } }}>
                            <div className="flex flex-col gap-1.5">
                                <label className="text-sm font-medium leading-none" htmlFor="candidate-note">
                                    Add a Note
                                </label>
                                <Textarea
                                    id="candidate-note"
                                    rows={2}
                                    placeholder="What did you learn about this candidate?"
                                    value={draft}
                                    onChange={(e) => setDraft(e.target.value)}
                                    aria-describedby={noteTooLong ? "note-error" : "note-hint"}
                                />
                                {noteTooLong ? (
                                    <p id="note-error" className="text-xs text-destructive">
                                        Keep it under {NOTE_MAX.toLocaleString()} characters ({draft.length.toLocaleString()} now)
                                    </p>
                                ) : (
                                    <p id="note-hint" className="text-xs text-muted-foreground">Ctrl + Enter to add</p>
                                )}
                            </div>
                            <div className="flex justify-end mt-2">
                                <Button size={ButtonSize.SM} disabled={!canAddNote || addNote.isPending} onClick={submitNote}>
                                    {addNote.isPending ? "Adding…" : "Add note"}
                                </Button>
                            </div>
                        </div>
                    )}

                    {notesLoading ? (
                        <div className="flex items-center justify-center py-4"><Spinner className="size-5 text-primary" /></div>
                    ) : notesError ? (
                        <p className="mt-3 text-[13px] text-destructive">Could not load notes.</p>
                    ) : notes.length === 0 ? (
                        <EmptyState icon={<ClipboardList size={20} />} title={COPY.noNotes.title} description={COPY.noNotes.hint} size="sm" />
                    ) : (
                        <div className="flex flex-col gap-2 mt-1">
                            {notes.map((n) => {
                                // Only the author may remove a note (the server enforces it); offering
                                // Remove to everyone else would only lead to a refusal.
                                const mine = !n.authorId || n.authorId === viewerId;
                                return (
                                    <div key={n.id} className="rounded-xl p-3 bg-muted/40">
                                        <div className="flex items-start gap-2">
                                            <div className="flex-1 min-w-0">
                                                <p className="text-xs text-muted-foreground mb-1">
                                                    <span className="font-bold text-foreground">{n.authorName ?? "Former user"}</span>
                                                    {" · "}{formatDateTime(n.createdAt)}
                                                </p>
                                                <p className="text-[13.5px] whitespace-pre-wrap break-words">{n.body}</p>
                                            </div>
                                            {canWrite && mine && (
                                                <IconButton icon={<Trash2 size={16} />} label="Remove Note" variant={ButtonVariant.TINTED} size={ButtonSize.SM} className="[--tint:var(--cta-danger)]" tooltip
                                                    disabled={removeNote.isPending} onClick={() => confirmRemove(n.id)} />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </Card>

                {/* ── Stage history ── */}
                <Card variant="panel" size="sm" className="gap-3 px-(--card-spacing)">
                    <SectionHeader icon={<Clock size={18} />} tone="purple" title="Stage History" />
                    {!loaded ? (
                        detailQuery.isError
                            ? <p className="text-[13px] text-muted-foreground">Unavailable until the record loads.</p>
                            : <div className="flex items-center justify-center py-3"><Spinner className="size-5 text-primary" /></div>
                    ) : !a.stageHistory?.length ? (
                        <p className="text-[13px] text-muted-foreground">No stage changes recorded yet.</p>
                    ) : (
                        <div className="flex flex-col gap-3">
                            {a.stageHistory.map((h: StageHistoryEntry) => {
                                const from = statusName(h.fromStatusId);
                                const to = statusName(h.toStatusId) ?? "A removed stage";
                                return (
                                    <div key={h.id} className="min-w-0">
                                        <div className="flex flex-row items-center flex-wrap gap-1.5">
                                            {from && <Badge variant='neutral'>{from}</Badge>}
                                            {from && <ArrowRight size={14} aria-hidden />}
                                            <Badge variant='brand'>{to}</Badge>
                                            {h.isAutomated && <Badge variant='indigo'>Automated</Badge>}
                                        </div>
                                        <p className="mt-1 text-xs text-muted-foreground break-words">
                                            {formatDateTime(h.changedAt)}
                                            {!h.isAutomated && h.changedByName ? ` · by ${h.changedByName}` : ""}
                                            {h.note ? ` — ${h.note}` : ""}
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </Card>

                <Card variant="panel" size="sm" className="gap-3 px-(--card-spacing)">
                    <SectionHeader
                        icon={<History size={18} />}
                        tone="slate"
                        title="Change History"
                        description="Notes, stage moves, and other edits on this application."
                    />
                    <VersionHistory type="APPLICATION" id={a.id} isAdmin={false} />
                </Card>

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
            </div>
            {addingToRole && (
                <AddToRoleDialog open onClose={() => setAddingToRole(false)} applicantId={a.applicantId} applicantName={fullName(a)} />
            )}
        </FormDialog>
    );
};

export default CandidateDrawer;
