import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, LayoutGrid, List, Trash2, Plus, Briefcase } from "lucide-react";
import {
    toast, confirmDialog,
} from "@app/modules/common/components/ui";
import { Badge } from "@/ds/ui/badge";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";
import { Tooltip } from "@/ds/ui/tooltip";
import { Spinner } from "@/ds/ui/spinner";
import { AutoGrid } from "@/ds/patterns/auto-grid";
import { PageHeader } from "@/ds/patterns/page-header";
import { EntityCard } from "@/ds/patterns/entity-card";
import { EmptyState } from "@/ds/patterns/empty-state";
import Button from "@/components/common/button/Button";
import IconButton from "@/components/common/button/IconButton";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { DataTable } from "@/ds/patterns/data-table";

import { queryKeys } from "@/lib/queryKeys";
import { useRememberedChoice } from "@/hooks/useRememberedChoice";
import { ViewLayout } from "@/constants/common";
import { COPY, TERMS } from "./terms";
import { useRecruitmentBranches } from "@/hooks/useRecruitmentBranches";
import { useEmployeeLevels } from "@/hooks/useEmployeeLevels";
import {
    getRequisitions, archiveRequisition, submitRequisitionApproval,
    type JobRequisition, type OrgScoped,
} from "@services/recruitment";
import { formatDate } from "@utils/dateFormats";
import { apiErrorMessage } from "@utils/apiError";
import { canDelete, canSection } from "@utils/can";
import {
    stageOf, ctcLabel, requisitionColumns,
} from "./requisitionColumns";
import { useNavigate } from "react-router-dom";

const RequisitionsView = ({ companyId }: OrgScoped) => {
    const canWrite = canSection("recruitment", "write");
    const canRemove = canDelete("recruitment");
    const navigate = useNavigate();
    const qc = useQueryClient();

    const [mode, setMode] = useRememberedChoice<ViewLayout>(
        "recruitment:roles-view", [ViewLayout.CARDS, ViewLayout.LIST], ViewLayout.CARDS,
    );
    const { byId: branchById } = useRecruitmentBranches({ companyId });
    const { levels } = useEmployeeLevels();
    const levelById = useMemo(() => new Map(levels.map((l) => [l.id, l.name])), [levels]);

    const { data: requisitions = [], isLoading, isError, error, refetch } = useQuery({
        queryKey: queryKeys.recruitment.requisitions(companyId ?? "", false),
        queryFn: () => getRequisitions(companyId),
    });

    const invalidate = () => qc.invalidateQueries({ queryKey: queryKeys.recruitment.all });

    const openRoleMut = useMutation({
        mutationFn: (r: JobRequisition) => submitRequisitionApproval(r.id),
        onSuccess: () => { toast({ icon: "success", title: "Role opened for hiring" }); invalidate(); },
        onError: (err) => { toast({ icon: "error", title: apiErrorMessage(err, "Could not open the role") }); invalidate(); },
    });

    const archiveMut = useMutation({
        mutationFn: (id: string) => archiveRequisition(id),
        onSuccess: (data: { message?: string } | undefined) => { toast({ icon: "success", title: data?.message ?? "Requisition archived" }); invalidate(); },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not archive the requisition") }),
    });

    const withCompany = (path: string) => {
        const q = new URLSearchParams();
        if (companyId) q.set("companyId", companyId);
        return `${path}${q.toString() ? `?${q}` : ""}`;
    };
    const openCreate = () => navigate(withCompany("/recruitment/jobs/create"));
    const openEdit = (r: JobRequisition) => navigate(withCompany(`/recruitment/jobs/${r.id}/edit`));

    const archive = async (r: JobRequisition) => {
        const ok = await confirmDialog({
            icon: "warning",
            title: "Archive this requisition?",
            text: `"${r.title}" moves to Archive. Its job adverts come off the careers page. Restore or permanently delete it from the Archive tab.`,
            confirmText: "Archive",
        });
        if (ok) archiveMut.mutate(r.id);
    };

    const listActions = (r: JobRequisition) => {
        if (!canWrite) return null;
        const canOpen = !r.approvalPending && r.status !== 1;
        return (
            <div
                className="flex shrink-0 items-center gap-1 whitespace-nowrap"
                onClick={(e) => e.stopPropagation()}
            >
                {canOpen && (
                    <IconButton
                        icon={<Check size={16} />}
                        label="Open for hiring"
                        variant={ButtonVariant.TINTED} size={ButtonSize.SM}
                        tooltip
                        disabled={openRoleMut.isPending}
                        onClick={() => openRoleMut.mutate(r)}
                    />
                )}
                {canRemove && (
                    <IconButton
                        icon={<Trash2 size={16} />}
                        label="Archive"
                        variant={ButtonVariant.TINTED} size={ButtonSize.SM} className="[--tint:var(--cta-danger)]"
                        tooltip
                        disabled={archiveMut.isPending}
                        onClick={() => archive(r)}
                    />
                )}
            </div>
        );
    };

    const cardActions = (r: JobRequisition) => {
        if (!canWrite) return null;
        const canOpen = !r.approvalPending && r.status !== 1;
        return (
            <div className="flex w-full flex-wrap items-center gap-1">
                {canOpen && (
                    <Button
                        variant={ButtonVariant.GHOST}
                        size={ButtonSize.SM}
                        startIcon={<Check size={16} />}
                        disabled={openRoleMut.isPending}
                        onClick={() => openRoleMut.mutate(r)}
                        className="min-h-8"
                    >
                        Open
                    </Button>
                )}
                <span className="flex-1" />
                {canRemove && (
                    <IconButton
                        icon={<Trash2 size={16} />}
                        label="Archive"
                        variant={ButtonVariant.TINTED} size={ButtonSize.SM} className="[--tint:var(--cta-danger)]"
                        tooltip
                        disabled={archiveMut.isPending}
                        onClick={() => archive(r)}
                    />
                )}
            </div>
        );
    };

    const listColumns = useMemo(
        () => requisitionColumns({
            branchName: (id) => branchById.get(id)?.name,
            levelName: (id) => levelById.get(id),
            actions: canWrite ? listActions : undefined,
            omit: ["ref"],
        }),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: actions use live mutators
        [branchById, levelById, canWrite, archiveMut.isPending, openRoleMut.isPending, navigate, companyId],
    );

    return (
        <div className="mx-auto max-w-[1600px] p-3 sm:p-4">
            <PageHeader
                title={TERMS.Requisitions}
                description="A role is a request to hire. Raise it, then publish it to the careers page."
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        <ToggleGroup
                            aria-label="Roles view"
                            variant="outline"
                            spacing={0}
                            value={[mode]}
                            onValueChange={([next]) => next && setMode(next as ViewLayout)}
                        >
                            <Tooltip content="Cards">
                                <ToggleGroupItem value={ViewLayout.CARDS} aria-label="Cards">
                                    <LayoutGrid aria-hidden />
                                </ToggleGroupItem>
                            </Tooltip>
                            <Tooltip content="List">
                                <ToggleGroupItem value={ViewLayout.LIST} aria-label="List">
                                    <List aria-hidden />
                                </ToggleGroupItem>
                            </Tooltip>
                        </ToggleGroup>
                        {canWrite && (
                            <Button size={ButtonSize.SM} startIcon={<Plus size={16} />} onClick={openCreate}>
                                Create Role
                            </Button>
                        )}
                    </div>
                }
            />

            <div className="mt-4">
                {isLoading ? (
                    <div className="flex justify-center py-12">
                        <Spinner className="size-7 text-primary" aria-label="Loading roles" />
                    </div>
                ) : isError ? (
                    <EmptyState
                        variant="error"
                        title="Could not load the roles"
                        description={apiErrorMessage(error, "Check your connection and try again.")}
                        action={<Button onClick={() => refetch()}>Retry</Button>}
                    />
                ) : requisitions.length === 0 ? (
                    <EmptyState
                        icon={<Briefcase size={24} />}
                        title={COPY.noRequisitions.title}
                        description={COPY.noRequisitions.hint}
                        action={canWrite ? (
                            <Button onClick={openCreate}>Create Role</Button>
                        ) : undefined}
                    />
                ) : mode === ViewLayout.LIST ? (
                    <DataTable
                        caption="Recruitment Roles"
                        columns={listColumns as any}
                        data={requisitions}
                        getRowId={(r) => r.id}
                        loading={isLoading}
                        stateKey="recruitment.roles"
                        groupableColumns={false}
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
                                            title: `Archive ${selected.length} roles?`,
                                            text: "They move to Archive with their job adverts. Restore or permanently delete from the Archive tab.",
                                            confirmText: "Archive",
                                        });
                                        if (!ok) return;
                                        await Promise.allSettled(selected.map((r) => archiveMut.mutateAsync(r.id)));
                                    }}
                                >
                                    Archive selected
                                </Button>
                            );
                        }}
                        onRowClick={canWrite ? (r) => openEdit(r) : undefined}
                        rowLabel={(r) => r.title || "Open role"}
                        searchPlaceholder="Search roles…"
                    />
                ) : (
                    <AutoGrid min={320}>
                        {requisitions.map((r) => {
                            const meta = stageOf(r);
                            const ctc = ctcLabel(r.minCtc, r.maxCtc, r.currency);
                            const branchName = r.branchId ? branchById.get(r.branchId)?.name : undefined;
                            const levelLabel = r.employeeLevelId ? levelById.get(r.employeeLevelId) : undefined;
                            const tagItems = [
                                { label: `${r.filledCount}/${r.headcount} filled`, tone: "brand" as const },
                                ...(r.requisitionStage?.name
                                    ? [{ label: r.requisitionStage.name, tone: "info" as const }]
                                    : []),
                                ...(levelLabel ? [{ label: levelLabel, tone: "info" as const }] : []),
                                ...(ctc ? [{ label: ctc, tone: "neutral" as const }] : []),
                                ...(r.targetStartDate
                                    ? [{ label: `Starts ${formatDate(r.targetStartDate)}`, tone: "cyan" as const }]
                                    : []),
                            ];
                            return (
                                <EntityCard
                                    key={r.id}
                                    icon={<Briefcase size={20} />}
                                    tone="blue"
                                    title={r.title}
                                    subtitle={[r.prefix, branchName].filter(Boolean).join(" · ") || undefined}
                                    description={r.jobDescription || undefined}
                                    status={<Badge variant={meta.tone}>{meta.label}</Badge>}
                                    meta={
                                        tagItems.length > 0 ? (
                                            <>
                                                {tagItems.map((t) => (
                                                    <Badge key={t.label} variant={t.tone}>{t.label}</Badge>
                                                ))}
                                            </>
                                        ) : undefined
                                    }
                                    actions={canWrite ? cardActions(r) : undefined}
                                    onOpen={canWrite ? () => openEdit(r) : undefined}
                                />
                            );
                        })}
                    </AutoGrid>
                )}
            </div>
        </div>
    );
};

export default RequisitionsView;
