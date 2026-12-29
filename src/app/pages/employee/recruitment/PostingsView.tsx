import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Eye, Copy, Share2, LayoutGrid, List, Trash2, Plus, Megaphone } from "lucide-react";
import {
    toast, confirmDialog,
} from "@app/modules/common/components/ui";
import Button from "@/components/common/button/Button";
import IconButton from "@/components/common/button/IconButton";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { DataTable } from "@/ds/patterns/data-table";
import { Spinner } from "@/ds/ui/spinner";
import { Badge } from "@/ds/ui/badge";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";
import { Tooltip } from "@/ds/ui/tooltip";
import { Switch } from "@/ds/ui/switch";
import { AutoGrid } from "@/ds/patterns/auto-grid";
import { PageHeader } from "@/ds/patterns/page-header";
import { EntityCard } from "@/ds/patterns/entity-card";
import { EmptyState } from "@/ds/patterns/empty-state";
import { FormDialog } from "@/ds/patterns/form-dialog";
import DOMPurify from "dompurify";

import { queryKeys } from "@/lib/queryKeys";
import { useRememberedChoice } from "@/hooks/useRememberedChoice";
import { ViewLayout } from "@/constants/common";
import { apiErrorMessage } from "@utils/apiError";
import { canDelete, canSection } from "@utils/can";
import { COPY, TERMS } from "./terms";
import {
    getPostings, updatePosting, deletePosting, getRequisitions,
    type JobPosting, type OrgScoped,
} from "@services/recruitment";
import { isRoleOpenForCandidates } from "@utils/requisitions";
import { postingColumns } from "./postingColumns";
import { useShare } from "@/components/common/share/useShare";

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
    const [mode, setMode] = useRememberedChoice<ViewLayout>(
        "recruitment:adverts-view", [ViewLayout.CARDS, ViewLayout.LIST], ViewLayout.CARDS,
    );
    const { share, shareDialog } = useShare();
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

    const shareAdvert = (p: JobPosting) => {
        if (p.publicUrl) share({ title: p.title, url: p.publicUrl });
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
        <div
            className="flex items-center gap-1 flex-nowrap whitespace-nowrap cursor-default"
            onClick={(e) => e.stopPropagation()}
        >
            {canWrite && (
                <Switch
                    size="sm"
                    checked={p.isPublished}
                    disabled={busy(p.id)}
                    aria-label={p.isPublished ? "Unpublish advert" : "Publish advert"}
                    onCheckedChange={(checked) => publishMut.mutate({ id: p.id, isPublished: checked })}
                />
            )}
            <IconButton icon={<Eye size={16} />} label="Preview advert" variant={ButtonVariant.TINTED} size={ButtonSize.SM} tooltip onClick={() => setPreview(p)} />
            {p.publicUrl ? (
                <IconButton icon={<Share2 size={16} />} label="Share public link" variant={ButtonVariant.TINTED} size={ButtonSize.SM} tooltip onClick={() => shareAdvert(p)} />
            ) : null}
            {canRemove && (
                <IconButton
                    icon={<Trash2 size={16} />}
                    label="Archive"
                    variant={ButtonVariant.TINTED} size={ButtonSize.SM} className="[--tint:var(--cta-danger)]"
                    tooltip
                    disabled={busy(p.id)}
                    onClick={() => remove(p)}
                />
            )}
        </div>
    );

    /** Card footer: Publish toggle + copy + Archive. Edit = whole-card click → wizard. */
    const cardActions = (p: JobPosting) => (
        <div
            className="flex flex-wrap items-center gap-1 w-full cursor-default"
            onClick={(e) => e.stopPropagation()}
        >
            {canWrite && (
                <div className="flex items-center gap-1.5">
                    <Switch
                        size="sm"
                        checked={p.isPublished}
                        disabled={busy(p.id)}
                        aria-label={p.isPublished ? "Unpublish advert" : "Publish advert"}
                        onCheckedChange={(checked) => publishMut.mutate({ id: p.id, isPublished: checked })}
                    />
                    <span className="text-xs font-semibold">Publish</span>
                </div>
            )}
            <div className="flex-1" />
            <IconButton icon={<Eye size={16} />} label="Preview advert" variant={ButtonVariant.TINTED} size={ButtonSize.SM} tooltip onClick={() => setPreview(p)} />
            {p.publicUrl ? (
                <IconButton icon={<Share2 size={16} />} label="Share public link" variant={ButtonVariant.TINTED} size={ButtonSize.SM} tooltip onClick={() => shareAdvert(p)} />
            ) : null}
            {canRemove && (
                <IconButton
                    icon={<Trash2 size={16} />}
                    label="Archive"
                    variant={ButtonVariant.TINTED} size={ButtonSize.SM} className="[--tint:var(--cta-danger)]"
                    tooltip
                    disabled={busy(p.id)}
                    onClick={() => remove(p)}
                />
            )}
        </div>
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
        <div className="mx-auto max-w-[1600px] p-3 sm:p-4">
            <PageHeader
                title={TERMS.Postings}
                description="Public adverts for approved roles — shown on the careers page."
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        <ToggleGroup
                            aria-label="Job adverts view"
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
                        {canWrite && approved.length > 0 && (
                            <Button size={ButtonSize.SM} startIcon={<Plus size={16} />} onClick={openAttach}>
                                New Advert
                            </Button>
                        )}
                    </div>
                }
            />

            <div className="mt-4">
                {isLoading ? (
                    <div className="flex items-center justify-center py-12">
                        <Spinner className="size-7 text-primary" />
                    </div>
                ) : isError ? (
                    <EmptyState
                        variant="error"
                        title="Could not load the adverts"
                        description={apiErrorMessage(error, "Check your connection and try again.")}
                        action={
                            <Button size={ButtonSize.SM} onClick={() => refetch()}>Retry</Button>
                        }
                    />
                ) : postings.length === 0 ? (
                    <EmptyState
                        icon={<Megaphone size={24} />}
                        title={COPY.noPostings.title}
                        description={
                            canWrite && approved.length > 0
                                ? COPY.noPostings.hint
                                : "Raise a role under Roles first, then publish an advert here."
                        }
                        action={
                            canWrite && approved.length > 0 ? (
                                <Button size={ButtonSize.SM} startIcon={<Plus size={16} />} onClick={openAttach}>
                                    {COPY.noPostings.action}
                                </Button>
                            ) : undefined
                        }
                    />
                ) : mode === ViewLayout.LIST ? (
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
                        {postings.map((p) => (
                            <EntityCard
                                key={p.id}
                                icon={<Megaphone size={20} />}
                                tone={p.isPublished ? "green" : "cyan"}
                                title={p.title}
                                subtitle={p.requisition?.prefix}
                                status={
                                    <Badge variant={p.isPublished ? "success" : "warning"}>
                                        {p.isPublished ? "Published" : "Draft"}
                                    </Badge>
                                }
                                meta={
                                    <>
                                        {p.location && <Badge variant="neutral">{p.location}</Badge>}
                                        {p.isRemote && <Badge variant="cyan">Remote</Badge>}
                                        {p.showSalary && <Badge variant="success">Salary shown</Badge>}
                                        {p.employmentType && <Badge variant="neutral">{p.employmentType}</Badge>}
                                    </>
                                }
                                actions={cardActions(p)}
                                onOpen={canWrite ? () => openEdit(p) : undefined}
                            />
                        ))}
                    </AutoGrid>
                )}
            </div>

            {preview && (
                <FormDialog
                    open
                    onOpenChange={(o) => !o && setPreview(null)}
                    title={preview.title}
                    description={preview.isPublished ? "Published" : "Draft"}
                    icon={<Megaphone size={20} />}
                    size="xl"
                >
                    <div className="flex flex-col gap-4">
                        {(preview.location || preview.isRemote || preview.employmentType) && (
                            <div className="flex flex-wrap gap-1.5">
                                {preview.location && <Badge variant="outline">{preview.location}</Badge>}
                                {preview.isRemote && <Badge variant="outline">Remote</Badge>}
                                {preview.employmentType && <Badge variant="outline">{preview.employmentType}</Badge>}
                            </div>
                        )}
                        {/* descriptionHtml is sanitized server-side on save; DOMPurify is a second pass */}
                        {preview.descriptionHtml ? (
                            <div
                                className="text-sm leading-[1.65] [&_h1,&_h2,&_h3,&_h4]:font-bold [&_h1,&_h2,&_h3,&_h4]:mt-3 [&_h1,&_h2,&_h3,&_h4]:mb-1 [&_ul,&_ol]:pl-5 [&_p]:mb-2 [&_a]:text-primary"
                                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(preview.descriptionHtml) }}
                            />
                        ) : (
                            <p className="text-[13px] text-muted-foreground">No description added yet.</p>
                        )}
                    </div>
                </FormDialog>
            )}
            {shareDialog}
        </div>
    );
};

export default PostingsView;
