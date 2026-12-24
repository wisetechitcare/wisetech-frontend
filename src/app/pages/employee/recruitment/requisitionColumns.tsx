import type { ReactNode } from "react";
import type { ColumnDef } from '@/ds/patterns/data-table';

import { Badge } from '@/ds/ui/badge';

import type { SemanticTone } from "@app/theme/tokens";
import { PersonCell } from "@/ds/patterns/person";
import { emptyCell } from "./applicationColumns";
import { actionsColumn } from "@app/modules/common/components/table/columns";
import type { JobRequisition } from "@services/recruitment";
import { formatCurrencyCompact } from "@utils/currency";
import { formatDate } from "@utils/dateFormats";

/**
 * How a role (requisition) is shown in a table — defined once for Cards/List parity.
 * Same kit DataTable columns as Pipeline list and overview drill-downs.
 */

export const stageOf = (r: JobRequisition): { label: string; tone: SemanticTone } =>
  r.approvalPending
    ? { label: "Awaiting approval", tone: "warning" }
    : r.status === 1
      ? { label: "Open", tone: "success" }
      : r.status === 2
        ? { label: "Closed", tone: "danger" }
        : { label: "Draft", tone: "neutral" };

/** Editable unless a legacy approval card is still in flight. */
export const isEditable = (r: JobRequisition) => !r.approvalPending;

/** Empty never-opened draft — FE heuristic; server re-checks apps/postings/pending. */
export const canPermanentDelete = (r: JobRequisition) => r.status === 0 && !r.approvalPending;

export const ctcLabel = (
  min?: number | string | null,
  max?: number | string | null,
  currency?: string,
) => {
  const lo = min == null || min === "" ? null : Number(min);
  const hi = max == null || max === "" ? null : Number(max);
  const money = (n: number) => formatCurrencyCompact(n, currency);
  if (lo != null && hi != null) return `${money(lo)} – ${money(hi)}`;
  if (lo != null) return `From ${money(lo)}`;
  if (hi != null) return `Up to ${money(hi)}`;
  return null;
};

export interface RequisitionColumnOptions {
  actions?: (r: JobRequisition) => ReactNode;
  /** Resolve branch id → display name for the Branch column. */
  branchName?: (branchId: string) => string | undefined;
  /** Resolve employeeLevelId → display name for the Level column. */
  levelName?: (levelId: string) => string | undefined;
  omit?: ("ref" | "status" | "filled" | "branch" | "lifecycle" | "level" | "ctc" | "starts")[];
}

export function requisitionColumns(
  opts: RequisitionColumnOptions = {},
): ColumnDef<JobRequisition>[] {
  const omit = new Set(opts.omit ?? []);

  const columns: ColumnDef<JobRequisition>[] = [
    {
      accessorFn: (r) => r.title,
      id: "title",
      header: "Role",
      size: 220,
      cell: ({ row }) => <PersonCell showAvatar={false} name={row.original.title} code={row.original.prefix} />,
    },
    {
      accessorFn: (r) => r.prefix ?? "—",
      id: "ref",
      header: "Ref",
      size: 120,
    },
    {
      accessorFn: (r) => stageOf(r).label,
      id: "status",
      header: "Status",
      meta: { label: "Status", facet: { chips: false } },
      size: 150,
      cell: ({ row }) => {
        const r = row.original;
        const meta = stageOf(r);
        return (
          <div className="flex flex-wrap gap-1">
            {r.isActive === false ? <Badge variant='neutral'>Archived</Badge> : null}
            <Badge variant={meta.tone}>{meta.label}</Badge>
          </div>
        );
      },
    },
    {
      accessorFn: (r) => r.filledCount / Math.max(r.headcount, 1),
      id: "filled",
      header: "Filled",
      size: 110,
      cell: ({ row }) => (
        <Badge variant='brand'>{`${row.original.filledCount}/${row.original.headcount} filled`}</Badge>
      ),
    },
    {
      accessorFn: (r) =>
        (r.branchId && opts.branchName?.(r.branchId)) || "—",
      id: "branch",
      header: "Branch",
      meta: { label: "Branch", facet: { chips: false } },
      size: 140,
    },
    {
      accessorFn: (r) =>
        (r.employeeLevelId && opts.levelName?.(r.employeeLevelId)) || "—",
      id: "level",
      header: "Level",
      meta: { label: "Level", facet: { chips: false } },
      size: 130,
    },
    {
      accessorFn: (r) => r.requisitionStage?.name ?? "—",
      id: "lifecycle",
      header: "Lifecycle",
      meta: { label: "Lifecycle", facet: { chips: false } },
      size: 140,
      cell: ({ row }) =>
        row.original.requisitionStage?.name ? (
          <Badge variant='indigo'>{row.original.requisitionStage.name}</Badge>
        ) : (
          emptyCell
        ),
    },
    {
      accessorFn: (r) => ctcLabel(r.minCtc, r.maxCtc, r.currency) ?? "",
      id: "ctc",
      header: "CTC",
      size: 160,
      cell: ({ row }) => {
        const label = ctcLabel(row.original.minCtc, row.original.maxCtc, row.original.currency);
        return label ? (
          <span>{label}</span>
        ) : (
          emptyCell
        );
      },
    },
    {
      accessorFn: (r) => (r.targetStartDate ? formatDate(r.targetStartDate) : "—"),
      id: "starts",
      header: "Starts",
      size: 120,
    },
  ];

  const kept = columns.filter((c) => !omit.has(c.id as never));

  if (opts.actions) {
    kept.push(actionsColumn({
      // Compact icon row — never wrap (wrapping doubles list row height).
      size: 148,
      minSize: 148,
      maxSize: 180,
      enableColumnFilter: false,
      enableGlobalFilter: false,
      cell: ({ row }) => opts.actions!(row.original),
    }) as ColumnDef<JobRequisition>);
  }

  return kept;
}
