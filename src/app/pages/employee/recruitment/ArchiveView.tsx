import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Undo2, Trash2 } from "lucide-react";
import {
  confirmDialog, toast,
} from "@app/modules/common/components/ui";
import Button from "@/components/common/button/Button";
import IconButton from "@/components/common/button/IconButton";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { DataTable } from '@/ds/patterns/data-table';
import { PageHeader } from "@/ds/patterns/page-header";
import { EmptyState } from "@/ds/patterns/empty-state";

import { actionsColumn, dateColumn } from "@app/modules/common/components/table/columns";
import { queryKeys } from "@/lib/queryKeys";
import { apiErrorMessage } from "@utils/apiError";
import { canDelete, canSection } from "@utils/can";
import {
  getRequisitions, restoreRequisition, permanentlyDeleteRequisition,
  getPostings, restorePosting, permanentlyDeletePosting,
  getApplications, restoreApplication, permanentlyDeleteApplication,
  getApplicants, restoreApplicant, permanentlyDeleteApplicant,
  type JobRequisition, type JobPosting, type Application, type Applicant, type OrgScoped,
} from "@services/recruitment";
import { TERMS } from "./terms";

type ArchiveKind = "all" | "roles" | "adverts" | "applications" | "candidates";
type ArchiveEntityKind = Exclude<ArchiveKind, "all">;

const KIND_OPTIONS: ReadonlyArray<{ value: ArchiveKind; label: string }> = [
  { value: "all", label: "All" },
  { value: "roles", label: TERMS.Requisitions },
  { value: "adverts", label: TERMS.Postings },
  { value: "applications", label: "Applications" },
  { value: "candidates", label: TERMS.Candidates },
];

const KIND_LABEL: Record<ArchiveEntityKind, string> = {
  roles: TERMS.Requisition,
  adverts: TERMS.Posting,
  applications: "Application",
  candidates: TERMS.Candidate,
};

/** One archive row — composite `id` so All-tab selection never collides across entity types. */
type ArchiveRow = {
  id: string;
  entityId: string;
  kind: ArchiveEntityKind;
  title: string;
  detail: string;
  updatedAt?: string | null;
  cascadeText: string;
};

function candidateName(a: Applicant) {
  return [a.firstName, a.lastName].filter(Boolean).join(" ") || a.email || a.phone || "Candidate";
}

function applicationLabel(a: Application) {
  const p = a.applicant;
  return p ? [p.firstName, p.lastName].filter(Boolean).join(" ") || p.email || "Application" : "Application";
}

const cascadeFor = (kind: ArchiveEntityKind): string => {
  switch (kind) {
    case "roles":
      return "All applications, interviews, offers, and job adverts on this role will be deleted too.";
    case "adverts":
      return "Applications keep their candidate; only this advert is removed.";
    case "applications":
      return "Interviews, offers, notes, and stage history for this application will be deleted. The candidate record stays.";
    case "candidates":
      return "All of their applications, interviews, and offers will be deleted too.";
    default: {
      const _exhaustive: never = kind;
      return _exhaustive;
    }
  }
};

/** Prefer updatedAt when the API sends it; fall back to createdAt. */
const archivedAt = (r: { updatedAt?: string; createdAt?: string }) =>
  r.updatedAt ?? r.createdAt ?? null;

const toRoleRows = (rows: JobRequisition[]): ArchiveRow[] =>
  rows.map((r) => ({
    id: `roles:${r.id}`,
    entityId: r.id,
    kind: "roles",
    title: r.title,
    detail: r.prefix ?? "—",
    updatedAt: archivedAt(r),
    cascadeText: cascadeFor("roles"),
  }));

const toAdvertRows = (rows: JobPosting[]): ArchiveRow[] =>
  rows.map((p) => ({
    id: `adverts:${p.id}`,
    entityId: p.id,
    kind: "adverts",
    title: p.title,
    detail: p.requisition?.title ?? "—",
    updatedAt: archivedAt(p as { updatedAt?: string; createdAt?: string }),
    cascadeText: cascadeFor("adverts"),
  }));

const toAppRows = (rows: Application[]): ArchiveRow[] =>
  rows.map((a) => ({
    id: `applications:${a.id}`,
    entityId: a.id,
    kind: "applications",
    title: applicationLabel(a),
    detail: a.requisition?.title ?? "—",
    updatedAt: archivedAt(a as { updatedAt?: string; createdAt?: string }),
    cascadeText: cascadeFor("applications"),
  }));

const toCandidateRows = (rows: Applicant[]): ArchiveRow[] =>
  rows.map((a) => ({
    id: `candidates:${a.id}`,
    entityId: a.id,
    kind: "candidates",
    title: candidateName(a),
    detail: a.email || a.phone || "—",
    updatedAt: archivedAt(a as { updatedAt?: string; createdAt?: string }),
    cascadeText: cascadeFor("candidates"),
  }));

/**
 * Soft-deleted Roles / Adverts / Applications / Candidates.
 * Restore brings them back; Delete permanently cascades children (confirm always).
 * Uses kit SegmentedControl + DataTable selection + shared actionsColumn / dateColumn.
 */
const ArchiveView = ({ companyId }: OrgScoped) => {
  const canWrite = canSection("recruitment", "write");
  const canRemove = canDelete("recruitment");
  const qc = useQueryClient();
  const [kind, setKind] = useState<ArchiveKind>("all");
  const scope = companyId ?? "";
  const showAll = kind === "all";

  // KIND_OPTIONS and setKind are wired; a segmented filter control is planned for a future wave.
  void KIND_OPTIONS;
  void setKind;

  const invalidate = () => qc.invalidateQueries({ queryKey: queryKeys.recruitment.all });

  const rolesQ = useQuery({
    queryKey: queryKeys.recruitment.archive("roles", scope),
    queryFn: () => getRequisitions(companyId, { archivedOnly: true }),
    enabled: showAll || kind === "roles",
  });
  const advertsQ = useQuery({
    queryKey: queryKeys.recruitment.archive("adverts", scope),
    queryFn: () => getPostings(companyId, { archivedOnly: true }),
    enabled: showAll || kind === "adverts",
  });
  const appsQ = useQuery({
    queryKey: queryKeys.recruitment.archive("applications", scope),
    queryFn: () => getApplications({ archivedOnly: true }, companyId),
    enabled: showAll || kind === "applications",
  });
  const candidatesQ = useQuery({
    queryKey: queryKeys.recruitment.archive("candidates", scope),
    queryFn: () => getApplicants(undefined, companyId, undefined, { archivedOnly: true }),
    enabled: showAll || kind === "candidates",
  });

  const restoreOne = async (row: Pick<ArchiveRow, "kind" | "entityId">) => {
    if (row.kind === "roles") return restoreRequisition(row.entityId);
    if (row.kind === "adverts") return restorePosting(row.entityId);
    if (row.kind === "applications") return restoreApplication(row.entityId);
    return restoreApplicant(row.entityId);
  };

  const permanentOne = async (row: Pick<ArchiveRow, "kind" | "entityId">) => {
    if (row.kind === "roles") return permanentlyDeleteRequisition(row.entityId);
    if (row.kind === "adverts") return permanentlyDeletePosting(row.entityId);
    if (row.kind === "applications") return permanentlyDeleteApplication(row.entityId);
    return permanentlyDeleteApplicant(row.entityId);
  };

  const restoreMut = useMutation({
    mutationFn: async (rows: ArchiveRow[]) => {
      const results = await Promise.allSettled(rows.map((r) => restoreOne(r)));
      const failed = results.filter((r) => r.status === "rejected").length;
      return { ok: results.length - failed, failed };
    },
    onSuccess: ({ ok, failed }) => {
      if (failed === 0) toast({ icon: "success", title: ok === 1 ? "Restored" : `${ok} restored` });
      else toast({ icon: "warning", title: `${ok} restored, ${failed} failed` });
      invalidate();
    },
    onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not restore") }),
  });

  const permanentMut = useMutation({
    mutationFn: async (rows: ArchiveRow[]) => {
      const results = await Promise.allSettled(rows.map((r) => permanentOne(r)));
      const failed = results.filter((r) => r.status === "rejected").length;
      return { ok: results.length - failed, failed };
    },
    onSuccess: ({ ok, failed }) => {
      if (failed === 0) toast({ icon: "success", title: ok === 1 ? "Permanently deleted" : `${ok} permanently deleted` });
      else toast({ icon: "warning", title: `${ok} deleted, ${failed} failed` });
      invalidate();
    },
    onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not delete") }),
  });

  const busy = restoreMut.isPending || permanentMut.isPending;

  const confirmRestore = async (rows: ArchiveRow[]) => {
    if (!rows.length) return;
    const single = rows.length === 1;
    const ok = await confirmDialog({
      icon: "question",
      title: single ? "Restore this item?" : `Restore ${rows.length} items?`,
      text: single
        ? `"${rows[0].title}" will return to the active list.`
        : "Selected items will return to their active lists.",
      confirmText: "Restore",
    });
    if (ok) restoreMut.mutate(rows);
  };

  const confirmPermanent = async (rows: ArchiveRow[]) => {
    if (!rows.length) return;
    const single = rows.length === 1;
    const cascade = single
      ? rows[0].cascadeText
      : "Child records cascade per item type. This cannot be undone.";
    const ok = await confirmDialog({
      icon: "warning",
      danger: true,
      title: single ? "Delete permanently?" : `Delete ${rows.length} items permanently?`,
      text: single
        ? `"${rows[0].title}" will be removed from the database. ${cascade}`
        : `${rows.length} archived items will be removed from the database. ${cascade}`,
      confirmText: "Delete permanently",
    });
    if (ok) permanentMut.mutate(rows);
  };

  const rowActions = (row: ArchiveRow) => {
    if (!canWrite) return null;
    return (
      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        <IconButton
          icon={<Undo2 size={16} />}
          label="Restore"
          variant={ButtonVariant.TINTED} size={ButtonSize.SM}
          tooltip
          disabled={busy}
          onClick={() => void confirmRestore([row])}
        />
        {canRemove && (
          <IconButton
            icon={<Trash2 size={16} />}
            label="Delete permanently"
            variant={ButtonVariant.TINTED} size={ButtonSize.SM} className="[--tint:var(--cta-danger)]"
            tooltip
            disabled={busy}
            onClick={() => void confirmPermanent([row])}
          />
        )}
      </div>
    );
  };

  const columns = useMemo(() => {
    const cols = [
      ...(kind === "all"
        ? [{
            id: "type",
            header: "Type",
            size: 120,
            accessorFn: (r: ArchiveRow) => KIND_LABEL[r.kind],
            cell: ({ row }: { row: { original: ArchiveRow } }) => KIND_LABEL[row.original.kind],
          }]
        : []),
      {
        id: "title",
        header: "Title",
        accessorFn: (r: ArchiveRow) => r.title,
        cell: ({ row }: { row: { original: ArchiveRow } }) => row.original.title,
      },
      {
        id: "detail",
        header: kind === "candidates" ? "Contact" : kind === "roles" ? "Ref" : "Detail",
        accessorFn: (r: ArchiveRow) => r.detail,
        cell: ({ row }: { row: { original: ArchiveRow } }) => row.original.detail,
      },
      dateColumn({ header: "Archived", accessorKey: "updatedAt", fallback: "—" }),
      ...(canWrite
        ? [actionsColumn({ size: 100, cell: ({ row }: { row: { original: ArchiveRow } }) => rowActions(row.original) })]
        : []),
    ];
    return cols;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rowActions closes over live mutators
  }, [kind, canWrite, canRemove, busy]);

  const rows = useMemo((): ArchiveRow[] => {
    if (kind === "all") {
      return [
        ...toRoleRows(rolesQ.data ?? []),
        ...toAdvertRows(advertsQ.data ?? []),
        ...toAppRows(appsQ.data?.items ?? []),
        ...toCandidateRows(candidatesQ.data?.items ?? []),
      ];
    }
    if (kind === "roles") return toRoleRows(rolesQ.data ?? []);
    if (kind === "adverts") return toAdvertRows(advertsQ.data ?? []);
    if (kind === "applications") return toAppRows(appsQ.data?.items ?? []);
    return toCandidateRows(candidatesQ.data?.items ?? []);
  }, [kind, rolesQ.data, advertsQ.data, appsQ.data, candidatesQ.data]);

  const activeQueries = kind === "all"
    ? [rolesQ, advertsQ, appsQ, candidatesQ]
    : kind === "roles" ? [rolesQ]
      : kind === "adverts" ? [advertsQ]
        : kind === "applications" ? [appsQ]
          : [candidatesQ];

  const isLoading = activeQueries.some((q) => q.isLoading);
  const isError = activeQueries.some((q) => q.isError);
  const firstError = activeQueries.find((q) => q.isError)?.error;
  const refetchAll = () => { for (const q of activeQueries) void q.refetch(); };

  return (
    <div className="mx-auto max-w-[1600px] p-3 sm:p-4">
      <PageHeader
        title="Archive"
        description="Soft-deleted items. Restore them, or delete permanently (cannot be undone)."
      />

      <div className="mt-4 flex flex-col gap-4">
        {isError && !isLoading ? (
          <EmptyState
            variant="error"
            title="Could not load archive"
            description={apiErrorMessage(firstError, "Try again")}
            action={<Button size={ButtonSize.SM} onClick={refetchAll}>Retry</Button>}
          />
        ) : (
          <DataTable
            key={`RecruitmentArchive-${kind}`}
            caption={`Recruitment Archive ${kind}`}
            columns={columns as any}
            data={rows as any[]}
            getRowId={(r: any) => String(r.id)}
            loading={isLoading}
            stateKey={`recruitment.archive.${kind}`}
            groupableColumns={false}
            selectable={canWrite}
            selectionActions={(selRows) => {
              const selected = selRows.map((r) => r.original as ArchiveRow);
              return (
                <>
                  <Button
                    size={ButtonSize.SM}
                    variant={ButtonVariant.GHOST}
                    disabled={busy}
                    onClick={() => void confirmRestore(selected)}
                  >
                    Restore selected
                  </Button>
                  {canRemove && (
                    <Button
                      size={ButtonSize.SM}
                      variant={ButtonVariant.DESTRUCTIVE}
                      disabled={busy}
                      onClick={() => void confirmPermanent(selected)}
                    >
                      Delete permanently
                    </Button>
                  )}
                </>
              );
            }}
            searchPlaceholder="Search archive…"
          />
        )}

        {!canWrite && (
          <p className="text-[12.5px] text-muted-foreground">
            You need write access to restore or permanently delete archived items.
          </p>
        )}
      </div>
    </div>
  );
};

export default ArchiveView;
