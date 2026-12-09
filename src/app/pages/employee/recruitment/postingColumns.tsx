import type { ReactNode } from "react";
import { Box, Typography } from "@mui/material";
import type { ColumnDef } from '@/ds/patterns/data-table';

import { Badge } from '@/ds/ui/badge';

import { actionsColumn } from "@app/modules/common/components/table/columns";
import type { JobPosting } from "@services/recruitment";

/**
 * How a job advert is shown in a table — defined once for Cards/List parity.
 */

export interface PostingColumnOptions {
  actions?: (p: JobPosting) => ReactNode;
  omit?: ("ref" | "status" | "location" | "type" | "salary")[];
}

export function postingColumns(
  opts: PostingColumnOptions = {},
): ColumnDef<JobPosting>[] {
  const omit = new Set(opts.omit ?? []);

  const columns: ColumnDef<JobPosting>[] = [
    {
      accessorFn: (p) => p.title,
      id: "title",
      header: "Advert",
      size: 220,
      cell: ({ row }) => (
        <Box>
          <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>{row.original.title}</Typography>
          {row.original.requisition?.prefix ? (
            <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>
              {row.original.requisition.prefix}
            </Typography>
          ) : null}
        </Box>
      ),
    },
    {
      accessorFn: (p) => p.requisition?.prefix ?? "—",
      id: "ref",
      header: "Ref",
      size: 120,
    },
    {
      accessorFn: (p) => (p.isPublished ? "Published" : "Draft"),
      id: "status",
      header: "Status",
      meta: { label: "Status", facet: true },
      size: 120,
      cell: ({ row }) => (
        <Badge variant={row.original.isPublished ? "success" : "warning"}>{row.original.isPublished ? "Published" : "Draft"}</Badge>
      ),
    },
    {
      accessorFn: (p) => p.location ?? (p.isRemote ? "Remote" : "—"),
      id: "location",
      header: "Location",
      size: 140,
      cell: ({ row }) => {
        const p = row.original;
        if (!p.location && !p.isRemote) {
          return <Typography sx={{ fontSize: 12.5, color: "text.disabled" }}>—</Typography>;
        }
        return (
          <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
            {p.location ? <Badge variant='neutral'>{p.location}</Badge> : null}
            {p.isRemote ? <Badge variant='cyan'>Remote</Badge> : null}
          </Box>
        );
      },
    },
    {
      accessorFn: (p) => p.employmentType ?? "—",
      id: "type",
      meta: { label: "Type", facet: true },
      header: "Type",
      size: 120,
    },
    {
      accessorFn: (p) => (p.showSalary ? "Shown" : "Hidden"),
      id: "salary",
      header: "Salary",
      size: 110,
      cell: ({ row }) =>
        row.original.showSalary ? (
          <Badge variant='success'>Salary shown</Badge>
        ) : (
          <Typography sx={{ fontSize: 12.5, color: "text.disabled" }}>—</Typography>
        ),
    },
  ];

  const kept = columns.filter((c) => !omit.has(c.id as never));

  if (opts.actions) {
    kept.push(actionsColumn({
      // Publish switch + icon actions on one line.
      size: 168,
      minSize: 168,
      maxSize: 200,
      enableColumnFilter: false,
      enableGlobalFilter: false,
      cell: ({ row }) => opts.actions!(row.original),
    }) as ColumnDef<JobPosting>);
  }

  return kept;
}
