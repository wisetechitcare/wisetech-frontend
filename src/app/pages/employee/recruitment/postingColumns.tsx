import type { ReactNode } from "react";
import type { ColumnDef } from '@/ds/patterns/data-table';

import { Badge } from '@/ds/ui/badge';

import { PersonCell } from "@/ds/patterns/person";
import { emptyCell } from "./applicationColumns";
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
      cell: ({ row }) => <PersonCell showAvatar={false} name={row.original.title} code={row.original.requisition?.prefix} />,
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
      meta: { label: "Status", facet: { chips: false } },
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
          return emptyCell;
        }
        return (
          <div className="flex flex-wrap gap-1">
            {p.location ? <Badge variant='neutral'>{p.location}</Badge> : null}
            {p.isRemote ? <Badge variant='cyan'>Remote</Badge> : null}
          </div>
        );
      },
    },
    {
      accessorFn: (p) => p.employmentType ?? "—",
      id: "type",
      meta: { label: "Type", facet: { chips: false } },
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
          emptyCell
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
