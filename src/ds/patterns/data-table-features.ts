import {
  columnFilteringFeature,
  columnGroupingFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createExpandedRowModel,
  createFilteredRowModel,
  createGroupedRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFns,
  globalFilteringFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  type Column as TanColumn,
  type ColumnDef as TanColumnDef,
  type Header as TanHeader,
  type Row as TanRow,
  type RowData,
} from "@tanstack/react-table"
import type { Tone } from "@/ds/lib/tone"

export type FacetOption = { value: string; label?: string }

/**
 * - `true` — derive the values from client `data`: a multi-select chip strip above the table (first `limit`)
 *   plus the filter-row dropdown.
 * - `{ options }` — the authoritative list (server-paged tables, or a full lookup), even while still loading
 *   (empty): filter-row dropdown only, never chips.
 * - `{ chips: false }` — derive from client `data` like `true`, but filter-row dropdown only, every value
 *   listed. The default for client tables with many filterable columns, where a strip per column is noise.
 * - `"auto"` — like `{ chips: false }` when the values suit a dropdown, else the text filter. Client tables apply
 *   it to category-like columns (Branch, Status, Type …) that say nothing; `false` opts a column out.
 */
export type FacetMeta = boolean | "auto" | {
  options?: FacetOption[]
  /** Chips shown before truncation when deriving from data. Default 8. */
  limit?: number
  /** `false`: no chip strip for this column — its derived values go to the filter-row dropdown only. */
  chips?: boolean
}

/**
 * What every column may carry in `meta` — read by the kit DataTable (Columns menu, pinning) and by the app's
 * DataTableExport (file column names and values). Typed through the features' `columnMeta` slot, so a typo in
 * a column's meta is a compile error, not a silently missing label.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- one meta type serves every row type's columns
export interface DataTableColumnMeta<TData = any> {
  /** The column's name in the Columns menu and in an export. */
  label?: string
  /**
   * Pinned by default (the viewer can change it in the Columns panel): `"end"` stays at the right edge while the
   * table scrolls sideways (row actions); `"start"` at the left (the record's name).
   */
  pin?: "start" | "end"
  /**
   * The text the column SHOWS for a row. The export writes it, the column filter and search match it, derived
   * facet options list it, and — when the column has no `cell` — it IS the cell. Decorated cells (a badge, a
   * chip) keep their own `cell` and still filter by this text.
   */
  exportValue?: (row: TData) => unknown
  /** `false` keeps the column out of exports (a thumbnail, a button). */
  export?: boolean
  /**
   * How an export writes the value — and how the on-screen column aligns:
   * `number` / `currency` ⇒ right-aligned header + body + tabular figures (default text stays left).
   * Dates and status stay text (left); do not mark them `number`.
   */
  exportType?: "text" | "number" | "currency"
  /** Sum this column in the export's TOTAL row (number / currency columns). */
  exportTotal?: boolean
  /**
   * Explicit horizontal align. When omitted, `exportType` `number`/`currency` ⇒ right; everything else ⇒ left.
   * Prefer `exportType` for counts/money so export and screen stay one rule.
   */
  align?: "left" | "center" | "right"
  /**
   * In the export only — never drawn in the table or offered in the Columns menu. For a value the screen already
   * shows inside another cell (an employee code under the name) that a spreadsheet still wants as its own column.
   */
  exportOnly?: boolean
  /**
   * When fixed layout is on, cells wrap by default so longer values stay visible. Set `false` for dates, IDs,
   * counts, and other tokens that must stay on one line (pair with `size` / `minSize` so the column is wide enough).
   */
  wrap?: boolean
  /**
   * When `false`, the column starts hidden (Columns menu can show it). MaterialTable used the same flag on CRM lists.
   */
  defaultVisible?: boolean
  /** Dropdown filtering for enum-like columns (status, branch, type, manager). See {@link FacetMeta}. */
  facet?: FacetMeta
  /**
   * The separate values a row holds for dropdown filtering, when its cell lists several ("MOEF, CRZ"): options
   * are derived from them and picking one matches every row that holds it. Default: the one shown text.
   */
  facetValues?: (row: TData) => string[]
  /**
   * Row tinting by this column — the status column declares it once and every table using that column
   * colours its rows; no `rowTone` prop needed (a table's own `rowTone` still wins). Either a map from raw
   * cell values to tones (status tones `success`, `warning`, `danger`, `info`, `neutral` for semantic
   * states), or a function of the row for admin-configured colours (a lead / project status's own hex).
   * The first column with `tone` drives the row.
   */
  tone?: Record<string, Tone | (string & {})> | ((row: TData) => Tone | (string & {}) | null | undefined)
}

/** Resolve horizontal align from column meta (SSOT for DataTable head / body / footer). */
export function columnHAlign(meta?: DataTableColumnMeta | null): "left" | "center" | "right" {
  if (meta?.align) return meta.align
  if (meta?.exportType === "number" || meta?.exportType === "currency") return "right"
  return "left"
}

/** Tailwind classes for head/body/footer cells from {@link columnHAlign}. */
export function columnAlignClass(meta?: DataTableColumnMeta | null): string | undefined {
  const align = columnHAlign(meta)
  if (align === "right") return "text-right tabular"
  if (align === "center") return "text-center"
  return undefined
}

/**
 * The table features the kit's DataTable is built from — TanStack Table v9 (shadcn's data-table guide declares
 * these in `data-table-features.ts`; this is that file). Only what the table uses is registered, so the rest of
 * TanStack stays out of the bundle: sorting, global + column filtering, grouping, visibility, selection, pagination,
 * expansion (detail panels and group rows), sizing + resizing.
 */
export const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  globalFilteringFeature,
  columnFilteringFeature,
  columnGroupingFeature,
  columnVisibilityFeature,
  rowSelectionFeature,
  rowPaginationFeature,
  rowExpandingFeature,
  columnSizingFeature,
  columnResizingFeature,
  columnOrderingFeature,
  columnPinningFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  groupedRowModel: createGroupedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  sortFns,
  filterFns,
  columnMeta: {} as DataTableColumnMeta,
})

export type DataTableFeatures = typeof dataTableFeatures
export type { RowData }

/**
 * A kit DataTable column. Same shape as before the v9 upgrade (`ColumnDef<Row, Value>`), so screens don't name
 * the feature set.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- TanStack's own idiom: each column has its own value type
export type ColumnDef<TData extends RowData, TValue = any> = TanColumnDef<DataTableFeatures, TData, TValue>
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Column<TData extends RowData, TValue = any> = TanColumn<DataTableFeatures, TData, TValue>
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Header<TData extends RowData, TValue = any> = TanHeader<DataTableFeatures, TData, TValue>
export type Row<TData extends RowData> = TanRow<DataTableFeatures, TData>

/** Typed meta from a ColumnDef (definition-level, `.meta` directly). */
export const colDefMeta = <T = any,>(def: { meta?: unknown }): DataTableColumnMeta<T> | undefined =>
  def.meta as DataTableColumnMeta<T> | undefined

/** Stable column ID from a ColumnDef: `id` wins, then `accessorKey`. */
export const colDefId = (def: { id?: string }): string =>
  def.id ?? String((def as { accessorKey?: unknown }).accessorKey ?? '')

/** Whether a column is export-only (hidden from table, visible in exports). */
export const isExportOnly = (def: { meta?: unknown }): boolean =>
  !!(colDefMeta(def)?.exportOnly)

/** A column's human name: `meta.label`, else the text of its heading, else its id. */
export const columnLabel = (c: { id: string; columnDef: { header?: unknown; meta?: unknown } }): string => {
  const { header } = c.columnDef
  return colDefMeta(c.columnDef)?.label ?? ((typeof header === "string" && header.trim()) || c.id)
}
