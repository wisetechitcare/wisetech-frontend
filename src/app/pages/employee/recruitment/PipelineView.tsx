import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useInfiniteQuery, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { UserCircle2, MessageSquare, Wallet, UserCheck, Trash2, Plus, Eye, EyeOff, Info, AlertCircle, CircleHelp, List, Settings2, SquareKanban, Users } from "lucide-react";
import { Badge } from '@/ds/ui/badge';
import { Spinner } from "@/ds/ui/spinner";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/ds/ui/select";
import { Textarea } from "@/ds/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";
import { Tooltip } from "@/ds/ui/tooltip";
import { PageHeader } from "@/ds/patterns/page-header";
import { EmptyState } from "@/ds/patterns/empty-state";
import { FormDialog } from "@/ds/patterns/form-dialog";
import {
    toast, confirmDialog,
} from "@app/modules/common/components/ui";
import Button from "@/components/common/button/Button";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { apiErrorMessage } from "@utils/apiError";
import { canDelete, canSection } from "@utils/can";
import { COPY } from "./terms";
import { applicantToFormikValues } from "./candidateProfile";
import { EmailToggle } from "./EmailToggle";
import { ConfirmDialog } from "@/components/common/modal/ConfirmDialog";
import { draftSnapshot } from "../wizard/draft-snapshot";
import { CASE_PARAM } from "@/hooks/use-onboarding-case";
import { openCandidateOnboarding } from "@services/onboarding";
import { ONBOARDING_CASES } from "@utils/featureFlags";
import { queryKeys } from "@/lib/queryKeys";
import { useRememberedChoice } from "@/hooks/useRememberedChoice";
import { ViewLayout } from "@/constants/common";
import {
    getApplications, getRequisitions, moveApplicationStage, getApplicationStatuses, getRejectionReasons, getApplicationOffer,
    archiveApplication, stashConversion,
    type Application, type ApplicationStatus, type OrgScoped,
} from "@services/recruitment";
import InterviewsPanel from "./InterviewsPanel";
import OfferPanel from "./OfferPanel";
import CandidateDrawer from "./CandidateDrawer";
import { DataTable } from '@/ds/patterns/data-table';
import { pickedFilter } from "./columnFilters";
import type { ColumnFiltersState } from "@tanstack/react-table";

import { Alert, AlertDescription } from "@/ds/ui/alert";
import IconButton from "@/components/common/button/IconButton";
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
    const [mode, setMode] = useRememberedChoice<ViewLayout>(
        "recruitment:pipeline-view", [ViewLayout.BOARD, ViewLayout.LIST], ViewLayout.BOARD,
    );
    /** Narrow to one role — the only honest way past the 200-row page (360 Wave B). The board has a picker;
     *  the list uses its Position column filter. The server applies either, so it covers every application. */
    const [boardRoleId, setBoardRoleId] = useState("");
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
    const requisitionId = mode === ViewLayout.BOARD ? boardRoleId : pickedFilter(columnFilters, "position");

    const startAdd = () => {
        const q = new URLSearchParams({ roleRequired: "1" });
        if (companyId) q.set("companyId", companyId);
        navigate(`/recruitment/candidates/new?${q.toString()}`);
    };
    const [pending, setPending] = useState<PendingMove | null>(null);
    const [rejectReasonId, setRejectReasonId] = useState("");
    const [rejectNote, setRejectNote] = useState("");
    /** A move into a stage that has an email, waiting for the answer on whether to send it. */
    const [emailAsk, setEmailAsk] = useState<PendingMove | null>(null);
    const [notify, setNotify] = useState(false);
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
        // The table stays on screen while a filter refetches, so its filter row keeps focus.
        placeholderData: keepPreviousData,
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
        mutationFn: (vars: { id: string; statusId: string; revisionCount: number; rejectionReasonId?: string; rejectionNote?: string; notify?: boolean }) =>
            moveApplicationStage(vars.id, {
                statusId: vars.statusId,
                expectedRevisionCount: vars.revisionCount,
                rejectionReasonId: vars.rejectionReasonId ?? null,
                rejectionNote: vars.rejectionNote ?? null,
                notify: vars.notify ?? false,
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
                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <IconButton icon={<UserCircle2 size={16} />} label="Open Candidate" variant={ButtonVariant.TINTED} size={ButtonSize.SM} tooltip onClick={() => setOpenCandidate(a)} />
                    <IconButton icon={<MessageSquare size={16} />} label="Interviews" variant={ButtonVariant.TINTED} size={ButtonSize.SM} tooltip onClick={() => setInterviewsFor(a)} />
                    <IconButton icon={<Wallet size={16} />} label="Offer" variant={ButtonVariant.TINTED} size={ButtonSize.SM} tooltip onClick={() => setOfferFor(a)} />
                    {a.status?.isHiredOutcome && (a.convertedEmployeeId || canWrite) && (
                        a.convertedEmployeeId
                            ? <Badge variant='success'>Converted</Badge>
                            : <IconButton icon={<UserCheck size={16} />} label="Convert to Employee" variant={ButtonVariant.TINTED} size={ButtonSize.SM} className="[--tint:var(--cta-success)]" tooltip onClick={() => convertToEmployee(a)} />
                    )}
                    {canRemove && (
                        <IconButton
                            icon={<Trash2 size={16} />}
                            label="Archive"
                            variant={ButtonVariant.TINTED} size={ButtonSize.SM} className="[--tint:var(--cta-danger)]"
                            tooltip
                            disabled={archiveMut.isPending}
                            onClick={() => archiveApp(a)}
                        />
                    )}
                </div>
            ),
        }),
        // convertToEmployee is stable for the life of the component; the setters are
        // React state setters, which never change identity.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [canWrite, canRemove, archiveMut.isPending],
    );
    const tableColumns = useMemo(
        () => listColumns.map((c) => (c.id !== "position" ? c : {
            ...c,
            size: 220,
            meta: { facet: { options: roles.map((r) => ({ value: r.id, label: r.title })), chips: false } },
            filterFn: () => true,
        })),
        [listColumns, roles],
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
        setNotify(false);
        if (status.isRejectedOutcome || status.requiresReason) {
            setPending({ application, status });
            setRejectReasonId("");
            setRejectNote("");
            return;
        }
        if (status.autoEmailBody) {
            setEmailAsk({ application, status });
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
            notify,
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

    const noPipelineCopy = COPY.noPipelineApplications(!!requisitionId);

    return (
        <div className="mx-auto max-w-[1600px] p-3 sm:p-4">
            <PageHeader
                title="Candidate Pipeline"
                description="Track candidates across stages. Drag cards between columns, or open a candidate to change their stage."
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        {mode === ViewLayout.BOARD && <Select
                            items={[{ value: "", label: "All roles" }, ...roles.map((r) => ({ value: r.id, label: r.title }))]}
                            value={boardRoleId}
                            onValueChange={(val) => setBoardRoleId(String(val ?? ""))}
                        >
                            <SelectTrigger size="sm" className="min-w-[160px] max-w-[240px] shrink-0" aria-label="Filter by role">
                                <SelectValue placeholder="All roles" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="">All roles</SelectItem>
                                {roles.map((r) => (
                                    <SelectItem key={r.id} value={r.id}>{r.title}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>}
                        <ToggleGroup
                            aria-label="Pipeline view"
                            variant="outline"
                            spacing={0}
                            value={[mode]}
                            onValueChange={([next]) => next && setMode(next as ViewLayout)}
                        >
                            <Tooltip content="Board">
                                <ToggleGroupItem value={ViewLayout.BOARD} aria-label="Board">
                                    <SquareKanban aria-hidden />
                                </ToggleGroupItem>
                            </Tooltip>
                            <Tooltip content="List">
                                <ToggleGroupItem value={ViewLayout.LIST} aria-label="List">
                                    <List aria-hidden />
                                </ToggleGroupItem>
                            </Tooltip>
                        </ToggleGroup>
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
                    </div>
                }
            />

            {blind && (
                <div className="mb-3">
                    <Alert variant="info">
                        <EyeOff size={16} aria-hidden />
                        <AlertDescription>
                            Blind screening is on — names, photos and demographic-proxy fields are hidden.
                        </AlertDescription>
                    </Alert>
                </div>
            )}

            {/* Loading and a failed load are not "no stages": the notice waits until the list is known to be empty. */}
            {!statusesLoading && !statusesError && statuses.length === 0 && (
                <EmptyState
                    icon={<Settings2 size={24} />}
                    title={COPY.noStagesConfigured.title}
                    description={COPY.noStagesConfigured.hint}
                    size="sm"
                />
            )}

            {isLoading ? (
                <div className="flex items-center justify-center py-12">
                    <Spinner className="size-7 text-primary" />
                </div>
            ) : isError ? (
                <EmptyState
                    variant="error"
                    title="Could not load the pipeline"
                    description={apiErrorMessage(error, "Check your connection and try again.")}
                    action={
                        <Button size={ButtonSize.SM} onClick={() => refetch()}>Retry</Button>
                    }
                />
            ) : (
                <>
                {hasNextPage && (
                    <div className="mb-3">
                        <Alert variant="info">
                            <Info aria-hidden />
                            <AlertDescription>
                                Showing {applications.length} candidates
                                {requisitionId ? " for this role" : ""}. More remain —
                                load the next page, or narrow by {mode === ViewLayout.BOARD ? "role above" : "the Position filter"}.
                            </AlertDescription>
                        </Alert>
                        <div className="mt-2">
                            <Button
                                variant={ButtonVariant.GHOST}
                                size={ButtonSize.SM}
                                disabled={isFetchingNextPage}
                                onClick={() => fetchNextPage()}
                            >
                                {isFetchingNextPage ? "Loading…" : "Load more"}
                            </Button>
                        </div>
                    </div>
                )}
                {mode === ViewLayout.BOARD ? (
                <div className="flex gap-3 overflow-x-auto pb-2">
                    {/* Candidates whose stage is missing or was removed are listed first rather than
                        silently left off the board — otherwise the column counts never add up to the list. */}
                    {[...(byStatus.unassigned.length ? [null] : []), ...statuses].map((s) => {
                        const cards = s ? byStatus.map.get(s.id) ?? [] : byStatus.unassigned;
                        return (
                            <div
                                key={s?.id ?? "unassigned"}
                                onDragOver={s && canWrite ? (e) => e.preventDefault() : undefined}
                                onDrop={s && canWrite ? () => { const app = applications.find((a) => a.id === dragId); if (app) attemptMove(app, s); setDragId(null); } : undefined}
                                className="min-w-[210px] max-w-[240px] sm:min-w-[250px] sm:max-w-[280px] flex-none rounded-2xl bg-muted/50 p-2"
                            >
                                <div className="mb-2 flex items-center gap-2 px-0.5">
                                    <span
                                        className="size-2.5 shrink-0 rounded-full bg-muted-foreground"
                                        style={s?.color ? { backgroundColor: s.color } : undefined}
                                    />
                                    <span className="min-w-0 flex-1 break-words text-[13px] font-semibold">
                                        {s ? s.name : "No stage"}
                                    </span>
                                    <Badge variant='neutral'>{String(cards.length)}</Badge>
                                </div>
                                <div className="flex flex-col gap-2">
                                    {/* Drag moves a candidate between stages; a plain click opens
                                        them. onClick is guarded on dragId so releasing a drag is
                                        never treated as a click. */}
                                    {cards.map((a) => (
                                        <div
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
                                            className={`rounded-[6px] bg-background p-2.5 shadow-sm transition-shadow hover:shadow-md${canWrite ? " cursor-grab" : " cursor-pointer"}${dragId === a.id ? " opacity-50" : ""}`}
                                        >
                                            <p className="break-words text-[13.5px] font-semibold">
                                                {applicantName(a)}
                                            </p>
                                            <p className="break-words text-xs text-muted-foreground">
                                                {a.requisition?.title ?? "No role"}
                                            </p>
                                            <div className="mt-1.5 flex flex-wrap gap-1">
                                                <ScoreChip application={a} />
                                                <WaitingChip application={a} />
                                            </div>
                                        </div>
                                    ))}
                                    {cards.length === 0 && (
                                        <p className="px-0.5 py-2 text-xs text-muted-foreground">
                                            {canWrite ? "No candidates. Drag one here." : "No candidates."}
                                        </p>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                /* The shared table engine, not a hand-written table. It brings sorting,
                       per-column search, column show/hide, export and per-user column
                       preferences — none of which the previous markup had — and the columns
                       are the SAME definition the overview drill-downs use, so two views of
                       the same records cannot drift apart. */
                <DataTable
                    caption="Recruitment Pipeline"
                    columns={tableColumns as any}
                    columnFilters={columnFilters}
                    onColumnFiltersChange={setColumnFilters}
                    data={applications}
                    getRowId={(r) => r.id}
                    loading={isLoading}
                    stateKey="recruitment.pipeline"
                    groupableColumns={false}
                    empty={
                        <EmptyState
                            icon={<Users size={24} />}
                            title={noPipelineCopy.title}
                            description={noPipelineCopy.hint}
                            size="sm"
                        />
                    }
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

            {/* A stage with an email asks before anything is sent */}
            <ConfirmDialog
                open={!!emailAsk}
                onClose={() => setEmailAsk(null)}
                icon={<CircleHelp />}
                title={`Move to "${emailAsk?.status.name ?? ""}"?`}
                message="This stage has an email for the candidate. It is sent only if you switch it on."
                confirmLabel="Move candidate"
                loading={moveMut.isPending}
                onConfirm={() => {
                    if (emailAsk) {
                        moveMut.mutate({ id: emailAsk.application.id, statusId: emailAsk.status.id, revisionCount: emailAsk.application.revisionCount, notify }, { onSettled: () => setEmailAsk(null) });
                    }
                }}
            >
                <EmailToggle checked={notify} onChange={setNotify} label="Email the candidate" />
            </ConfirmDialog>

            {/* Rejection reason capture on move to a terminal/requires-reason stage */}
            <FormDialog
                open={!!pending}
                onOpenChange={(o) => !o && setPending(null)}
                title={`Move to "${pending?.status.name ?? ""}"`}
                description="A reason is required for this stage"
                icon={<AlertCircle size={20} />}
                size="sm"
                formId="candidate-reject"
                submitLabel="Confirm"
                submitVariant="destructive"
                submitting={moveMut.isPending}
                submitDisabled={!rejectReasonId}
                hasUnsavedChanges={Boolean(rejectReasonId || rejectNote.trim())}
            >
                <form
                    id="candidate-reject"
                    className="flex flex-col gap-4"
                    onSubmit={(e) => { e.preventDefault(); confirmReject(); }}
                >
                    {pending?.status.autoEmailBody && <EmailToggle checked={notify} onChange={setNotify} label="Email the candidate" />}
                    <div className="flex flex-col gap-1.5">
                        <label className="text-sm font-medium">
                            Reason <span aria-hidden>*</span>
                        </label>
                        <Select
                            items={reasons.map((r) => ({ value: r.id, label: r.reason }))}
                            value={rejectReasonId}
                            onValueChange={(val) => setRejectReasonId(String(val ?? ""))}
                            disabled={reasons.length === 0}
                        >
                            <SelectTrigger className="w-full" disabled={reasons.length === 0}>
                                <SelectValue placeholder={reasons.length ? "Choose a reason" : "No reasons set up yet"} />
                            </SelectTrigger>
                            <SelectContent>
                                {reasons.map((r) => (
                                    <SelectItem key={r.id} value={r.id}>{r.reason}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {reasons.length === 0 && (
                            <p className="text-xs text-muted-foreground">Add rejection reasons in Configure first.</p>
                        )}
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <label className="text-sm font-medium">Note</label>
                        <Textarea
                            value={rejectNote}
                            onChange={(e) => setRejectNote(e.target.value)}
                            placeholder="Optional — anything the next reviewer should know"
                            rows={2}
                        />
                    </div>
                </form>
            </FormDialog>

            {/* Interviews + scorecards for one application */}
            <FormDialog
                open={!!interviewsFor}
                onOpenChange={(o) => !o && setInterviewsFor(null)}
                title={interviewsFor ? applicantName(interviewsFor) : "Interviews"}
                description="Interviews and Scorecards"
                icon={<MessageSquare size={20} />}
                size="lg"
            >
                {interviewsFor && (
                    <InterviewsPanel applicationId={interviewsFor.id} applicantName={applicantName(interviewsFor)} />
                )}
            </FormDialog>

            {/* Offer for one application */}
            <FormDialog
                open={!!offerFor}
                onOpenChange={(o) => !o && setOfferFor(null)}
                title={offerFor ? applicantName(offerFor) : "Offer"}
                description="Offer and Approval"
                icon={<Wallet size={20} />}
                size="default"
            >
                {offerFor && (
                    <OfferPanel
                        applicationId={offerFor.id}
                        applicantName={applicantName(offerFor)}
                        companyId={companyId ?? offerFor.applicant?.companyId ?? undefined}
                    />
                )}
            </FormDialog>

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
        </div>
    );
};

export default PipelineView;
