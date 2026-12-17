import type { ReactNode } from "react";
import { Box, Typography } from "@mui/material";
import type { ColumnDef } from '@/ds/patterns/data-table';

import { Badge } from '@/ds/ui/badge';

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

export const fullName = (a: Applicant) =>
  [a.firstName, a.lastName].filter(Boolean).join(" ").trim() || a.email || a.phone || "Candidate";

export interface CandidateColumnOptions {
  actions?: (a: Applicant) => ReactNode;
  /** Org label when viewing All organizations. */
  orgName?: (companyId?: string | null) => string | null;
  sourceName?: (sourceId?: string | null) => string | null;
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
          <Box>
            <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>{fullName(a)}</Typography>
            {a.isBlacklisted ? (
              <Badge variant='danger'>Blacklisted</Badge>
            ) : null}
          </Box>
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
      size: 130,
      cell: ({ row }) => {
        const label = experienceLabel(row.original.totalExperienceMonths);
        return label ? (
          <Badge variant='neutral'>{label}</Badge>
        ) : (
          <Typography sx={{ fontSize: 12.5, color: "text.disabled" }}>—</Typography>
        );
      },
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
          <Typography sx={{ fontSize: 12.5, color: "text.disabled" }}>—</Typography>
        ),
    },
    {
      accessorFn: (a) => a.noticePeriodDays ?? -1,
      id: "notice",
      header: "Notice",
      size: 130,
      cell: ({ row }) => {
        const d = row.original.noticePeriodDays;
        if (d == null) return <Typography sx={{ fontSize: 12.5, color: "text.disabled" }}>—</Typography>;
        return <Badge variant={d === 0 ? "success" : "neutral"}>{d === 0 ? "Immediate joiner" : `${d} days notice`}</Badge>;
      },
    },
    {
      accessorFn: (a) => opts.sourceName?.(a.sourceId) ?? "—",
      id: "source",
      header: "Source",
      meta: { label: "Source", facet: true },
      size: 130,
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
      size: 168,
      minSize: 168,
      maxSize: 200,
      enableColumnFilter: false,
      enableGlobalFilter: false,
      cell: ({ row }) => opts.actions!(row.original),
    }) as ColumnDef<Applicant>);
  }

  return kept;
}
