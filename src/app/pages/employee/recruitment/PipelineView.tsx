import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
    Box, Stack, Typography, CircularProgress, DialogContent, DialogActions,
} from "@mui/material";
import { UserCircle2, MessageSquare, Wallet, UserCheck, Trash2, Plus } from "lucide-react";
import { Badge } from '@/ds/ui/badge';
import { BrandHeader } from "@/ds/patterns/brand-header";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";
import {
    ListHeader,
    GlassDialog,
    WtField,
    toast,
    WtEmptyState,
    BoardListViewSwitch,
    confirmDialog,
    type BoardListView,
} from "@app/modules/common/components/ui";
import Button from "@/components/common/button/Button";
import { ButtonSize } from "@/components/common/button/button-variants";
import { apiErrorMessage } from "@utils/apiError";
import { canDelete, canSection } from "@utils/can";
import { COPY } from "./terms";
import { applicantToFormikValues } from "./candidateProfile";
import { draftSnapshot } from "../wizard/draft-snapshot";
import { CASE_PARAM } from "@/hooks/use-onboarding-case";
import { openCandidateOnboarding } from "@services/onboarding";
import { ONBOARDING_CASES } from "@utils/featureFlags";
import { queryKeys } from "@/lib/queryKeys";
import { useRememberedChoice } from "@/hooks/useRememberedChoice";
import {
    getApplications, getRequisitions, moveApplicationStage, getApplicationStatuses, getRejectionReasons, getApplicationOffer,
    archiveApplication, stashConversion,
    type Application, type ApplicationStatus, type OrgScoped,
} from "@services/recruitment";
import InterviewsPanel from "./InterviewsPanel";
import OfferPanel from "./OfferPanel";
import CandidateDrawer from "./CandidateDrawer";
import { DataTable } from '@/ds/patterns/data-table';

import { Alert, AlertDescription } from "@/ds/ui/alert";
import { Eye, EyeOff, Info } from "lucide-react";
import IconButton from "@/components/common/button/IconButton";
import { ButtonVariant } from "@/components/common/button/button-variants";
import { applicationColumns, applicantName, ScoreChip, WaitingChip } from "./applicationColumns";

interface PendingMove {
    application: Application;
    status: ApplicationStatus;
}

const PipelineView = ({ companyId }: OrgScoped) => {
    const canWrite = canSection("recruitment", "write");
    const canRemove = canDelete("recruitment");
    const qc = useQueryClient();
    const navigate = useNavigate();
    /**
     * Board or list, REMEMBERED. It reset to Board on every navigation, so a recruiter who works
     * in the list re-chose it all day. Audit M20.
     */
    const [mode, setMode] = useRememberedChoice<BoardListView>(
        "recruitment:pipeline-view", ["board", "list"], "board",
    );
    /** Narrow the board to one role — the only honest way past the 200-row page (360 Wave B). */
    const [requisitionId, setRequisitionId] = useState("");

    const startAdd = () => {
        const q = new URLSearchParams({ roleRequired: "1" });
        if (companyId) q.set("companyId", companyId);
        navigate(`/recruitment/candidates/new?${q.toString()}`);
    };
    const [pending, setPending] = useState<PendingMove | null>(null);
    const [rejectReasonId, setRejectReasonId] = useState("");
    const [rejectNote, setRejectNote] = useState("");
    const [dragId, setDragId] = useState<string | null>(null);
    // The candidate record the recruiter is looking at. The board card had no click
    // target at all before this, so the pipeline had no unit of work.
    const [openCandidate, setOpenCandidate] = useState<Application | null>(null);
    const [interviewsFor, setInterviewsFor] = useState<Application | null>(null);
    const [offerFor, setOfferFor] = useState<Application | null>(null);

    /** When on, names, photos and demographic-proxy fields are masked server-side. Session only. */
    const [blind, setBlind] = useState(false);

    const appFilters = { companyId, requisitionId: requisitionId || undefined, blind: blind || undefined };
    const {
        data: applicationPages,
        isLoading,
        isError,
        error,
        refetch,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
    } = useInfiniteQuery({
        queryKey: queryKeys.recruitment.applications(appFilters),
        queryFn: ({ pageParam }) =>
            getApplications(
                { requisitionId: requisitionId || undefined, cursor: pageParam, blind },
                companyId,
            ),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (last) => last.nextCursor ?? undefined,
    });
    // Flatten cursor pages — Load more appends; role filter resets via query key.
    const applications = useMemo(
        () => applicationPages?.pages.flatMap((p) => p.items) ?? [],
        [applicationPages],
    );
    const { data: roles = [] } = useQuery({
        queryKey: queryKeys.recruitment.requisitions(companyId ?? ""),
        queryFn: () => getRequisitions(companyId),
    });
    const { data: statuses = [], isLoading: statusesLoading, isError: statusesError } = useQuery({ queryKey: queryKeys.recruitment.applicationStatuses(), queryFn: getApplicationStatuses });
    const { data: reasons = [] } = useQuery({ queryKey: queryKeys.recruitment.rejectionReasons(), queryFn: getRejectionReasons });

    const invalidate = () => qc.invalidateQueries({ queryKey: queryKeys.recruitment.all });

    const moveMut = useMutation({
        mutationFn: (vars: { id: string; statusId: string; revisionCount: number; rejectionReasonId?: string; rejectionNote?: string }) =>
            moveApplicationStage(vars.id, {
                statusId: vars.statusId,
                expectedRevisionCount: vars.revisionCount,
                rejectionReasonId: vars.rejectionReasonId ?? null,
                rejectionNote: vars.rejectionNote ?? null,
            }),
        onSuccess: () => { toast({ icon: "success", title: "Moved" }); invalidate(); },
        onError: (err) => { toast({ icon: "error", title: apiErrorMessage(err, "Could not move the candidate") }); invalidate(); },
    });

    const archiveMut = useMutation({
        mutationFn: (id: string) => archiveApplication(id),
        onSuccess: () => { toast({ icon: "success", title: "Application archived" }); invalidate(); },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not archive the application") }),
    });

    const archiveApp = async (a: Application) => {
        const ok = await confirmDialog({
            icon: "warning",
            title: `Archive ${applicantName(a)}?`,
            text: "This application leaves the pipeline and moves to Archive. Restore or permanently delete it from the Archive tab.",
            confirmText: "Archive",
        });
        if (ok) archiveMut.mutate(a.id);
    };

    /**
     * The list view is the SAME records the overview drill-downs show, so it uses the same
     * column definition and adds only what is unique to this screen: the row actions.
     * Two hand-written tables were how "Score" came to mean a bare number here and a band
     * there, with neither able to sort on what it displayed.
     */
    const listColumns = useMemo(
        () => applicationColumns({
            // One row of icon actions, each named by its tooltip (and aria-label). Four worded buttons
            // did not fit the column and wrapped into a ragged stack on every row. Clicks here must not
            // also reach the row, which opens the candidate.
            actions: (a) => (
                <Stack direction="row" spacing={0.75} alignItems="center" onClick={(e) => e.stopPropagation()}>
                    <IconButton icon={<UserCircle2 size={16} />} label="Open Candidate" variant={ButtonVariant.TINTED} tooltip onClick={() => setOpenCandidate(a)} />
                    <IconButton icon={<MessageSquare size={16} />} label="Interviews" variant={ButtonVariant.GHOST} tooltip onClick={() => setInterviewsFor(a)} />
                    <IconButton icon={<Wallet size={16} />} label="Offer" variant={ButtonVariant.GHOST} tooltip onClick={() => setOfferFor(a)} />
                    {a.status?.isHiredOutcome && (a.convertedEmployeeId || canWrite) && (
                        a.convertedEmployeeId
                            ? <Badge variant='success'>Converted</Badge>
                            : <IconButton icon={<UserCheck size={16} />} label="Convert to Employee" variant={ButtonVariant.SUCCESS} tooltip onClick={() => convertToEmployee(a)} />
                    )}
                    {canRemove && (
                        <IconButton
                            icon={<Trash2 size={16} />}
                            label="Archive"
                            variant={ButtonVariant.DESTRUCTIVE}
                            tooltip
                            disabled={archiveMut.isPending}
                            onClick={() => archiveApp(a)}
                        />
                    )}
                </Stack>
            ),
        }),
        // convertToEmployee is stable for the life of the component; the setters are
        // React state setters, which never change identity.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [canWrite, canRemove, archiveMut.isPending],
    );

    const byStatus = useMemo(() => {
        const map = new Map<string, Application[]>();
        for (const s of statuses) map.set(s.id, []);
        const unassigned: Application[] = [];
        for (const a of applications) {
            if (a.statusId && map.has(a.statusId)) map.get(a.statusId)!.push(a);
            else unassigned.push(a);
        }
        return { map, unassigned };
    }, [applications, statuses]);

    const attemptMove = (application: Application, status: ApplicationStatus) => {
        if (application.statusId === status.id) return;
        if (status.isRejectedOutcome || status.requiresReason) {
            setPending({ application, status });
            setRejectReasonId("");
            setRejectNote("");
            return;
        }
        moveMut.mutate({ id: application.id, statusId: status.id, revisionCount: application.revisionCount });
    };

    const confirmReject = () => {
        if (!pending || !rejectReasonId) return;
        moveMut.mutate({
            id: pending.application.id,
            statusId: pending.status.id,
            revisionCount: pending.application.revisionCount,
            rejectionReasonId: rejectReasonId,
            rejectionNote: rejectNote || undefined,
        });
        setPending(null);
    };

    // Convert a hired candidate into an employee: start their onboarding with everything
    // recruitment knows about them, then open it — no re-keying of known details.
    const convertToEmployee = async (a: Application) => {
        // Map the full candidate profile (scalars + preHireProfile JSON) into wizard fields.
        // applicantToFormikValues handles both `preHireProfile` and `preHireProfileJson`.
        const cv = a.applicant ? applicantToFormikValues(a.applicant) : null;
        const draft: Record<string, unknown> = {
            // Core identity
            firstName:                    cv?.firstName  ?? "",
            lastName:                     cv?.lastName   ?? "",
            personalEmailId:              cv?.personalEmailId  ?? "",
            personalPhoneNumber:          cv?.personalPhoneNumber  ?? "",
            // Extended contact (from preHireProfile.contact)
            alternatePhoneNumber:         cv?.alternatePhoneNumber ?? "",
            personalPhoneNumberExtension: cv?.personalPhoneNumberExtension ?? "",
            linkedInProfileUrl:           cv?.linkedInProfileUrl ?? "",
            instagramProfileUrl:          cv?.instagramProfileUrl ?? "",
            facebookProfileUrl:           cv?.facebookProfileUrl ?? "",
            // Personal (from preHireProfile.personal)
            dateOfBirth:   cv?.dateOfBirth   ?? "",
            gender:        cv?.gender        ?? "",
            maritalStatus: cv?.maritalStatus ?? "",
            bloodGroup:    cv?.bloodGroup    ?? "",
            meal:          cv?.meal          ?? "",
            // Repeater sections — same row shapes as the employee wizard
            educationalInfo:  cv?.educationalInfo,
            familyInfo:       cv?.familyInfo,
            emergencyDetails: cv?.emergencyDetails,
            addressInfo:      cv?.addressInfo,
            workExpInfo:      cv?.workExpInfo,
            documentInfo:     cv?.documentInfo,
            // Hiring context
            employeeLevelId: cv?.employeeLevelId ?? "",
            referredById:    cv?.referredById    ?? "",
        };
        // Pull the approved offer (if any) so placement details prefill too.
        try {
            const { offer } = await getApplicationOffer(a.id);
            if (offer) {
                if (offer.offeredDesignationId) draft.designationId = offer.offeredDesignationId;
                if (offer.offeredDepartmentId) draft.departmentId = offer.offeredDepartmentId;
                // The wizard works out the organization and sub-org from the branch on its own.
                if (offer.offeredBranchId) draft.branchId = offer.offeredBranchId;
                if (offer.offeredEmployeeTypeConfigId) draft.employeeTypeConfigId = offer.offeredEmployeeTypeConfigId;
                // Annual to annual. The employee column is still NAMED ctcInLpa but has always held the
                // full yearly amount; now that the offer does too, the figure copies across unchanged.
                if (offer.offeredCtc != null) draft.ctcInLpa = String(offer.offeredCtc);
                if (offer.proposedJoiningDate) draft.dateOfJoining = new Date(offer.proposedJoiningDate).toISOString().slice(0, 10);
            }
        } catch {
            /* offer is optional — proceed with what we have */
        }
        if (ONBOARDING_CASES) {
            try {
                const caseId = await openCandidateOnboarding(a.id, draftSnapshot(draft));
                navigate(`/employees/create-new?${CASE_PARAM}=${caseId}`);
            } catch (error) {
                toast({ icon: "error", title: apiErrorMessage(error, "The onboarding could not be started. Please try again.") });
            }
            return;
        }
        try {
            sessionStorage.setItem("employee-onboarding-draft", JSON.stringify(draft));
        } catch {
            /* storage quota — proceed with a blank wizard */
        }
        // Remember WHICH application this is, so the wizard can write convertedEmployeeId
        // back on a successful create — otherwise the hire is never linked to its candidate.
        stashConversion(a.id);
        toast({ icon: "info", title: "Opening onboarding with the candidate's details prefilled" });
        navigate("/employees/create-new");
    };

    return (
        <Box sx={{ p: { xs: 1.5, sm: 2 }, maxWidth: 1600, mx: "auto" }}>
            <ListHeader
                title="Candidate Pipeline"
                subtitle="Track candidates across stages. Drag cards between columns, or open a candidate to change their stage."
                actions={
                    <>
                        <WtField
                            label="Role"
                            fullWidth={false}
                            minWidth={160}
                            value={requisitionId}
                            onChange={setRequisitionId}
                            // MUI `xs` alone applies at every breakpoint — `width: { xs: "100%" }`
                            // was filling the actions row and wrapping Add Candidate under the filter.
                            // Cap content-sized width so a long role title cannot shove the CTA down.
                            sx={{ maxWidth: 240, flexShrink: 0 }}
                            options={[
                                { value: "", label: "All roles" },
                                ...roles.map((r) => ({ value: r.id, label: r.title })),
                            ]}
                        />
                        {/* Kit layout switch — board glyph (kanban) ↔ list. Same chrome as
                            Roles/Adverts/Candidates CardsListViewSwitch; only the left icon differs. */}
                        <BoardListViewSwitch
                            ariaLabel="Pipeline view"
                            value={mode}
                            onChange={setMode}
                        />
                        <IconButton
                            icon={blind ? <Eye size={16} /> : <EyeOff size={16} />}
                            label={blind ? "Disable blind screening" : "Enable blind screening"}
                            variant={blind ? ButtonVariant.TINTED : ButtonVariant.GHOST}
                            tooltip
                            onClick={() => setBlind((v) => !v)}
                            style={blind ? { "--tint": "var(--primary)" } as React.CSSProperties : undefined}
                        />
                        {canWrite && (
                            <Button size={ButtonSize.SM} startIcon={<Plus size={16} />} onClick={startAdd}>
                                Add Candidate
                            </Button>
                        )}
                    </>
                }
            />

            {blind && (
                <Box sx={{ mb: 1.5 }}>
                    <Alert variant="info">
                        <EyeOff size={16} aria-hidden />
                        <AlertDescription>
                            Blind screening is on — names, photos and demographic-proxy fields are hidden.
                        </AlertDescription>
                    </Alert>
                </Box>
            )}

            {/* Loading and a failed load are not "no stages": the notice waits until the list is known to be empty. */}
            {!statusesLoading && !statusesError && statuses.length === 0 && (
                <WtEmptyState icon="setting-2" title={COPY.noStagesConfigured.title} hint={COPY.noStagesConfigured.hint} dense />
            )}

            {isLoading ? (
                <Stack alignItems="center" sx={{ py: 6 }}><CircularProgress size={28} /></Stack>
            ) : isError ? (
                <WtEmptyState
                    variant="error"
                    title="Could not load the pipeline"
                    hint={apiErrorMessage(error, "Check your connection and try again.")}
                    actionLabel="Retry"
                    onAction={() => refetch()}
                />
            ) : (
                <>
                {hasNextPage && (
                    <Box sx={{ mb: 1.5 }}>
                        <Alert variant="info">
                            <Info aria-hidden />
                            <AlertDescription>
                                Showing {applications.length} candidates
                                {requisitionId ? " for this role" : ""}. More remain —
                                load the next page, or narrow by role above.
                            </AlertDescription>
                        </Alert>
                        <Box sx={{ mt: 1 }}>
                            <Button
                                variant={ButtonVariant.GHOST}
                                size={ButtonSize.SM}
                                disabled={isFetchingNextPage}
                                onClick={() => fetchNextPage()}
                            >
                                {isFetchingNextPage ? "Loading…" : "Load more"}
                            </Button>
                        </Box>
                    </Box>
                )}
                {mode === "board" ? (
                <Box sx={{ display: "flex", gap: 1.5, overflowX: "auto", pb: 1 }}>
                    {/* Candidates whose stage is missing or was removed are listed first rather than
                        silently left off the board — otherwise the column counts never add up to the list. */}
                    {[...(byStatus.unassigned.length ? [null] : []), ...statuses].map((s) => {
                        const cards = s ? byStatus.map.get(s.id) ?? [] : byStatus.unassigned;
                        return (
                            <Box
                                key={s?.id ?? "unassigned"}
                                onDragOver={s && canWrite ? (e) => e.preventDefault() : undefined}
                                onDrop={s && canWrite ? () => { const app = applications.find((a) => a.id === dragId); if (app) attemptMove(app, s); setDragId(null); } : undefined}
                                sx={{ minWidth: { xs: 210, sm: 250 }, maxWidth: { xs: 240, sm: 280 }, flex: "0 0 auto", bgcolor: "action.hover", borderRadius: 2, p: 1 }}
                            >
                                <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1, px: 0.5 }}>
                                    <Box sx={{ width: 10, height: 10, borderRadius: "50%", flexShrink: 0, bgcolor: s?.color ?? "text.disabled" }} />
                                    <Typography sx={{ fontWeight: 600, fontSize: 13, flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{s ? s.name : "No stage"}</Typography>
                                    <Badge variant='neutral'>{String(cards.length)}</Badge>
                                </Stack>
                                <Stack spacing={1}>
                                    {/* Drag moves a candidate between stages; a plain click opens
                                        them. onClick is guarded on dragId so releasing a drag is
                                        never treated as a click. */}
                                    {cards.map((a) => (
                                        <Box
                                            key={a.id}
                                            draggable={canWrite}
                                            onDragStart={() => setDragId(a.id)}
                                            onDragEnd={() => setDragId(null)}
                                            onClick={() => { if (!dragId) setOpenCandidate(a); }}
                                            role="button"
                                            tabIndex={0}
                                            aria-keyshortcuts={canWrite ? "Enter Space ArrowLeft ArrowRight" : "Enter Space"}
                                            title={canWrite ? "Enter opens · ←/→ moves stage" : undefined}
                                            onKeyDown={(e) => {
                                                if (e.key === "Enter" || e.key === " ") {
                                                    e.preventDefault();
                                                    setOpenCandidate(a);
                                                    return;
                                                }
                                                if (!canWrite || !statuses.length) return;
                                                const idx = statuses.findIndex((st) => st.id === a.statusId);
                                                if (e.key === "ArrowRight") {
                                                    const next = statuses[Math.max(0, idx) + 1] ?? (idx < 0 ? statuses[0] : undefined);
                                                    if (next) { e.preventDefault(); attemptMove(a, next); }
                                                } else if (e.key === "ArrowLeft" && idx > 0) {
                                                    e.preventDefault();
                                                    attemptMove(a, statuses[idx - 1]);
                                                }
                                            }}
                                            sx={{ p: 1.25, borderRadius: 1.5, bgcolor: "background.paper", boxShadow: 1, cursor: canWrite ? "grab" : "pointer", opacity: dragId === a.id ? 0.5 : 1, "&:hover": { boxShadow: 3 } }}
                                        >
                                            <Typography sx={{ fontWeight: 600, fontSize: 13.5, overflowWrap: "anywhere" }}>
                                                {applicantName(a)}
                                            </Typography>
                                            <Typography sx={{ fontSize: 12, color: "text.secondary", overflowWrap: "anywhere" }}>
                                                {a.requisition?.title ?? "No role"}
                                            </Typography>
                                            <Stack direction="row" useFlexGap sx={{ mt: 0.75, flexWrap: "wrap", gap: 0.5 }}>
                                                <ScoreChip application={a} />
                                                <WaitingChip application={a} />
                                            </Stack>
                                        </Box>
                                    ))}
                                    {cards.length === 0 && <Typography sx={{ fontSize: 12, color: "text.disabled", px: 0.5, py: 1 }}>{canWrite ? "No candidates. Drag one here." : "No candidates."}</Typography>}
                                </Stack>
                            </Box>
                        );
                    })}
                </Box>
            ) : (
                /* The shared table engine, not a hand-written table. It brings sorting,
                       per-column search, column show/hide, export and per-user column
                       preferences — none of which the previous markup had — and the columns
                       are the SAME definition the overview drill-downs use, so two views of
                       the same records cannot drift apart. */
                <DataTable
                    caption="Recruitment Pipeline"
                    columns={listColumns as any}
                    data={applications}
                    getRowId={(r) => r.id}
                    loading={isLoading}
                    stateKey="recruitment.pipeline"
                    groupableColumns={false}
                    empty={<WtEmptyState icon="people" {...COPY.noPipelineApplications(!!requisitionId)} dense />}
                    selectable={canRemove}
                    selectionActions={(rows) => {
                        const selected = rows.map((r) => r.original);
                        return (
                            <Button
                                size={ButtonSize.SM}
                                variant={ButtonVariant.DESTRUCTIVE}
                                disabled={archiveMut.isPending}
                                onClick={async () => {
                                    const ok = await confirmDialog({
                                        icon: "warning",
                                        title: `Archive ${selected.length} applications?`,
                                        text: "They move to Archive. Restore or permanently delete from the Archive tab.",
                                        confirmText: "Archive",
                                    });
                                    if (!ok) return;
                                    await Promise.allSettled(selected.map((a) => archiveMut.mutateAsync(a.id)));
                                }}
                            >
                                Archive selected
                            </Button>
                        );
                    }}
                    // The whole row opens the candidate — stage, interviews, offer, convert.
                    onRowClick={(r) => setOpenCandidate(r)}
                    rowLabel={(r) => applicantName(r) || "Open application"}
                    searchPlaceholder="Search applications…"
                />
                )}
                </>
            )}

            {/* Rejection reason capture on move to a terminal/requires-reason stage */}
            <GlassDialog
                open={!!pending}
                onClose={() => setPending(null)}
                maxWidth="xs"
                header={<BrandHeader title={`Move to "${pending?.status.name ?? ""}"`} subtitle="A reason is required for this stage" icon={<DynamicIcon name="cross" />} onClose={() => setPending(null)} />}
            >
                <DialogContent>
                    <Stack spacing={2} sx={{ mt: 1 }}>
                        <WtField
                            label="Reason" required fullWidth
                            value={rejectReasonId} onChange={setRejectReasonId}
                            options={reasons.map((r) => ({ value: r.id, label: r.reason }))}
                            disabled={reasons.length === 0}
                            placeholder={reasons.length ? "Choose a reason" : "No reasons set up yet"}
                            hint={reasons.length ? undefined : "Add rejection reasons in Configure first."}
                        />
                        <WtField label="Note" fullWidth multiline minRows={2} value={rejectNote} onChange={setRejectNote} placeholder="Optional — anything the next reviewer should know" />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button variant={ButtonVariant.GHOST} onClick={() => setPending(null)}>Cancel</Button>
                    <Button variant={ButtonVariant.DESTRUCTIVE} disabled={!rejectReasonId || moveMut.isPending} onClick={confirmReject}>Confirm</Button>
                </DialogActions>
            </GlassDialog>

            {/* Interviews + scorecards for one application */}
            <GlassDialog
                open={!!interviewsFor}
                onClose={() => setInterviewsFor(null)}
                maxWidth="md"
                header={<BrandHeader title={interviewsFor ? applicantName(interviewsFor) : "Interviews"} subtitle="Interviews and Scorecards" icon={<DynamicIcon name="message-text-2" />} onClose={() => setInterviewsFor(null)} />}
            >
                <DialogContent>
                    {interviewsFor && (
                        <InterviewsPanel applicationId={interviewsFor.id} applicantName={applicantName(interviewsFor)} />
                    )}
                </DialogContent>
            </GlassDialog>

            {/* Offer for one application */}
            <GlassDialog
                open={!!offerFor}
                onClose={() => setOfferFor(null)}
                maxWidth="sm"
                header={<BrandHeader title={offerFor ? applicantName(offerFor) : "Offer"} subtitle="Offer and Approval" icon={<DynamicIcon name="wallet" />} onClose={() => setOfferFor(null)} />}
            >
                <DialogContent>
                    {offerFor && (
                        <OfferPanel
                            applicationId={offerFor.id}
                            applicantName={applicantName(offerFor)}
                            companyId={companyId ?? offerFor.applicant?.companyId ?? undefined}
                        />
                    )}
                </DialogContent>
            </GlassDialog>

            {/* Full candidate record. Mounted only while open so its queries do not run for
                every row in the pipeline. */}
            {openCandidate && (
                <CandidateDrawer
                    application={openCandidate}
                    statuses={statuses}
                    onClose={() => setOpenCandidate(null)}
                    // The same move the board makes, including the reason prompt — and the only
                    // way to move someone on a phone, where drag-and-drop does not work.
                    onMove={attemptMove}
                    moving={moveMut.isPending}
                    onConvert={convertToEmployee}
                    companyId={companyId}
                />
            )}
        </Box>
    );
};

export default PipelineView;
