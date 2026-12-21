import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Box, Stack, Typography, CircularProgress, DialogContent } from "@mui/material";
import { Eye, Copy, Trash2, Plus } from "lucide-react";
import {
    AutoGrid, ListHeader, EntityCard, TRIO,
    type EntityCardTag,
    WtSwitch, toast, confirmDialog, WtEmptyState,
    CardsListViewSwitch, type CardsListView,
    GlassDialog,
} from "@app/modules/common/components/ui";
import Button from "@/components/common/button/Button";
import IconButton from "@/components/common/button/IconButton";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { DataTable } from '@/ds/patterns/data-table';
import { BrandHeader } from "@/ds/patterns/brand-header";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";
import DOMPurify from "dompurify";

import { queryKeys } from "@/lib/queryKeys";
import { useRememberedChoice } from "@/hooks/useRememberedChoice";
import { apiErrorMessage } from "@utils/apiError";
import { canDelete, canSection } from "@utils/can";
import { COPY, TERMS } from "./terms";
import {
    getPostings, updatePosting, deletePosting, getRequisitions,
    type JobPosting, type OrgScoped,
} from "@services/recruitment";
import { isRoleOpenForCandidates } from "@utils/requisitions";
import { postingColumns } from "./postingColumns";

/**
 * Job adverts — the public face of an approved role.
 *
 * The link a recruiter copies comes from the SERVER (`posting.publicUrl`). Copy is shown
 * only when `publicUrl` is set — no careers site configured ⇒ no inert control.
 *
 * Create Role lives on Roles. New Advert + Edit open JobCreateWizardHost
 * (`/recruitment/jobs/adverts/new` · `/recruitment/jobs/adverts/:id/edit`).
 */

const PostingsView = ({ companyId }: OrgScoped) => {
    const canWrite = canSection("recruitment", "write");
    const canRemove = canDelete("recruitment");
    const navigate = useNavigate();
    const qc = useQueryClient();
    const [mode, setMode] = useRememberedChoice<CardsListView>(
        "recruitment:adverts-view", ["cards", "list"], "cards",
    );
    const [preview, setPreview] = useState<JobPosting | null>(null);

    const { data: postings = [], isLoading, isError, error, refetch } = useQuery({
        queryKey: queryKeys.recruitment.postings(companyId),
        queryFn: () => getPostings(companyId),
    });
    const { data: requisitions = [] } = useQuery({
        queryKey: queryKeys.recruitment.requisitions(companyId),
        queryFn: () => getRequisitions(companyId),
    });
    const approved = useMemo(
        () => requisitions.filter(isRoleOpenForCandidates),
        [requisitions],
    );

    const invalidate = () => qc.invalidateQueries({ queryKey: queryKeys.recruitment.postings(companyId) });

    const withCompany = (path: string) => {
        const q = new URLSearchParams();
        if (companyId) q.set("companyId", companyId);
        return `${path}${q.toString() ? `?${q}` : ""}`;
    };
    /** Same wizard host as Edit — attach mode (pick open role, create posting only). */
    const openAttach = () => navigate(withCompany("/recruitment/jobs/adverts/new"));
    const openEdit = (p: JobPosting) => navigate(withCompany(`/recruitment/jobs/adverts/${p.id}/edit`));

    const publishMut = useMutation({
        mutationFn: (vars: { id: string; isPublished: boolean }) => updatePosting(vars.id, { isPublished: vars.isPublished }),
        onSuccess: (_d, vars) => { toast({ icon: "success", title: vars.isPublished ? "Advert is live on the careers page" : "Advert taken down" }); invalidate(); },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not update the advert") }),
    });
    const deleteMut = useMutation({
        mutationFn: (id: string) => deletePosting(id),
        onSuccess: () => { toast({ icon: "success", title: "Advert removed" }); invalidate(); },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not remove the advert") }),
    });

    /** One row at a time: the switch and the bin stay disabled until that row's write lands. */
    const busy = (id: string) =>
        (publishMut.isPending && publishMut.variables?.id === id) || (deleteMut.isPending && deleteMut.variables === id);

    const copyLink = async (p: JobPosting) => {
        if (!p.publicUrl) return;
        try { await navigator.clipboard.writeText(p.publicUrl); toast({ icon: "success", title: "Public link copied" }); }
        catch { toast({ icon: "info", title: p.publicUrl }); }
    };
    const remove = async (p: JobPosting) => {
        if (await confirmDialog({
            icon: "warning",
            title: "Archive this advert?",
            text: `"${p.title}" comes off the careers page and moves to Archive. Restore or permanently delete it from the Archive tab.`,
            confirmText: "Archive",
        })) deleteMut.mutate(p.id);
    };

    /** List: switch + icons, one line. Edit is row-click; no "Publish" label (aria covers it). */
    const listActions = (p: JobPosting) => (
        <Stack
            direction="row"
            alignItems="center"
            spacing={0.5}
            flexWrap="nowrap"
            onClick={(e) => e.stopPropagation()}
            sx={{ whiteSpace: "nowrap", cursor: "default" }}
        >
            {canWrite && (
                <WtSwitch
                    size="sm"
                    checked={p.isPublished}
                    disabled={busy(p.id)}
                    aria-label={p.isPublished ? "Unpublish advert" : "Publish advert"}
                    onChange={(e) => publishMut.mutate({ id: p.id, isPublished: e.target.checked })}
                />
            )}
            <IconButton icon={<Eye size={16} />} label="Preview advert" variant={ButtonVariant.GHOST} tooltip onClick={() => setPreview(p)} />
            {p.publicUrl ? (
                <IconButton icon={<Copy size={16} />} label="Copy public link" variant={ButtonVariant.GHOST} tooltip onClick={() => copyLink(p)} />
            ) : null}
            {canRemove && (
                <IconButton
                    icon={<Trash2 size={16} />}
                    label="Archive"
                    variant={ButtonVariant.DESTRUCTIVE}
                    tooltip
                    disabled={busy(p.id)}
                    onClick={() => remove(p)}
                />
            )}
        </Stack>
    );

    /** Card footer: Publish + copy + Archive. Edit = whole-card click → wizard. */
    const cardActions = (p: JobPosting) => (
        <Stack
            direction="row"
            alignItems="center"
            spacing={0.5}
            flexWrap="wrap"
            useFlexGap
            onClick={(e) => e.stopPropagation()}
            sx={{ width: "100%", cursor: "default" }}
        >
            {canWrite && (
                <Stack direction="row" alignItems="center" spacing={0.75}>
                    <WtSwitch
                        size="sm"
                        checked={p.isPublished}
                        disabled={busy(p.id)}
                        aria-label={p.isPublished ? "Unpublish advert" : "Publish advert"}
                        onChange={(e) => publishMut.mutate({ id: p.id, isPublished: e.target.checked })}
                    />
                    <Typography sx={{ fontSize: 12, fontWeight: 600 }}>Publish</Typography>
                </Stack>
            )}
            <Box sx={{ flex: 1 }} />
            <IconButton icon={<Eye size={16} />} label="Preview advert" variant={ButtonVariant.GHOST} tooltip onClick={() => setPreview(p)} />
            {p.publicUrl ? (
                <IconButton icon={<Copy size={16} />} label="Copy public link" variant={ButtonVariant.GHOST} tooltip onClick={() => copyLink(p)} />
            ) : null}
            {canRemove && (
                <IconButton
                    icon={<Trash2 size={16} />}
                    label="Archive"
                    variant={ButtonVariant.DESTRUCTIVE}
                    tooltip
                    disabled={busy(p.id)}
                    onClick={() => remove(p)}
                />
            )}
        </Stack>
    );

    const listColumns = useMemo(
        () => postingColumns({
            actions: listActions,
            omit: ["ref"],
        }),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- actions use live mutators
        [canWrite, canRemove, publishMut.isPending, deleteMut.isPending, publishMut.variables, deleteMut.variables],
    );

    return (
        <Box sx={{ p: { xs: 1.5, sm: 2 }, maxWidth: 1600, mx: "auto" }}>
            <ListHeader
                title={TERMS.Postings}
                subtitle="Public adverts for approved roles — shown on the careers page."
                actions={
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        <CardsListViewSwitch
                            ariaLabel="Job adverts view"
                            value={mode}
                            onChange={setMode}
                        />
                        {canWrite && approved.length > 0 && (
                            <Button size={ButtonSize.SM} startIcon={<Plus size={16} />} onClick={openAttach}>
                                New Advert
                            </Button>
                        )}
                    </Stack>
                }
            />

            {isLoading ? (
                <Stack alignItems="center" sx={{ py: 6 }}><CircularProgress size={28} /></Stack>
            ) : isError ? (
                <WtEmptyState
                    variant="error"
                    title="Could not load the adverts"
                    hint={apiErrorMessage(error, "Check your connection and try again.")}
                    actionLabel="Retry"
                    onAction={() => refetch()}
                />
            ) : postings.length === 0 ? (
                <WtEmptyState
                    icon="notification-status"
                    title={COPY.noPostings.title}
                    hint={
                        canWrite && approved.length > 0
                            ? COPY.noPostings.hint
                            : "Raise a role under Roles first, then publish an advert here."
                    }
                    actionLabel={canWrite && approved.length > 0 ? COPY.noPostings.action : undefined}
                    onAction={canWrite && approved.length > 0 ? openAttach : undefined}
                />
            ) : mode === "list" ? (
                <DataTable
                    caption="Recruitment Adverts"
                    columns={listColumns as any}
                    data={postings}
                    getRowId={(r) => r.id}
                    loading={isLoading}
                    stateKey="recruitment.adverts"
                    groupableColumns={false}
                    selectable={canRemove}
                    selectionActions={(rows) => {
                        const selected = rows.map((r) => r.original);
                        return (
                            <Button
                                size={ButtonSize.SM}
                                variant={ButtonVariant.DESTRUCTIVE}
                                disabled={deleteMut.isPending}
                                onClick={async () => {
                                    const ok = await confirmDialog({
                                        icon: "warning",
                                        title: `Archive ${selected.length} adverts?`,
                                        text: "They come off the careers page and move to Archive. Restore or permanently delete from the Archive tab.",
                                        confirmText: "Archive",
                                    });
                                    if (!ok) return;
                                    await Promise.allSettled(selected.map((p) => deleteMut.mutateAsync(p.id)));
                                }}
                            >
                                Archive selected
                            </Button>
                        );
                    }}
                    onRowClick={canWrite ? (r) => openEdit(r) : undefined}
                    rowLabel={(r) => r.title || "Open advert"}
                    searchPlaceholder="Search adverts…"
                />
            ) : (
                <AutoGrid min={320}>
                    {postings.map((p) => {
                        const tags: EntityCardTag[] = [
                            ...(p.location ? [{ label: p.location, tone: "neutral" as const }] : []),
                            ...(p.isRemote ? [{ label: "Remote", tone: "cyan" as const }] : []),
                            ...(p.showSalary ? [{ label: "Salary shown", tone: "success" as const }] : []),
                            ...(p.employmentType ? [{ label: p.employmentType, tone: "neutral" as const }] : []),
                        ];
                        return (
                            <EntityCard
                                key={p.id}
                                icon="notification-status"
                                iconTrio={p.isPublished ? TRIO.green : TRIO.cyan}
                                title={p.title}
                                subtitle={p.requisition?.prefix || undefined}
                                status={{
                                    label: p.isPublished ? "Published" : "Draft",
                                    tone: p.isPublished ? "success" : "warning",
                                }}
                                tags={tags}
                                actions={cardActions(p)}
                                onClick={canWrite ? () => openEdit(p) : undefined}
                            />
                        );
                    })}
                </AutoGrid>
            )}

            {preview && (
                <GlassDialog
                    open
                    onClose={() => setPreview(null)}
                    maxWidth="md"
                    disableUnsavedChangesGuard
                    header={
                        <BrandHeader
                            title={preview.title}
                            subtitle={preview.isPublished ? "Published" : "Draft"}
                            icon={<DynamicIcon name="notification-status" />}
                            onClose={() => setPreview(null)}
                        />
                    }
                >
                    <DialogContent sx={{ px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 2.5 } }}>
                        <Stack spacing={2}>
                            {(preview.location || preview.isRemote || preview.employmentType) && (
                                <Stack direction="row" flexWrap="wrap" spacing={0.75} useFlexGap>
                                    {preview.location && (
                                        <Typography sx={{ fontSize: 12.5, px: 1, py: 0.25, borderRadius: 1, bgcolor: "action.hover" }}>
                                            {preview.location}
                                        </Typography>
                                    )}
                                    {preview.isRemote && (
                                        <Typography sx={{ fontSize: 12.5, px: 1, py: 0.25, borderRadius: 1, bgcolor: "action.hover" }}>
                                            Remote
                                        </Typography>
                                    )}
                                    {preview.employmentType && (
                                        <Typography sx={{ fontSize: 12.5, px: 1, py: 0.25, borderRadius: 1, bgcolor: "action.hover" }}>
                                            {preview.employmentType}
                                        </Typography>
                                    )}
                                </Stack>
                            )}
                            {/* descriptionHtml is sanitized server-side on save */}
                            {preview.descriptionHtml ? (
                                <Box
                                    sx={{
                                        fontSize: 14,
                                        lineHeight: 1.65,
                                        "& h1,& h2,& h3,& h4": { fontWeight: 700, mt: 1.5, mb: 0.5 },
                                        "& ul,& ol": { pl: 2.5 },
                                        "& p": { mb: 1 },
                                        "& a": { color: "primary.main" },
                                    }}
                                    dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(preview.descriptionHtml) }}
                                />
                            ) : (
                                <Typography sx={{ fontSize: 13, color: "text.disabled" }}>
                                    No description added yet.
                                </Typography>
                            )}
                        </Stack>
                    </DialogContent>
                </GlassDialog>
            )}
        </Box>
    );
};

export default PostingsView;
