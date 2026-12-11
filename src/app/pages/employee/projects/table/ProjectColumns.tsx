import type { CSSProperties } from "react";
import {
  colDefId,
  type ColumnDef,
  type DataTableColumnMeta,
  type RowData,
} from "@/ds/patterns/data-table";
import { Badge } from "@/ds/ui/badge";
import { ProjectAvatar } from "@app/modules/project-gallery/ProjectAvatar";
import { dateColumn, NOT_AVAILABLE, textColumn } from "@app/modules/common/components/table/columns";
import { initialsOf } from "@app/modules/project-gallery/media";
import { canViewCommercial } from "@utils/can";
import { currencyPrefix } from "@utils/currency";
import type { PoStatusOption } from "@hooks/usePoStatusOptions";

/**
 * Project columns, shared by every table that lists projects: the Projects page, the Company / Contact →
 * Projects tabs (`buildProjectColumns`) and the Entity table (the factories below).
 */

export type Named = { id: string; name: string };

export type ProjectStatus = { name?: string; color?: string } | null;

/** The Projects-page row fields the shared columns read. */
export type ProjectRow = {
  id: string;
  projectName: string;
  projectPrefix: string;
  coverImageUrl: string | null;
  client: string | string[];
  contact: string | string[];
  category: string;
  categoryIds?: string[];
  subCategory: string;
  subCategoryIds?: string[];
  service: string;
  serviceIds?: string[];
  projectStatus: ProjectStatus;
  poStatus: string | null;
  projectTeamName: string;
  projectIsLive: boolean;
  isDelayed?: boolean;
  duration: string;
  projectManagerId?: string;
  projectManagerIds?: string[];
};

export type ProjectColumnLookups = {
  categories: Named[];
  subcategories: Named[];
  services: Named[];
  /** The configured PO statuses (`usePoStatusOptions`) — names and colours. */
  poStatuses: readonly PoStatusOption[];
  /** Every manager's name on a row, primary first. */
  pmNames: (row: ProjectRow) => string[];
};

/** Resolve an id list to names (the legacy scalar id stands in when the list is empty). */
const namesOf = (ids: string[] | undefined, byId: Map<string, string>, fallbackId?: string): string[] => {
  const resolved = ids?.length ? ids : fallbackId && fallbackId !== NOT_AVAILABLE ? [fallbackId] : [];
  return resolved.map((id) => byId.get(id)).filter((n): n is string => Boolean(n));
};

type LookupNamesColumnOptions<T extends RowData> = {
  id: string;
  header: string;
  /** The lookup the row's ids resolve against (categories, services …). */
  list: Named[];
  /** Every id on the row. */
  ids: (row: T) => string[] | undefined;
  /** The legacy single id, used when `ids` is empty. */
  fallbackId?: (row: T) => string | undefined;
  size?: number;
  meta?: DataTableColumnMeta<T>;
};

/**
 * A column of names looked up from ids a row holds several of (categories, sub-categories, services). The
 * cell shows them joined; the dropdown offers each name and matches any row holding it. Client tables only.
 */
export function lookupNamesColumn<T extends RowData>({ list, ids, fallbackId, ...rest }: LookupNamesColumnOptions<T>) {
  const byId = new Map(list.map((x) => [x.id, x.name]));
  return textColumn<T>({ ...rest, text: (r) => namesOf(ids(r), byId, fallbackId?.(r)), options: "rows" });
}

/** A configured status (lead / project / PO) in its configured colour — the kit Badge "Custom Colour"; slate when unset. */
function ConfiguredStatus({ name, color }: { name: string; color?: string | null }) {
  return (
    <Badge variant={color ? "custom" : "slate"} dot style={color ? ({ "--tone": color } as CSSProperties) : undefined}>
      {name}
    </Badge>
  );
}

/** Project status as its admin-configured colour. Client tables only (options come from the rows). */
export function projectStatusColumn<T extends { projectStatus?: ProjectStatus }>(meta?: DataTableColumnMeta<T>) {
  return textColumn<T>({
    id: "projectStatus",
    header: "Project Status",
    size: 150,
    text: (r) => r.projectStatus?.name,
    options: "rows",
    // The row takes the status's own colour on every table listing projects.
    meta: { tone: (r) => r.projectStatus?.color, ...meta },
    cell: ({ row }) => {
      const st = row.original.projectStatus;
      return st?.name ? <ConfiguredStatus name={st.name} color={st.color} /> : NOT_AVAILABLE;
    },
  });
}

/**
 * PO Status as configured in Leads → Configure → PO Status: the badge always takes the status's configured
 * colour (slate when none is set) — never a colour chosen in code. `configured` comes from `usePoStatusOptions`,
 * which reloads when the configuration changes. `poStatus` returns null where no PO applies yet.
 */
export function poStatusColumn<T extends RowData>({
  configured,
  poStatus,
  options = "rows",
  meta,
}: {
  configured: readonly PoStatusOption[];
  poStatus: (row: T) => string | null | undefined;
  /** "rows" (client tables) or the full configured names (server-paged tables). */
  options?: Iterable<string> | "rows";
  meta?: DataTableColumnMeta<T>;
}) {
  const colorOf = new Map(configured.filter((o) => o.color).map((o) => [o.value.toLowerCase(), o.color]));
  return textColumn<T>({
    id: "poStatus",
    header: "PO Status",
    size: 130,
    text: poStatus,
    options,
    meta,
    cell: ({ row }) => {
      const name = poStatus(row.original);
      return name ? <ConfiguredStatus name={name} color={colorOf.get(name.toLowerCase())} /> : NOT_AVAILABLE;
    },
  });
}

/** The project end date, flagged in red with ⚠ when the project runs past it. */
export function projectEndDateColumn<T extends { isDelayed?: boolean }>({
  header,
  meta,
}: {
  header: string;
  meta?: DataTableColumnMeta<T>;
}): ColumnDef<T> {
  const endDate = dateColumn({ accessorKey: "projectEndDate", header, size: 150, meta: { label: header, ...meta } });
  return {
    ...endDate,
    cell: ({ row }: { row: { original: T } }) => {
      const shown = String(endDate.meta.exportValue?.(row.original as unknown as Record<string, unknown>));
      if (shown === NOT_AVAILABLE) return shown;
      return (
        <span className={row.original.isDelayed ? "font-semibold text-destructive" : undefined}>
          {shown}
          {row.original.isDelayed ? " ⚠" : ""}
        </span>
      );
    },
  } as ColumnDef<T>;
}

const COMMERCIAL_COLUMNS = ["projectCost", "totalCost", "projectRate"];

const moneyCell = ({ cell }: { cell: { getValue: () => unknown } }) =>
  `${currencyPrefix()}${Number(cell.getValue() || 0).toLocaleString()}`;

export const buildProjectColumns = ({
  categories,
  subcategories,
  services,
  poStatuses,
  pmNames,
}: ProjectColumnLookups): ColumnDef<ProjectRow>[] => {
  const columns: ColumnDef<ProjectRow>[] = [
    dateColumn({
      accessorKey: "projectStartDate",
      header: "Start Date",
      size: 140,
      // Explicit defaultVisible:true — with the Inquiry Date column removed the preference
      // reconciliation re-applies meta rules, forcing this column on even for users whose saved
      // prefs still have it hidden. "N/A" sorts as oldest; see dateSort.ts.
      meta: { label: "Start Date", defaultVisible: true },
    }),
    textColumn<ProjectRow>({
      id: "projectPrefix",
      header: "Project Number",
      size: 220,
      text: (r) => r.projectPrefix,
      cell: ({ row }) => (
        <span className="font-semibold whitespace-nowrap">{row.original.projectPrefix || NOT_AVAILABLE}</span>
      ),
    }),
    textColumn<ProjectRow>({
      id: "projectName",
      header: "Project Name",
      size: 360,
      minSize: 360,
      text: (r) => r.projectName,
      cell: ({ row }) => {
        const name = row.original.projectName || NOT_AVAILABLE;
        return (
          <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
            <ProjectAvatar src={row.original.coverImageUrl} label={initialsOf(name)} className="size-11 text-sm" />
            {name}
          </span>
        );
      },
    }),
    textColumn<ProjectRow>({
      id: "client",
      header: "Client Company",
      size: 150,
      text: (r) => r.client,
      options: "rows",
      meta: { defaultVisible: false },
    }),
    textColumn<ProjectRow>({
      id: "contact",
      header: "Contact",
      size: 150,
      text: (r) => r.contact,
      options: "rows",
      meta: { defaultVisible: false },
    }),
    lookupNamesColumn<ProjectRow>({
      id: "category",
      header: "Category",
      size: 150,
      list: categories,
      ids: (r) => r.categoryIds,
      fallbackId: (r) => r.category,
      meta: { defaultVisible: false },
    }),
    lookupNamesColumn<ProjectRow>({
      id: "subCategory",
      header: "Subcategory",
      size: 150,
      list: subcategories,
      ids: (r) => r.subCategoryIds,
      fallbackId: (r) => r.subCategory,
      meta: { defaultVisible: false },
    }),
    projectStatusColumn<ProjectRow>(),
    poStatusColumn<ProjectRow>({
      configured: poStatuses,
      poStatus: (r) => r.poStatus,
      meta: { defaultVisible: false },
    }),
    projectEndDateColumn<ProjectRow>({ header: "End Date", meta: { defaultVisible: false } }),
    textColumn<ProjectRow>({
      id: "duration",
      header: "Timeline",
      size: 120,
      text: (r) => (r.duration === NOT_AVAILABLE ? null : r.duration),
      meta: { defaultVisible: false },
    }),
    {
      accessorKey: "projectCost",
      header: "Budget",
      meta: { label: "Budget", defaultVisible: false, exportType: "currency" as const, exportTotal: true },
      size: 130,
      cell: moneyCell,
    },
    {
      accessorKey: "totalCost",
      header: "Cost",
      meta: { label: "Cost", defaultVisible: false, exportType: "currency" as const, exportTotal: true },
      size: 130,
      cell: moneyCell,
    },
    {
      accessorKey: "projectArea",
      header: "Area",
      meta: { label: "Area (SFT)", defaultVisible: false, exportType: "number" as const, exportTotal: true },
      size: 120,
      cell: ({ cell }: { cell: { getValue: () => unknown } }) =>
        cell.getValue() ? `${Number(cell.getValue()).toLocaleString()} SFT` : NOT_AVAILABLE,
    },
    {
      accessorKey: "projectRate",
      header: "Rate",
      meta: { label: "Rate", defaultVisible: false, exportType: "currency" as const },
      size: 110,
      cell: ({ cell }: { cell: { getValue: () => unknown } }) => {
        const v = Number(cell.getValue());
        return v ? `${currencyPrefix()}${v.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : NOT_AVAILABLE;
      },
    },
    textColumn<ProjectRow>({
      id: "projectManagerId",
      header: "Project Manager",
      size: 160,
      text: pmNames,
      options: "rows",
      meta: { defaultVisible: true },
    }),
    textColumn<ProjectRow>({
      id: "projectTeamName",
      header: "Team",
      size: 140,
      text: (r) => r.projectTeamName,
      options: "rows",
      meta: { defaultVisible: false },
    }),
    lookupNamesColumn<ProjectRow>({
      id: "service",
      header: "Service",
      size: 150,
      list: services,
      ids: (r) => r.serviceIds,
      fallbackId: (r) => r.service,
      meta: { defaultVisible: false },
    }),
    dateColumn({
      accessorKey: "createdAt",
      header: "Created Date",
      size: 150,
      meta: { label: "Created Date", defaultVisible: false },
    }),
    dateColumn({
      accessorKey: "updatedAt",
      header: "Updated Date",
      size: 150,
      meta: { label: "Updated Date", defaultVisible: false },
    }),
    textColumn<ProjectRow>({
      id: "projectIsLive",
      header: "Live",
      size: 80,
      text: (r) => (r.projectIsLive ? "Live" : "On Hold"),
      options: "rows",
      meta: { defaultVisible: false },
      cell: ({ row }) =>
        row.original.projectIsLive ? (
          <span className="font-semibold text-success-foreground">Live</span>
        ) : (
          <span className="text-muted-foreground">On Hold</span>
        ),
    }),
  ];
  return canViewCommercial("projects")
    ? columns
    : columns.filter((col) => !COMMERCIAL_COLUMNS.includes(colDefId(col)));
};

type EmployeeName = { employeeId: string; employeeName?: string };

/**
 * Builds the row → manager names lookup (primary first) once per employee list, so each row resolves its
 * managers from a Map instead of scanning every employee. "N/A" is the row builder's empty placeholder.
 */
export const managerNamesLookup = (employees: readonly EmployeeName[] | undefined) => {
  const nameById = new Map((employees ?? []).map((e) => [e.employeeId, e.employeeName]));
  return (row: Pick<ProjectRow, "projectManagerId" | "projectManagerIds">): string[] =>
    (row.projectManagerIds?.length ? row.projectManagerIds : [row.projectManagerId])
      .filter((id): id is string => !!id && id !== NOT_AVAILABLE)
      .map((id) => nameById.get(id))
      .filter((name): name is string => !!name);
};
