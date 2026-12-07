/**
 * Shared column factories for kit `DataTable` — the only table in the app.
 *
 * Without these, pages reintroduce the same defects:
 *   1. Dates pre-formatted into the row sorted alphanumerically.
 *   2. Action columns exposing sort over a non-field id.
 *   3. Rival employee-identity cells.
 *
 * Build columns from these factories instead of by hand. Each takes the raw row
 * value — never pre-format a date into the row data.
 */

import { Link } from "react-router-dom";
import type {
  ColumnDef,
  DataTableColumnMeta,
  RowData,
} from "@/ds/patterns/data-table";
import { formatDate, formatDateTime } from "@utils/dateFormats";
import EmployeeIdentityCell from "@app/modules/common/components/EmployeeIdentityCell";
import { dateSortingFn, toSortableTime } from "./dateSort";

export { dateSortingFn, toSortableTime } from "./dateSort";

/** What a table cell shows when the row has no value. One word, every table. */
export const NOT_AVAILABLE = "N/A";

const mergeMeta = (
  base: DataTableColumnMeta,
  extra: unknown,
): DataTableColumnMeta => ({
  ...base,
  ...(typeof extra === "object" && extra ? extra : {}),
});

interface DateColumnOptions {
  accessorKey: string;
  header: string;
  /** Render time alongside the date. */
  withTime?: boolean;
  /** Shown when the value is missing or unparseable. */
  fallback?: string;
  [key: string]: unknown;
}

/**
 * A date column that sorts chronologically and renders through the company date
 * SSOT (`formatDate` → `YYYY.MM.DD`). The formatted text is also what the column
 * filter, search and export read, so typing what you see finds the row.
 */
export const dateColumn = ({
  accessorKey,
  header,
  withTime = false,
  fallback = NOT_AVAILABLE,
  ...rest
}: DateColumnOptions) => {
  const shown = (value: unknown) => {
    const time = toSortableTime(value);
    if (!time) return fallback;
    return withTime ? formatDateTime(time) : formatDate(time);
  };
  return {
    accessorKey,
    header,
    sortFn: dateSortingFn,
    cell: ({ cell }: { cell: { getValue: () => unknown } }) =>
      shown(cell.getValue()),
    ...rest,
    meta: mergeMeta(
      {
        exportValue: (row: Record<string, unknown>) => shown(row[accessorKey]),
      },
      rest.meta,
    ),
  };
};

type TextColumnOptions<T extends RowData> = Omit<
  ColumnDef<T>,
  "id" | "header" | "accessorKey" | "accessorFn"
> & {
  /** Column id: the saved-preference key, and the server's sort/filter key on server-paged tables. */
  id: string;
  header: string;
  /**
   * The text the cell shows for a row (a name from a lookup, a status label, a joined path …). Return a
   * list when the row holds several (categories, managers): the cell joins them, and the dropdown filter
   * offers and matches each one.
   */
  text: (row: T) => string | readonly (string | null | undefined)[] | null | undefined;
  /**
   * Turns on the dropdown filter (type-to-search):
   * - an iterable — the FULL list the column can show (every status, every employee). Required on
   *   server-paged tables, where the loaded rows are one page.
   * - `"rows"` — the values in the loaded rows. Right for client tables, which hold every row.
   * Omit for free text (a text filter).
   */
  options?: Iterable<string | null | undefined> | "rows";
  /** Shown, filtered and exported when `text` is blank. */
  fallback?: string;
};

const sortedUnique = (values: Iterable<string | null | undefined>) =>
  [...new Set([...values].filter((v): v is string => !!v))]
    .sort((a, b) => a.localeCompare(b))
    .map((value) => ({ value, label: value }));

/**
 * A column whose cell is text. One `text(row)` drives the cell, sorting, the column filter, search,
 * export and the dropdown options, so they always agree with what the person sees. Pass `cell` to
 * decorate it (a status pill) — filtering and sorting still use `text`.
 */
export function textColumn<T extends RowData>({
  id,
  header,
  text,
  options,
  fallback = NOT_AVAILABLE,
  meta,
  ...rest
}: TextColumnOptions<T>): ColumnDef<T> {
  const values = (row: T): string[] => {
    const t = text(row);
    const list = (Array.isArray(t) ? t : [t]).filter((v): v is string => !!v);
    return list.length ? list : [fallback];
  };
  const shown = (row: T) => values(row).join(", ");
  return {
    id,
    header,
    accessorFn: shown,
    ...rest,
    meta: mergeMeta(
      {
        label: header,
        exportValue: shown,
        facetValues: values,
        ...(options === "rows"
          ? { facet: { chips: false } }
          : options
            ? { facet: { options: sortedUnique(options) } }
            : {}),
      },
      meta,
    ),
  };
}

interface ActionsColumnOptions {
  /** Row action buttons (`cell` for kit DataTable). */
  cell?: (props: any) => React.ReactNode;
  header?: string;
  size?: number;
  [key: string]: unknown;
}

/**
 * A row-actions column. Sorting and hiding are off — there is no row field behind it.
 * Id stays `"actions"` so export/search skip it and preference keys stay stable.
 */
export const actionsColumn = ({
  cell,
  header = "Actions",
  size = 120,
  ...rest
}: ActionsColumnOptions) => {
  return {
    id: "actions",
    header,
    size,
    enableSorting: false,
    enableHiding: false,
    ...rest,
    meta: {
      label: header,
      pin: "end" as const,
      ...(typeof rest.meta === "object" && rest.meta ? rest.meta : {}),
    },
    ...(cell ? { cell } : {}),
  };
};

interface EmployeeColumnOptions<T = any> {
  /** Display name. Required — everything else is optional. */
  name: (row: T) => string;
  code?: (row: T) => string | null | undefined;
  avatarUrl?: (row: T) => string | null | undefined;
  /** Second line, e.g. designation · department. */
  subtitle?: (row: T) => string | null | undefined;
  status?: (row: T) => "active" | "inactive" | null | undefined;
  /** Makes the cell a real link (keyboard-focusable, middle-clickable). */
  href?: (row: T) => string;
  id?: string;
  header?: string;
  size?: number;
  dense?: boolean;
  [key: string]: unknown;
}

/**
 * The employee identity column — one presentation of "who this row is".
 * Uses `id` + `accessorFn` so search, sort and export see the composed text.
 */
export const employeeColumn = <T,>({
  name,
  code,
  avatarUrl,
  subtitle,
  status,
  href,
  id = "employee",
  header = "Employee",
  size = 240,
  dense = false,
  ...rest
}: EmployeeColumnOptions<T>) => {
  const render = ({ row }: any) => {
    const data = row.original as T;
    const identity = (
      <EmployeeIdentityCell
        name={name(data)}
        code={code?.(data)}
        avatarUrl={avatarUrl?.(data)}
        subtitle={subtitle?.(data)}
        status={status?.(data)}
        dense={dense}
      />
    );
    return href ? (
      <Link to={href(data)} className="text-inherit no-underline">
        {identity}
      </Link>
    ) : (
      identity
    );
  };
  return {
    id,
    header,
    size,
    accessorFn: (row: T) =>
      [name(row), code?.(row), subtitle?.(row)].filter(Boolean).join(" "),
    cell: render,
    ...rest,
    meta: {
      label: typeof header === "string" ? header : "Employee",
      pin: "start" as const,
      ...(typeof rest.meta === "object" && rest.meta ? rest.meta : {}),
    },
  };
};
