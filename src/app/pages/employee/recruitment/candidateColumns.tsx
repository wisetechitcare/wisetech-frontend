import type { ReactNode } from "react";
import type { ColumnDef } from '@/ds/patterns/data-table';

import { Badge } from '@/ds/ui/badge';

import { PersonCell } from "@/ds/patterns/person";
import { emptyCell } from "./applicationColumns";
import { actionsColumn } from "@app/modules/common/components/table/columns";
import type { Applicant } from "@services/recruitment";
import { formatCurrencyCompact } from "@utils/currency";
import { formatDate } from "@utils/dateFormats";

/** Months → "3 yr 4 mo" / "7 mo". Raw month counts are unreadable in a cell. */
export const experienceLabel = (months?: number | null): string | null => {
  if (months == null || months <= 0) return null;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y ? `${y} yr` : null, m ? `${m} mo` : null].filter(Boolean).join(" ") + " experience";
};

const EXPERIENCE_FILTERS = [1, 2, 3, 5, 7, 10].map((years) => ({
  value: String(years * 12),
  label: `${years}+ year${years > 1 ? "s" : ""}`,
}));

export const fullName = (a: Applicant) =>
  [a.firstName, a.lastName].filter(Boolean).join(" ").trim() || a.email || a.phone || "Candidate";

export interface CandidateColumnOptions {
  actions?: (a: Applicant) => ReactNode;
  /** Org label when viewing All organizations. */
  orgName?: (companyId?: string | null) => string | null;
  sourceName?: (sourceId?: string | null) => string | null;
  /** Choices for the Source filter. The server applies the pick, so it covers every candidate. */
  sources?: ReadonlyArray<{ id: string; name: string }>;
  /** Hide org column when already filtered to one company. */
  omit?: ("org" | "contact" | "role" | "experience" | "ctc" | "notice" | "source" | "location" | "added")[];
}

export function candidateColumns(
  opts: CandidateColumnOptions = {},
): ColumnDef<Applicant>[] {
  const omit = new Set(opts.omit ?? []);

  const columns: ColumnDef<Applicant>[] = [
    {
      accessorFn: fullName,
      id: "name",
      header: "Candidate",
      size: 200,
      cell: ({ row }) => {
        const a = row.original;
        return (
          <div className="flex min-w-0 flex-col items-start gap-0.5">
            <PersonCell showAvatar={false} name={fullName(a)} className="self-stretch" />
            {a.isBlacklisted ? (
              <Badge variant='danger'>Blacklisted</Badge>
            ) : null}
          </div>
        );
      },
    },
    {
      accessorFn: (a) => opts.orgName?.(a.companyId) ?? "—",
      id: "org",
      header: "Organization",
      size: 160,
    },
    {
      accessorFn: (a) => [a.email, a.phone].filter(Boolean).join(" · ") || "—",
      id: "contact",
      header: "Contact",
      size: 200,
    },
    {
      accessorFn: (a) => [a.currentTitle, a.currentEmployer].filter(Boolean).join(" · ") || "—",
      id: "role",
      header: "Current role",
      size: 180,
    },
    {
      accessorFn: (a) => a.totalExperienceMonths ?? 0,
      id: "experience",
      header: "Experience",
      size: 180,
      meta: { facet: { options: EXPERIENCE_FILTERS, chips: false } },
      filterFn: (row, _id, value: string[]) => (row.original.totalExperienceMonths ?? 0) >= Number(value[0]),
      cell: ({ row }) => {
        const label = experienceLabel(row.original.totalExperienceMonths);
        return label ? (
          <Badge variant='neutral'>{label}</Badge>
        ) : (
          emptyCell
        );
      },
    },
    {
      accessorFn: (a) => a.qualification || "—",
      id: "qualification",
      header: "Qualification",
      size: 160,
    },
    {
      accessorFn: (a) => (a.expectedCtc != null ? Number(a.expectedCtc) : -1),
      id: "ctc",
      header: "Expected CTC",
      size: 130,
      cell: ({ row }) =>
        row.original.expectedCtc != null ? (
          <Badge variant='brand'>{`${formatCurrencyCompact(Number(row.original.expectedCtc))} expected`}</Badge>
        ) : (
          emptyCell
        ),
    },
    {
      accessorFn: (a) => a.noticePeriodDays ?? -1,
      id: "notice",
      header: "Notice",
      size: 130,
      cell: ({ row }) => {
        const d = row.original.noticePeriodDays;
        if (d == null) return emptyCell;
        return <Badge variant={d === 0 ? "success" : "neutral"}>{d === 0 ? "Immediate joiner" : `${d} days notice`}</Badge>;
      },
    },
    {
      accessorFn: (a) => opts.sourceName?.(a.sourceId) ?? "—",
      id: "source",
      header: "Source",
      meta: {
        label: "Source",
        facet: { options: (opts.sources ?? []).map((s) => ({ value: s.id, label: s.name })), chips: false },
      },
      filterFn: () => true,
      size: 180,
    },
    {
      accessorFn: (a) => a.currentLocation ?? "—",
      id: "location",
      header: "Location",
      size: 140,
    },
    {
      accessorFn: (a) => (a.createdAt ? formatDate(a.createdAt) : "—"),
      id: "added",
      header: "Added",
      size: 120,
    },
  ];

  const kept = columns.filter((c) => !omit.has(c.id as never));

  if (opts.actions) {
    kept.push(actionsColumn({
      // One compact row of icon buttons — never wrap (wrapping doubles row height).
      size: 232,
      minSize: 232,
      maxSize: 248,
      enableColumnFilter: false,
      enableGlobalFilter: false,
      cell: ({ row }) => opts.actions!(row.original),
    }) as ColumnDef<Applicant>);
  }

  return kept;
}
