import * as React from "react"
import { useVirtualizer } from "@tanstack/react-virtual"
import {
  flexRender,
  useTable,
  type ColumnFiltersState,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
  type ColumnSizingState,
  type ColumnVisibilityState,
  type ColumnOrderState,
  type GroupingState,
  type RowData,
} from "@tanstack/react-table"
// TanStack Table v9: the features, row models and column types live in one place (shadcn's data-table guide).
import {
  colDefId,
  colDefMeta,
  columnAlignClass,
  columnHAlign,
  columnLabel,
  dataTableFeatures,
  isExportOnly,
  type Column,
  type ColumnDef,
  type DataTableColumnMeta,
  type Header,
  type Row,
} from "./data-table-features"
import { useDebouncedValue } from "@/ds/hooks/use-debounced-value"
import { useLocale } from "react-aria-components"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronLeft, ChevronRight, GripVertical, ListFilter, Maximize2, Minimize2, RotateCcw, Rows3, Search } from "lucide-react"
import { ColumnsPanel, type ColumnPin } from "./data-table-columns"
import { GroupingPanel } from "./data-table-grouping"
// The app's one drag engine (also the Task board and the live table's column drag) — never a second one.
import { mergeVisibleOrder, SortableProvider, type SortableProps } from "@/ds/lib/sortable"
import { cn } from "@/ds/lib/utils"
import { toneStyle, type Tone } from "@/ds/lib/tone"
import { Badge } from "@/ds/ui/badge"
import { Button } from "@/ds/ui/button"
import { ButtonGroup } from "@/ds/ui/button-group"
import { Input } from "@/ds/ui/input"

import { Card } from "@/ds/ui/card"
import { Checkbox } from "@/ds/ui/checkbox"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/ds/ui/input-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ds/ui/select"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/ds/ui/combobox"
import { Skeleton } from "@/ds/ui/skeleton"
import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/ds/ui/table"
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem } from "@/ds/ui/pagination"
import { EmptyState } from "./empty-state"
import { useIsMobile } from "@/ds/hooks/use-mobile"
import { ToolButton } from "./tool-button"
import { wantsAutoFacet } from "./data-table-auto-facet"
import {
  DataTableActiveFilters,
  DataTableFacets,
  facetColumns,
  facetFilterFn,
  type FacetOption,
} from "./data-table-facets"

export type { ColumnDef, DataTableColumnMeta, RowData } from "./data-table-features"
export { colDefId, colDefMeta, columnAlignClass, columnHAlign, columnLabel, isExportOnly } from "./data-table-features"
export type { FacetMeta } from "./data-table-facets"

/** What a toolbar control (Export, a bulk menu) needs to act on exactly what the table is showing. */
export type DataTableToolbarContext<T> = {
  /** Rows after search and filters, in the order shown, all pages. */
  rows: T[]
  /** Ticked rows (empty without `selectable`). */
  selected: T[]
  /** Columns currently shown, by id, left to right — an export should leave out what the user hid. */
  visibleColumnIds: string[]
}

/**
 * A sortable column header: the button names the column and its sort state; the `<th>` carries
 * `aria-sort`. Use it in a column's `header` when that column may be sorted.
 */
export function SortableHeader<T extends RowData>({ column, title }: { column: Column<T, unknown>; title: string }) {
  const dir = column.getIsSorted()
  const Icon = dir === "asc" ? ArrowUp : dir === "desc" ? ArrowDown : ArrowUpDown
  const align = columnHAlign(metaOf(column))
  return (
    <Button
      variant="ghost"
      size="sm"
      // The header's own type (heading-case: uppercase, letter-spacing; size, weight): a sortable column must
      // read exactly like its plain neighbours — the button only adds the arrow and the click.
      className={cn(
        "h-8 px-2 font-[inherit] text-[length:inherit] tracking-[inherit] [text-transform:inherit]",
        align === "right" ? "-mr-2 w-full justify-end" : "-ml-2",
      )}
      onClick={() => column.toggleSorting(dir === "asc")}
    >
      {title}
      <Icon aria-hidden className={cn(!dir && "text-muted-foreground/60")} />
    </Button>
  )
}

/** The records of a row model in display order, without the group header rows. */
const recordsOf = <T extends RowData>(rows: Row<T>[]): T[] =>
  rows.flatMap((r) => (r.getIsGrouped() ? recordsOf(r.subRows) : [r.original]))

const metaOf = (column: { columnDef: { meta?: unknown } }) =>
  colDefMeta(column.columnDef)


/**
 * Column filters match the text a person SEES (`meta.exportValue`, e.g. a formatted date or a status label), not
 * the raw value — typing "Nov" finds November rows, not ISO strings. Case-insensitive "contains".
 */
function displayTextFilter<T extends RowData>(meta: DataTableColumnMeta<T> | undefined) {
  const exportValue = meta?.exportValue
  return ((row: Row<T>, columnId: string, value: unknown) => {
    const needle = String(value ?? "").trim().toLowerCase()
    if (!needle) return true
    const shown = exportValue ? exportValue(row.original) : row.getValue(columnId)
    return String(shown ?? "").toLowerCase().includes(needle)
  }) as unknown as NonNullable<ColumnDef<T>["filterFn"]>
}

type FilterComboOption = { value: string; label: string }

const filterComboEqual = (a: FilterComboOption, b: FilterComboOption) => a.value === b.value

/** Explicit `meta.facet.options` → compact Combobox (placeholder All), same shape as the old billing autocomplete. */
function ColumnFilterCombobox({
  options,
  filterValue,
  onChange,
  ariaLabel,
}: {
  options: FacetOption[]
  filterValue: unknown
  onChange: (next: string[] | undefined) => void
  ariaLabel: string
}) {
  // One item per value: lookups scoped to several companies repeat names, and repeated values break
  // the list's keys and its type-to-filter.
  const items = React.useMemo<FilterComboOption[]>(() => {
    const byValue = new Map<string, FilterComboOption>()
    for (const o of options) {
      if (!byValue.has(o.value)) byValue.set(o.value, { value: o.value, label: o.label ?? o.value })
    }
    return [...byValue.values()]
  }, [options])
  const selectedRaw = Array.isArray(filterValue)
    ? String(filterValue[0] ?? "")
    : filterValue == null || filterValue === ""
      ? ""
      : String(filterValue)
  const selected = items.find((o) => o.value === selectedRaw) ?? null

  return (
    <Combobox
      items={items}
      value={selected}
      onValueChange={(next: FilterComboOption | null) => {
        onChange(next ? [next.value] : undefined)
      }}
      itemToStringLabel={(o: FilterComboOption) => o.label}
      itemToStringValue={(o: FilterComboOption) => o.value}
      isItemEqualToValue={filterComboEqual}
    >
      <ComboboxInput
        placeholder="All"
        showClear={!!selected}
        aria-label={ariaLabel}
        className="h-8 min-w-20 w-full text-xs font-normal normal-case"
      />
      {/* Grow with the longest label — the filter cell is narrow, but the menu must not wrap "Manoj Shirke". */}
      <ComboboxContent className="w-max min-w-(--anchor-width)">
        <ComboboxEmpty>No matches</ComboboxEmpty>
        <ComboboxList>
          {(o: FilterComboOption) => (
            <ComboboxItem key={o.value} value={o} className="whitespace-nowrap">
              {o.label}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}

function facetOptionsOf(meta: DataTableColumnMeta | undefined): FacetOption[] | null {
  const facet = meta?.facet
  if (!facet || typeof facet !== "object" || !facet.options) return null
  return facet.options
}

function DebouncedFilterInput({ value, onChange, onPageReset, ariaLabel }: {
  value: string
  onChange: (v: string | undefined) => void
  onPageReset: () => void
  ariaLabel: string
}) {
  const [input, setInput] = React.useState(value)
  const debounced = useDebouncedValue(input, 150)
  React.useEffect(() => { setInput(value) }, [value])
  React.useEffect(() => {
    onChange(debounced || undefined)
    onPageReset()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- onPageReset/onChange are stable callbacks
  }, [debounced])
  return (
    <Input
      value={input}
      onChange={(e) => setInput(e.target.value)}
      aria-label={ariaLabel}
      placeholder="Filter"
      className="h-8 min-w-20 text-xs font-normal normal-case"
    />
  )
}

const PAGE_SIZES = [10, 25, 50, 100] as const
const SELECT_COLUMN_ID = "__select"
const DRAG_COLUMN_ID = "__drag"
/** One stable empty sizing, so "no widths yet" does not re-run the save effect every render. */
const NO_SIZING: ColumnSizingState = Object.freeze({}) as ColumnSizingState
// A stable empty grouping: a fresh `[]` per render reads as a state change to the table, which
// auto-resets the page index — so with `groupableColumns={false}` no page past 1 would ever stick.
const NO_GROUPING: GroupingState = []
/** The one container id rows live in for the drag engine. */
const ROWS_CONTAINER = "rows"
const COLS_CONTAINER = "cols"
/** Where a column drag may start: the header cell, and the sort button inside it (a click still sorts). */
const COL_HANDLE = "[data-col-handle], [data-col-handle] [data-slot=button]"

/** What the grip cells need, read live through a ref so the columns are not rebuilt on every move. */
type ReorderHandle = { canDrag: boolean; pausedReason: string; move: (id: string, delta: -1 | 1) => void; position: (id: string) => [number, number] }

function dragColumn<T extends RowData>(live: React.RefObject<ReorderHandle | null>): ColumnDef<T> {
  return {
    id: DRAG_COLUMN_ID,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    size: 40,
    header: () => <span className="sr-only">Reorder</span>,
    cell: ({ row }) => {
      const h = live.current
      const [pos, total] = h?.position(row.id) ?? [row.index + 1, row.index + 1]
      return (
        <Button
          variant="ghost"
          size="icon-sm"
          data-row-grip=""
          data-row-id={row.id}
          disabled={!h?.canDrag}
          aria-label={`Move row ${pos} of ${total}`}
          aria-keyshortcuts="ArrowUp ArrowDown"
          title={h?.canDrag ? "Drag to reorder, or use ↑ / ↓" : h?.pausedReason}
          className="cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
          onKeyDown={(e) => {
            if (!h?.canDrag) return
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault()
              h.move(row.id, e.key === "ArrowUp" ? -1 : 1)
            }
          }}
        >
          <GripVertical aria-hidden />
        </Button>
      )
    },
  }
}
const EXPAND_COLUMN_ID = "__expand"

function expandColumn<T extends RowData>(): ColumnDef<T> {
  return {
    id: EXPAND_COLUMN_ID,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    size: 40,
    header: () => <span className="sr-only">Details</span>,
    cell: ({ row }) => (
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={row.getIsExpanded() ? "Hide details" : "Show details"}
        aria-expanded={row.getIsExpanded()}
        onClick={(e) => {
          e.stopPropagation()
          row.toggleExpanded()
        }}
      >
        <ChevronDown aria-hidden className={cn("transition-transform duration-(--duration-control) ease-move", row.getIsExpanded() && "rotate-180")} />
      </Button>
    ),
  }
}

/**
 * A column's resize handle. Mouse/touch drag like any table; it is ALSO a focusable separator, so a keyboard
 * user resizes with ← / → (Shift = bigger steps) and a screen reader hears the width — a drag-only handle
 * shuts both out. Double-click (or Enter) puts the column back to its default width.
 */
function ResizeHandle<T extends RowData>({ header, label, naturalWidth }: { header: Header<T, unknown>; label: string; naturalWidth?: number }) {
  const column = header.column
  const size = header.getSize()
  const min = column.columnDef.minSize ?? 60
  const max = column.columnDef.maxSize ?? 800
  // From the CURRENT width inside the updater, never from this render's `size`: two quick key presses (or a
  // held arrow) would both start from the same stale value and the second would be lost.
  const nudge = (delta: number) =>
    header.getContext().table.setColumnSizing((old) => ({
      ...old,
      [column.id]: Math.min(max, Math.max(min, (old[column.id] ?? size) + delta)),
    }))
  // Back to the width the column had when the table first laid out — set directly, so the table never drops to
  // natural layout for a frame (that flickered and re-measured a slightly different width).
  const reset = () =>
    naturalWidth !== undefined
      ? header.getContext().table.setColumnSizing((old) => ({ ...old, [column.id]: naturalWidth }))
      : column.resetSize()
  const handler = header.getResizeHandler()
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${label}`}
      aria-valuenow={Math.round(size)}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onMouseDown={handler}
      onTouchStart={handler}
      onDoubleClick={reset}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 40 : 10
        if (e.key === "ArrowLeft") { e.preventDefault(); nudge(-step) }
        else if (e.key === "ArrowRight") { e.preventDefault(); nudge(step) }
        else if (e.key === "Enter") { e.preventDefault(); reset() }
      }}
      className={cn(
        "absolute inset-y-1 -end-1 z-[2] w-2 cursor-col-resize touch-none select-none rounded-full outline-none",
        "after:absolute after:inset-y-0 after:start-1/2 after:w-px after:-translate-x-1/2 after:bg-border",
        "hover:after:w-0.5 hover:after:bg-primary focus-visible:after:w-0.5 focus-visible:after:bg-primary focus-visible:ring-2 focus-visible:ring-ring/50",
        column.getIsResizing() && "after:w-0.5 after:bg-primary",
      )}
    />
  )
}

/** What a table remembers for its viewer (`stateKey`): layout + sort / page size / search. Per-viewer convenience. */
type PinState = { start: string[]; end: string[] }
type SavedTableState = {
  sizing?: ColumnSizingState
  visibility?: ColumnVisibilityState
  density?: "comfortable" | "compact"
  /** Column order the viewer dragged to (data columns only; utility columns always lead). */
  order?: ColumnOrderState
  /** Columns the viewer pinned (data columns only). */
  pinning?: PinState
  /** Columns the viewer grouped rows by, outermost first (the live table remembered this too). */
  grouping?: GroupingState
  /** Sort the viewer last chose (MaterialTable parity). */
  sorting?: SortingState
  /** Rows-per-page the viewer last chose. */
  pageSize?: number
  /** Global search box text. */
  globalFilter?: string
  /** Whether the per-column filter row is open. */
  filtersOpen?: boolean
  /** Per-column filter values the viewer last set. */
  columnFilters?: ColumnFiltersState
  /** Rows the viewer last ticked (bulk-action selection). */
  rowSelection?: RowSelectionState
}
/** Columns that start hidden, and that Reset layout hides again. */
const hiddenByDefault = <T extends RowData>(columns: ColumnDef<T>[]): ColumnVisibilityState =>
  Object.fromEntries(
    columns
      .filter((c) => colDefMeta(c)?.exportOnly || colDefMeta(c)?.defaultVisible === false)
      .map((c) => [colDefId(c), false]),
  )

const storageKey = (key: string) => `wt-table:${key}`
function readTableState(key?: string): SavedTableState {
  if (!key) return {}
  try {
    return JSON.parse(localStorage.getItem(storageKey(key)) ?? "{}") as SavedTableState
  } catch {
    return {} // private mode, blocked storage, bad JSON: the table just starts fresh
  }
}
function writeTableState(key: string | undefined, state: SavedTableState) {
  if (!key) return
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(state))
  } catch {
    /* storage unavailable: nothing to remember, nothing breaks */
  }
}

/** Page numbers with gaps: 1 … 4 5 6 … 20 — first, last, and the current page's neighbours. */
function pageList(current: number, count: number): Array<number | "gap"> {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i)
  const keep = new Set([0, count - 1, current - 1, current, current + 1].filter((i) => i >= 0 && i < count))
  const out: Array<number | "gap"> = []
  let prev = -1
  for (const i of [...keep].sort((a, b) => a - b)) {
    if (prev >= 0 && i - prev > 1) out.push("gap")
    out.push(i)
    prev = i
  }
  return out
}

/** A click inside a control (a button, link, input, menu) belongs to that control, not to the row. */
const fromControl = (target: EventTarget | null) =>
  target instanceof Element && !!target.closest("button, a, input, select, textarea, label, [role=menuitem], [role=checkbox], [data-slot=checkbox]")

/** Shift-click range select (current page), like Gmail — live via ref so the column is not rebuilt each click. */
type ShiftSelectHandle<T extends RowData> = {
  shift: boolean
  lastIndex: number | null
  toggle: (row: Row<T>, on: boolean) => void
}

function selectColumn<T extends RowData>(live: React.RefObject<ShiftSelectHandle<T> | null>): ColumnDef<T> {
  return {
    id: SELECT_COLUMN_ID,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    size: 40,
    header: ({ table }) => (
      <Checkbox
        aria-label="Select all rows on this page"
        checked={table.getIsAllPageRowsSelected()}
        indeterminate={table.getIsSomePageRowsSelected()}
        onCheckedChange={(on) => table.toggleAllPageRowsSelected(!!on)}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label={`Select row ${row.index + 1}`}
        checked={row.getIsSelected()}
        disabled={!row.getCanSelect()}
        onPointerDown={(e) => {
          if (live.current) live.current.shift = e.shiftKey
        }}
        onCheckedChange={(on) => {
          const h = live.current
          if (h) h.toggle(row, !!on)
          else row.toggleSelected(!!on)
        }}
      />
    ),
  }
}

/** Holds a full-row message inside the visible width of a table that scrolls sideways. */
const IN_VIEW = "sticky left-4 w-full max-w-[calc(100cqw-2rem)]"

/**
 * The one data table. Replaces the live `MaterialTable` / `MaterialTableImpl` (material-react-table) with
 * TanStack Table drawn in kit components: sorting, search, column show/hide, row selection with a bulk
 * action bar, paging, density, loading / empty / error states, horizontal scroll inside its own frame.
 *
 * Client-side by default. For server paging pass `rowCount` + `pagination` + `onPaginationChange`
 * (and do the search/sort on the server).
 */
export function DataTable<T extends RowData>({
  caption,
  columns,
  data,
  getRowId,
  searchPlaceholder = "Search",
  searchable = true,
  selectable = false,
  selectionActions,
  toolbar,
  loading = false,
  error,
  onRetry,
  empty,
  initialPageSize = 10,
  rowCount,
  pagination: controlledPagination,
  onPaginationChange,
  /** Server sort: pass with `rowCount` + `onSortingChange` (MaterialTable `manualSorting`). */
  sorting: controlledSorting,
  onSortingChange: onSortingChangeProp,
  /** Server search: pass with `rowCount` + `onGlobalFilterChange` (MaterialTable `manualFiltering`). */
  globalFilter: controlledGlobalFilter,
  onGlobalFilterChange: onGlobalFilterChangeProp,
  columnFilters: controlledColumnFilters,
  onColumnFiltersChange: onColumnFiltersChangeProp,
  minWidth = 720,
  initialSorting,
  onRowClick,
  rowLabel,
  rowTone,
  renderDetail,
  renderCard,
  resizableColumns = true,
  stateKey,
  rowReorder,
  canSelectRow,
  searchAction,
  rowSelection: controlledRowSelection,
  onRowSelectionChange: onRowSelectionChangeProp,
  filters,
  reorderableColumns = true,
  pinnableColumns = true,
  groupableColumns = true,
  /** The icon strip (filters, density, columns, reset, full screen). Off for a quieter table that only needs search + `toolbar`. */
  tools = true,
  initialFiltersOpen = false,
  /** Vertical alignment of body cells. `top` keeps short cells with tall notes (MoM document view). */
  cellAlign = "middle",
  /**
   * Window long pages (MaterialTable `enableRowVirtualization`). Body scrolls inside `virtualMaxHeight`;
   * only visible rows mount. Pair with a larger `initialPageSize` (or server paging) — useless on 10-row pages.
   * Off with `rowReorder` (transform rows fight the drag engine).
   */
  virtualized = false,
  /** Scrollport height when `virtualized` (MaterialTable used ~70vh). */
  virtualMaxHeight = "70vh",
}: {
  /** Names the table for assistive tech (rendered visually hidden). */
  caption: string
  /** `any` is TanStack's own idiom here: each column has a different value type. */
  columns: ColumnDef<T, any>[]
  data: T[]
  getRowId?: (row: T, index: number) => string
  searchPlaceholder?: string
  /** `false` when the page already has a search box for these rows: one search per list, never two. */
  searchable?: boolean
  selectable?: boolean
  /** Bulk actions shown in the selection bar while rows are selected. */
  selectionActions?: (rows: Row<T>[], clear: () => void, ctx: DataTableToolbarContext<T>) => React.ReactNode
  /** Extra controls in the toolbar (Filters button, export). A function receives the table's live state. */
  toolbar?: React.ReactNode | ((ctx: DataTableToolbarContext<T>) => React.ReactNode)
  loading?: boolean
  /** Loading failed: shown instead of rows, with Retry. */
  error?: string
  onRetry?: () => void
  /** Shown when there are no rows at all (a no-match search gets its own message). */
  empty?: React.ReactNode
  initialPageSize?: number
  /** Server paging: total rows on the server. */
  rowCount?: number
  pagination?: PaginationState
  onPaginationChange?: (next: PaginationState) => void
  sorting?: SortingState
  onSortingChange?: (next: SortingState) => void
  globalFilter?: string
  onGlobalFilterChange?: (next: string) => void
  /**
   * Per-column TEXT filters (MaterialTable filter row). Normally off while `rowCount` is set (one page would
   * mislead). Pass `onColumnFiltersChange` to keep the filter UI on a server-paged table — the parent can then
   * load every matching row and clear `rowCount` (Leads hydrate pattern).
   */
  columnFilters?: ColumnFiltersState
  onColumnFiltersChange?: (next: ColumnFiltersState) => void
  /** Columns keep at least this width (px); narrower screens scroll the table, not the page. */
  minWidth?: number
  /** The order rows open in, e.g. newest first: `[{ id: "date", desc: true }]`. */
  initialSorting?: SortingState
  /** The whole row opens the record (also Enter / Space on the focused row). Controls inside keep their own clicks. */
  onRowClick?: (row: T) => void
  /** What a clickable row is called for assistive tech, e.g. "Batch RB-1042" (default: "Open row N"). */
  rowLabel?: (row: T) => string
  /** Tints a row by its state (a status, a category hue) — e.g. rejected rows in danger. */
  rowTone?: (row: T) => Tone | (string & {}) | undefined
  /** Adds a chevron to each row that opens this panel underneath it (the live `renderDetailPanel`). */
  renderDetail?: (row: T) => React.ReactNode
  /**
   * Below 640px of table width the rows become these cards (the live `renderMobileCard`); search, paging and
   * the toolbar stay. Measured on the table's own width, so a table in a narrow column gets cards too.
   */
  renderCard?: (row: T) => React.ReactNode
  /**
   * Drag a column's edge (or ← / → on the focused edge) to resize it. On by default: each column starts at its
   * NATURAL width (measured once from the normal layout), so a table looks as it always did until someone
   * resizes it. `false` keeps a purely natural layout.
   */
  resizableColumns?: boolean
  /**
   * Remember this viewer's layout + sort / page size / search for this table (localStorage). A stable,
   * unique name per table, e.g. "reimbursement.inbox".
   */
  stateKey?: string
  /** Row windowing for long pages — see prop default docs. */
  virtualized?: boolean
  virtualMaxHeight?: string | number
  /**
   * Rows can be dragged into a new order (a grip column; touch works too) or moved with ↑ / ↓ on the focused
   * grip — every move announced. `onReorder` receives the full order of row ids (give `getRowId`); persist it.
   * Paused while the table is sorted or searched, because the order on screen is then not the stored order.
   */
  rowReorder?: { onReorder: (orderedIds: string[]) => void }
  /**
   * With `selectable`: which rows may be ticked (others show a disabled checkbox, and "select all" skips them) —
   * e.g. only batches with money still owed can join a payment run.
   */
  canSelectRow?: (row: T) => boolean
  /** For a phone: the main action, on one line with the search box. The filters then start a line of their own. */
  searchAction?: React.ReactNode
  /**
   * Ticked rows held by the parent, keyed by `getRowId` — for a page that shows the same rows another way too
   * (cards beside the table). Not remembered with `stateKey`: the parent owns it.
   */
  rowSelection?: RowSelectionState
  onRowSelectionChange?: (next: RowSelectionState) => void
  /**
   * Quick filters (org, branch, status) placed right after the search box — they narrow the same rows, so they
   * sit together; `toolbar` actions (export…) stay on the right.
   */
  filters?: React.ReactNode | ((ctx: DataTableToolbarContext<T>) => React.ReactNode)
  /**
   * Drag a column header sideways to move the column (the same engine, ghost and reflow as row drag and the Task
   * board). On by default, like the old table. The order is remembered with `stateKey`.
   */
  reorderableColumns?: boolean
  /**
   * Pin columns to the left or right edge from the Columns panel, so they stay in view while the table scrolls
   * sideways. On by default, like the old table. `meta.pin` sets a column's default.
   */
  pinnableColumns?: boolean
  /**
   * The viewer can group rows by a column's value from the "Group rows" tool (the live table's Group by): rows fold
   * into collapsible groups with a count, and several columns nest. On by default, like the old table; remembered
   * with `stateKey`. A column opts out with `enableGrouping: false` (a timestamp, an amount); columns without an
   * accessor never group. Off on a server-paged table and with `rowReorder` (grouping one page, or a hand-ordered
   * list, would mislead).
   */
  groupableColumns?: boolean
  /** When false, the table tools ButtonGroup is omitted (filters / density / columns / reset / full screen). */
  tools?: boolean
  /**
   * Open the per-column filter row on first render. On by default. Pass `false` for a quieter table where
   * the viewer can still open filters via the ListFilter tool. Remembered per-viewer when `stateKey` is set.
   */
  initialFiltersOpen?: boolean
  /** Body cell vertical alignment. Default keeps the kit's middle look. */
  cellAlign?: "top" | "middle"
}) {
  // The kit's locale (KitProvider) — the same grouping as every other number in v2.
  const { locale } = useLocale()
  // Auto-derive row tinting from the first column with `meta.tone`, unless the caller passed `rowTone`.
  const effectiveRowTone = React.useMemo(() => {
    if (rowTone) return rowTone
    const toneCol = columns.find((c) => colDefMeta(c)?.tone)
    if (!toneCol) return undefined
    const def = toneCol as { accessorKey?: string; accessorFn?: (row: T, index: number) => unknown }
    const map = colDefMeta<T>(toneCol)!.tone!
    if (typeof map === "function") return (row: T) => map(row) || undefined
    return (row: T) => {
      const raw = def.accessorFn ? def.accessorFn(row, 0) : def.accessorKey ? (row as Record<string, unknown>)[def.accessorKey] : undefined
      return map[String(raw ?? "")]
    }
  }, [rowTone, columns])
  // Read once per table: what this viewer chose last time (layout + sort / page size / search).
  const saved = React.useMemo(() => readTableState(stateKey), [stateKey])
  const [localSorting, setLocalSorting] = React.useState<SortingState>(() => saved.sorting ?? initialSorting ?? [])
  const [localGlobalFilter, setLocalGlobalFilter] = React.useState(() => saved.globalFilter ?? "")
  const [searchInput, setSearchInput] = React.useState(() => saved.globalFilter ?? "")
  const [localColumnFilters, setLocalColumnFilters] = React.useState<ColumnFiltersState>(() => saved.columnFilters ?? [])
  const sorting = controlledSorting ?? localSorting
  const globalFilter = controlledGlobalFilter ?? localGlobalFilter
  const columnFilters = controlledColumnFilters ?? localColumnFilters
  const setSorting = React.useCallback(
    (updater: SortingState | ((old: SortingState) => SortingState)) => {
      const next = typeof updater === "function" ? updater(sorting) : updater
      if (onSortingChangeProp) onSortingChangeProp(next)
      else setLocalSorting(next)
    },
    [sorting, onSortingChangeProp],
  )
  const setGlobalFilter = React.useCallback(
    (updater: string | ((old: string) => string)) => {
      const next = typeof updater === "function" ? updater(globalFilter) : updater
      if (onGlobalFilterChangeProp) onGlobalFilterChangeProp(next)
      else setLocalGlobalFilter(next)
    },
    [globalFilter, onGlobalFilterChangeProp],
  )
  const setColumnFilters = React.useCallback(
    (updater: ColumnFiltersState | ((old: ColumnFiltersState) => ColumnFiltersState)) => {
      const next = typeof updater === "function" ? updater(columnFilters) : updater
      if (onColumnFiltersChangeProp) onColumnFiltersChangeProp(next)
      else setLocalColumnFilters(next)
    },
    [columnFilters, onColumnFiltersChangeProp],
  )
  const debouncedSearch = useDebouncedValue(searchInput, 150)
  const prevDebouncedRef = React.useRef(debouncedSearch)
  React.useEffect(() => {
    if (debouncedSearch === prevDebouncedRef.current) return
    prevDebouncedRef.current = debouncedSearch
    setGlobalFilter(debouncedSearch)
  }, [debouncedSearch, setGlobalFilter])
  React.useEffect(() => {
    setSearchInput((prev) => prev === globalFilter ? prev : globalFilter)
  }, [globalFilter])
  /**
   * Hydrate a CONTROLLED sorting / search / column-filters prop from what was saved.
   *
   * `saved.*` above only reaches the table's own `localSorting` etc. — useless the moment a
   * screen passes `sorting` + `onSortingChange` (server paging, Leads' hydrate-to-client-rows
   * filtering…), because the screen's own `useState` default then wins on every mount. Handing
   * the saved value back to the parent once, right after mount, is what lets a remembered sort,
   * search or column filter survive a reload or a remount (e.g. switching tabs away and back)
   * on a server-controlled table too.
   */
  const hydratedControlledRef = React.useRef(false)
  React.useEffect(() => {
    if (hydratedControlledRef.current || !stateKey) return
    hydratedControlledRef.current = true
    if (onSortingChangeProp && saved.sorting?.length) onSortingChangeProp(saved.sorting)
    if (onGlobalFilterChangeProp && saved.globalFilter) onGlobalFilterChangeProp(saved.globalFilter)
    if (onColumnFiltersChangeProp && saved.columnFilters?.length) onColumnFiltersChangeProp(saved.columnFilters)
    // Mount-only, by design (the ref guards it) — the handlers and `saved` are read once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateKey])
  // Export-only columns are never shown; that wins over anything remembered.
  const [columnVisibility, setColumnVisibility] = React.useState<ColumnVisibilityState>(() => {
    return { ...hiddenByDefault(columns), ...(saved.visibility ?? {}) }
  })
  const [localRowSelection, setLocalRowSelection] = React.useState<RowSelectionState>(() => saved.rowSelection ?? {})
  const rowSelection = controlledRowSelection ?? localRowSelection
  const setRowSelection = (updater: RowSelectionState | ((old: RowSelectionState) => RowSelectionState)) => {
    const next = typeof updater === "function" ? updater(rowSelection) : updater
    if (!controlledRowSelection) setLocalRowSelection(next)
    onRowSelectionChangeProp?.(next)
  }
  // Pins the columns ask for (`meta.pin`): the default, and what Reset layout returns to.
  const defaultPinning = React.useMemo<PinState>(() => {
    const pinOf = (c: ColumnDef<T>) => colDefMeta(c)?.pin
    return { start: columns.filter((c) => pinOf(c) === "start").map(colDefId), end: columns.filter((c) => pinOf(c) === "end").map(colDefId) }
  }, [columns])
  // On a phone a column pinned at the right covers the data it belongs to, so the default ones scroll with the
  // rest there. A pin the viewer chose stays.
  const isPhone = useIsMobile()
  const basePinning = React.useMemo<PinState>(() => (isPhone ? { ...defaultPinning, end: [] } : defaultPinning), [defaultPinning, isPhone])
  const [columnOrder, setColumnOrder] = React.useState<ColumnOrderState>(saved.order ?? [])
  const [userPinning, setUserPinning] = React.useState<PinState | null>(saved.pinning ?? null)
  // null = the columns' own defaults (so a page that changes `meta.pin` is followed until the viewer pins).
  const pins = userPinning ?? basePinning
  const [density, setDensity] = React.useState<"comfortable" | "compact">(saved.density ?? "comfortable")
  const [showFilters, setShowFilters] = React.useState(() => saved.filtersOpen ?? initialFiltersOpen)
  const [fullscreen, setFullscreen] = React.useState(false)
  const canGroupColumns = groupableColumns && rowCount === undefined && !rowReorder
  // Remembered grouping, minus any column that no longer exists (a screen dropped or renamed it).
  const [grouping, setGrouping] = React.useState<GroupingState>(() => {
    const ids = new Set(columns.map(colDefId))
    return (saved.grouping ?? []).filter((id) => ids.has(id))
  })
  const headRefs = React.useRef(new Map<string, HTMLTableCellElement>())
  /** Each column's natural width, as first measured — what "reset" returns to. */
  const naturalWidths = React.useRef(new Map<string, number>())
  const [localPagination, setLocalPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: saved.pageSize && saved.pageSize > 0 ? saved.pageSize : initialPageSize,
  })
  const server = rowCount !== undefined
  const pagination = controlledPagination ?? localPagination
  const useVirtualRows = virtualized && !rowReorder
  const scrollRef = React.useRef<HTMLDivElement>(null)

  // Unique per table: several tables share a page (My Reimbursements has three), so a fixed id collides.
  const rowsPerPageId = React.useId()

  // A screen that runs the filtering itself (server-paged or controlled) chooses its own dropdowns.
  const autoFacets = !server && !onColumnFiltersChangeProp

  const reorderLive = React.useRef<ReorderHandle | null>(null)
  const shiftSelectLive = React.useRef<ShiftSelectHandle<T> | null>(null)
  const allColumns = React.useMemo(
    () => [
      ...(rowReorder ? [dragColumn<T>(reorderLive)] : []),
      ...(selectable ? [selectColumn<T>(shiftSelectLive)] : []),
      ...(renderDetail ? [expandColumn<T>()] : []),
      ...columns.map((col) => {
        const meta = autoFacets && wantsAutoFacet(col)
          ? { ...colDefMeta<T>(col), facet: "auto" as const }
          : colDefMeta<T>(col)
        // The text a column says it shows (`meta.exportValue`) is also its default cell, so a screen writes
        // that text once and the cell, filter, export and facet options cannot drift apart.
        const exportValue = meta?.exportValue
        const c: ColumnDef<T> =
          exportValue && !col.cell
            ? { ...col, cell: ({ row }: { row: Row<T> }) => String(exportValue(row.original) ?? "") }
            : col
        if (c.filterFn) return c
        if (meta?.facet) {
          return {
            ...c,
            meta,
            filterFn: ((row: Row<T>, columnId: string, value: unknown) =>
              facetFilterFn(row, columnId, value, meta)) as NonNullable<ColumnDef<T>["filterFn"]>,
          }
        }
        return { ...c, filterFn: displayTextFilter<T>(meta) }
      }),
    ],
    [rowReorder, selectable, renderDetail, columns, autoFacets],
  )

  // Utility columns (grip, checkbox, chevron) always lead: first in the order, and pinned with the first pinned
  // column, since a checkbox scrolled away from its pinned name would select a row you can no longer see.
  const utilityIds = React.useMemo(
    () => [rowReorder && DRAG_COLUMN_ID, selectable && SELECT_COLUMN_ID, renderDetail && EXPAND_COLUMN_ID].filter(Boolean) as string[],
    [rowReorder, selectable, renderDetail],
  )
  const effectiveOrder = React.useMemo(
    () => (columnOrder.length ? [...utilityIds, ...columnOrder.filter((id) => !utilityIds.includes(id))] : []),
    [columnOrder, utilityIds],
  )
  const effectivePinning = React.useMemo(() => {
    const p = pinnableColumns ? pins : basePinning
    return { start: p.start.length ? [...utilityIds, ...p.start] : [], end: p.end }
  }, [pinnableColumns, pins, basePinning, utilityIds])

  const table = useTable({
    features: dataTableFeatures,
    data,
    columns: allColumns,
    getRowId,
    state: { sorting, globalFilter, columnFilters, columnVisibility, rowSelection, pagination, columnOrder: effectiveOrder, columnPinning: effectivePinning, grouping: canGroupColumns ? grouping : NO_GROUPING },
    // Column sizing is OWNED by the table (v9): with an onColumnSizingChange the table stops writing its own
    // sizing and reads ours back a render late, so widths lagged behind the drag/keys. Start from what the
    // viewer saved; read the live value from table.state.
    initialState: { columnSizing: saved.sizing ?? {} },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnFiltersChange: setColumnFilters,
    onGroupingChange: setGrouping,
    enableGrouping: canGroupColumns,
    // The viewer's column layout stays as it is; a group row names its column, so nothing needs to move.
    groupedColumnMode: false,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onPaginationChange: (updater) => {
      const next = typeof updater === "function" ? updater(pagination) : updater
      if (onPaginationChange) onPaginationChange(next)
      else setLocalPagination(next)
    },
    enableRowSelection: selectable ? (canSelectRow ? (row) => canSelectRow(row.original) : true) : false,
    manualPagination: server,
    // When the server owns the page, it also owns sort + search — client models would only reshuffle one page.
    manualSorting: server,
    manualFiltering: server,
    rowCount,
    enableColumnResizing: resizableColumns,
    columnResizeMode: "onChange",
    // Group rows always fold; leaf rows only when they have a detail panel.
    getRowCanExpand: (row) => row.getIsGrouped() || !!renderDetail,
  })

  const rows = table.getRowModel().rows
  const selected = table.getSelectedRowModel().rows
  const activeColumnFilters = (table.state.columnFilters ?? []).length
  // Column filters filter what the table holds; on a server-paged table that is one page — misleading, so off
  // unless the parent opted in via `onColumnFiltersChange` (hydrate to client rows, then clear `rowCount`).
  const canFilterColumns = !server || !!onColumnFiltersChangeProp

  // Shift-click range select on the current page (Gmail-style). Assign each render — columns close over the ref.
  if (selectable) {
    const prev = shiftSelectLive.current
    shiftSelectLive.current = {
      shift: prev?.shift ?? false,
      lastIndex: prev?.lastIndex ?? null,
      toggle(row, on) {
        const h = shiftSelectLive.current!
        const pageRows = table.getRowModel().rows
        if (h.shift && h.lastIndex != null) {
          const a = Math.min(h.lastIndex, row.index)
          const b = Math.max(h.lastIndex, row.index)
          for (let i = a; i <= b; i++) pageRows[i]?.toggleSelected(on)
        } else {
          row.toggleSelected(on)
        }
        h.lastIndex = row.index
        h.shift = false
      },
    }
  }

  const facets = React.useMemo(
    () => (canFilterColumns ? facetColumns(table, data) : []),
    // table identity is stable; columnFilters / data drive option + selection recompute via render
    // eslint-disable-next-line react-hooks/exhaustive-deps -- facet defs from columns + data only
    [canFilterColumns, columns, data, table],
  )

  const rowVirtualizer = useVirtualizer({
    count: useVirtualRows && !loading && !error && rows.length > 0 ? rows.length : 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => (density === "compact" ? 40 : 52),
    overscan: 10,
  })

  /** Back to the table as designed: widths, hidden columns, density, sorting, column filters; forgets the saved layout. */
  const resetLayout = () => {
    naturalWidths.current.clear()
    table.setColumnSizing({})
    setColumnVisibility(hiddenByDefault(columns))
    setDensity("comfortable")
    setColumnOrder([])
    setUserPinning(null)
    setSorting(initialSorting ?? [])
    setSearchInput("")
    setGlobalFilter("")
    setLocalPagination({ pageIndex: 0, pageSize: initialPageSize })
    setGrouping([])
    setShowFilters(initialFiltersOpen)
    table.resetColumnFilters()
    setRowSelection({})
    if (stateKey) {
      try { window.localStorage.removeItem(`wt-table:${stateKey}`) } catch { /* storage unavailable */ }
    }
  }

  // Full screen: Esc leaves it, and the page behind does not scroll while it is open.
  React.useEffect(() => {
    if (!fullscreen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFullscreen(false) }
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
      document.body.style.overflow = previous
    }
  }, [fullscreen])
  const grouped = canGroupColumns && grouping.length > 0
  // Records after search and filters. Grouped, the pages count the group rows too, so the range reads the lines on
  // screen and says how many records they hold.
  const records = table.getFilteredRowModel().rows.length
  const total = server ? rowCount! : grouped ? table.getPrePaginatedRowModel().rows.length : records
  const from = total === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1
  const to = Math.min(total, (pagination.pageIndex + 1) * pagination.pageSize)
  const visibleColumns = table.getVisibleLeafColumns().length
  // In the table's CURRENT order (the panel lists what you see, left to right); export-only columns never show.
  const hideable = table.getAllLeafColumns().filter((c) => c.getCanHide() && !isExportOnly(c.columnDef))
  const pinColumn = (id: string, pin: ColumnPin) =>
    setUserPinning((prev) => {
      const p = prev ?? basePinning
      return {
        start: pin === "start" ? [...p.start.filter((x) => x !== id), id] : p.start.filter((x) => x !== id),
        end: pin === "end" ? [id, ...p.end.filter((x) => x !== id)] : p.end.filter((x) => x !== id),
      }
    })
  const setAllVisible = (on: boolean) =>
    setColumnVisibility((v) => ({
      ...v,
      // Hide All keeps the first column (the record's name): a table of no columns has nothing to show.
      ...Object.fromEntries(hideable.map((c, i) => [c.id, on || i === 0])),
    }))
  const cellPad = cn(density === "compact" ? "py-1.5" : "py-3", cellAlign === "top" && "align-top")
  const hasFooter = table.getAllLeafColumns().some((c) => c.columnDef.footer !== undefined)
  // Pinned columns are drawn at the edges, whatever their place in the column order.
  const visibleIds = [
    ...table.getStartVisibleLeafColumns(),
    ...table.getCenterVisibleLeafColumns(),
    ...table.getEndVisibleLeafColumns(),
  ].map((c) => c.id)
  const toolbarContext: DataTableToolbarContext<T> = {
    rows: recordsOf(table.getSortedRowModel().rows),
    selected: selected.map((r) => r.original),
    visibleColumnIds: visibleIds,
  }
  const columnSizing: ColumnSizingState = table.state.columnSizing ?? NO_SIZING
  // Debounced: a drag fires a sizing change per pointer move; storage needs only where it ended.
  React.useEffect(() => {
    if (!stateKey) return
    const t = window.setTimeout(() => writeTableState(stateKey, {
      sizing: columnSizing,
      visibility: columnVisibility,
      density,
      order: columnOrder.length ? columnOrder : undefined,
      pinning: userPinning ?? undefined,
      grouping: grouping.length ? grouping : undefined,
      sorting: sorting.length ? sorting : undefined,
      pageSize: pagination.pageSize,
      globalFilter: globalFilter || undefined,
      filtersOpen: showFilters,
      columnFilters: columnFilters.length ? columnFilters : undefined,
      rowSelection: Object.keys(localRowSelection).length ? localRowSelection : undefined,
    }), 300)
    return () => window.clearTimeout(t)
  }, [stateKey, columnSizing, columnVisibility, density, columnOrder, userPinning, grouping, sorting, pagination.pageSize, globalFilter, showFilters, columnFilters, localRowSelection])
  // Fixed layout (drag to resize) once every visible column has a width — measured or remembered. Until then
  // the table lays out naturally, which is exactly what gets measured.
  const fixedLayout = resizableColumns && visibleIds.every((id) => columnSizing[id] !== undefined)
  React.useLayoutEffect(() => {
    // Only from REAL rows: an empty, failed or loading table lays out on its headers alone, and those widths
    // would lock in and clip the data that arrives next (a screen renders empty, not yet loading, before its
    // first fetch). Until rows exist the table keeps its natural layout.
    if (!resizableColumns || loading || error || rows.length === 0 || fixedLayout) return
    const missing: ColumnSizingState = {}
    for (const id of visibleIds) {
      if (columnSizing[id] !== undefined) continue
      const w = headRefs.current.get(id)?.getBoundingClientRect().width ?? 0
      // Headers are often shorter than the body ("Created" vs "2025.06.12"). Honour size/minSize so nowrap
      // columns are not locked narrower than their content and forced to wrap.
      const def = table.getColumn(id)?.columnDef
      const floor = Math.max(def?.minSize ?? 60, typeof def?.size === "number" ? def.size : 0)
      if (w <= 0) {
        // Not laid out yet (hidden container, e.g. a tab). Seed from the column def size so
        // fixedLayout activates immediately — horizontal scroll works; re-measured on Reset Layout.
        missing[id] = floor || 150
        continue
      }
      missing[id] = Math.max(Math.round(w), floor)
      naturalWidths.current.set(id, missing[id])
    }
    table.setColumnSizing((old) => ({ ...old, ...missing }))
  })
  const narrowCol = (id: string) => (id === SELECT_COLUMN_ID || id === EXPAND_COLUMN_ID || id === DRAG_COLUMN_ID) && "w-10"

  // ── Row reorder ────────────────────────────────────────────────────────────
  const dragSurface = `rows-${React.useId()}`
  const allIds = React.useMemo(() => data.map((r, i) => (getRowId ? getRowId(r, i) : String(i))), [data, getRowId])
  const canDrag = !!rowReorder && sorting.length === 0 && !globalFilter
  const [announcement, setAnnouncement] = React.useState("")
  const refocusId = React.useRef<string | null>(null)
  const commitOrder = (order: string[], movedId: string) => {
    rowReorder?.onReorder(order)
    setAnnouncement(`Moved to position ${order.indexOf(movedId) + 1} of ${order.length}.`)
  }
  reorderLive.current = rowReorder ? {
    canDrag,
    pausedReason: "Clear sorting and search to reorder",
    position: (id) => [allIds.indexOf(id) + 1, allIds.length],
    move: (id, delta) => {
      const from = allIds.indexOf(id)
      const to = from + delta
      if (from < 0 || to < 0 || to >= allIds.length) return
      const order = [...allIds]
      order.splice(from, 1)
      order.splice(to, 0, id)
      refocusId.current = id // keep the grip focused as its row moves (and across a page boundary)
      // Follow the row onto the next / previous page when it crosses one.
      const page = Math.floor(to / pagination.pageSize)
      if (!server && page !== pagination.pageIndex) table.setPageIndex(page)
      commitOrder(order, id)
    },
  } : null
  React.useEffect(() => {
    const id = refocusId.current
    if (!id) return
    refocusId.current = null
    document.querySelector<HTMLElement>(`[data-row-grip][data-row-id="${CSS.escape(id)}"]`)?.focus()
  })
  // A pinned column stays at its edge while the rest scrolls sideways: row actions at the right by default
  // (otherwise on a wide table they are the first thing to fall off screen), and anything the viewer pins.
  // Offsets come from the columns' widths, so a column away from the very edge freezes once widths are known.
  const pinOffset = (c: Column<T, unknown>) => {
    const pos = c.getIsPinned()
    if (!pos) return undefined
    const offset = pos === "start" ? c.getStart("start") : c.getAfter("end")
    return fixedLayout || offset === 0 ? { pos, offset } : undefined
  }
  const pinStyle = (c: Column<T, unknown>): React.CSSProperties | undefined => {
    const p = pinOffset(c)
    return p && (p.pos === "start" ? { left: p.offset } : { right: p.offset })
  }
  const pinClass = (c: Column<T, unknown>) => {
    const p = pinOffset(c)
    return p && cn(
      // Opaque (it covers scrolled cells) yet painted exactly like the rest of its row, over the card colour: at
      // rest the row's tone (--row-bg); hovered / expanded / selected, the row's tint (--row-hover, published by
      // TableRow) REPLACES the tone, just as the row's own hover background replaces it for every other cell.
      "sticky z-[1] transition-colors [background:linear-gradient(var(--row-hover,var(--row-bg,transparent)),var(--row-hover,var(--row-bg,transparent))),var(--card)]",
      // A soft shadow on the side the content scrolls under, on the innermost pinned column only.
      p.pos === "start" && c.getIsLastColumn("start") && "shadow-[10px_0_10px_-10px_rgb(0_0_0/0.18)]",
      p.pos === "end" && c.getIsFirstColumn("end") && "shadow-[-10px_0_10px_-10px_rgb(0_0_0/0.18)]",
    )
  }
  const withWidth = (c: Column<T, unknown>, width?: number): React.CSSProperties | undefined => {
    const pin = pinStyle(c)
    return width === undefined && !pin ? undefined : { ...(width !== undefined ? { width } : {}), ...pin }
  }

  // ── Column reorder (drag a header sideways) ────────────────────────────────
  const colSurface = `cols-${React.useId()}`
  // Utility and pinned columns stay put; the rest move.
  const movableColumnIds = table.getCenterVisibleLeafColumns().map((c) => c.id).filter((id) => !utilityIds.includes(id))
  const canDragColumns = reorderableColumns && movableColumnIds.length > 1
  // A drop ends with a click on the header under the pointer; that click must not also sort the column.
  const swallowClick = React.useRef(false)
  const dropColumn = (order: string[]) => {
    const full = table.getAllLeafColumns().map((c) => c.id).filter((id) => !utilityIds.includes(id))
    setColumnOrder(mergeVisibleOrder(full, order))
  }
  /** Keyboard path for column reorder (Columns panel Move Left / Right) — same order model as header drag. */
  const moveColumnBy = (id: string, delta: -1 | 1) => {
    if (!canDragColumns) return
    const ids = [...movableColumnIds]
    const from = ids.indexOf(id)
    const to = from + delta
    if (from < 0 || to < 0 || to >= ids.length) return
    ids.splice(to, 0, ids.splice(from, 1)[0]!)
    dropColumn(ids)
    const col = table.getColumn(id)
    setAnnouncement(`Moved ${col ? columnLabel(col) : id} to position ${to + 1} of ${ids.length}.`)
  }

  // ── Grouping ───────────────────────────────────────────────────────────────
  const groupItems = canGroupColumns
    ? table.getAllLeafColumns()
        .filter((c) => c.getCanGroup() && !utilityIds.includes(c.id) && !isExportOnly(c.columnDef))
        .map((c) => ({ id: c.id, label: columnLabel(c), level: grouping.includes(c.id) ? grouping.indexOf(c.id) + 1 : null }))
    : []
  const groupRows = grouped ? table.getGroupedRowModel().flatRows.filter((r) => r.getIsGrouped()) : []
  const allGroupsExpanded = groupRows.length > 0 && groupRows.every((r) => r.getIsExpanded())
  /** Records under a group row, however deep it nests (the render model also holds group and expanded rows). */
  const leafCount = (r: Row<T>): number => (r.subRows.length ? r.subRows.reduce((n, s) => n + leafCount(s), 0) : 1)
  /** A group row's heading: fold toggle, the column, its value drawn by the column's own cell, and the count. */
  const groupHeading = (row: Row<T>) => {
    const column = row.groupingColumnId ? table.getColumn(row.groupingColumnId) : undefined
    const cell = row.getAllCells().find((c) => c.column.id === row.groupingColumnId)
    const label = column ? columnLabel(column) : ""
    const blank = row.groupingValue === undefined || row.groupingValue === null || row.groupingValue === ""
    const valueText = blank ? "Blank" : String(row.groupingValue)
    const n = leafCount(row)
    const open = row.getIsExpanded()
    return (
      // Nested groups step in; a depth is page geometry, so it is a computed inset rather than a class.
      <div className="flex min-w-0 flex-wrap items-center gap-2" style={row.depth ? { paddingInlineStart: `${row.depth * 1.5}rem` } : undefined}>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-expanded={open}
          aria-label={`${open ? "Collapse" : "Expand"} ${label}: ${valueText}, ${n} ${n === 1 ? "record" : "records"}`}
          onClick={() => row.toggleExpanded()}
        >
          <ChevronRight aria-hidden className={cn("transition-transform duration-(--duration-control) ease-move", open && "rotate-90")} />
        </Button>
        <span className="heading-case text-xs font-medium text-muted-foreground">{label}</span>
        <span className="min-w-0 font-medium">
          {blank || !cell ? <span className="text-muted-foreground">Blank</span> : flexRender(cell.column.columnDef.cell, cell.getContext())}
        </span>
        <Badge variant="neutral" className="tabular">{n} {n === 1 ? "record" : "records"}</Badge>
      </div>
    )
  }

  let body: React.ReactNode
  let rowsBody: ((sp?: SortableProps) => React.ReactNode) | null = null
  let renderOneRow: ((row: (typeof rows)[number], sp?: SortableProps, measureRef?: (el: HTMLTableRowElement | null) => void) => React.ReactNode) | null = null
  if (loading) {
    body = Array.from({ length: Math.min(pagination.pageSize, 5) }, (_, i) => (
      <TableRow key={i}>
        {table.getVisibleLeafColumns().map((c) => (
          <TableCell key={c.id} className={cellPad}>
            <Skeleton className="h-4 w-full max-w-40" />
          </TableCell>
        ))}
      </TableRow>
    ))
  } else if (error) {
    body = (
      <TableRow>
        <TableCell colSpan={visibleColumns} className="p-4">
          <div className={IN_VIEW}>
          <EmptyState
            variant="error"
            size="sm"
            title="Couldn't load this table"
            description={error}
            action={onRetry && <Button size="sm" variant="outline" onClick={onRetry}>Retry</Button>}
          />
          </div>
        </TableCell>
      </TableRow>
    )
  } else if (rows.length === 0) {
    body = (
      <TableRow>
        <TableCell colSpan={visibleColumns} className="p-4">
          <div className={IN_VIEW}>
          {globalFilter ? (
            <EmptyState
              variant="no-match"
              size="sm"
              title={`Nothing matches “${globalFilter}”`}
              description="Check the spelling or search for something else."
              action={<Button size="sm" variant="outline" onClick={() => { setSearchInput(""); setGlobalFilter("") }}>Clear search</Button>}
            />
          ) : (
            empty ?? <EmptyState size="sm" title="Nothing here yet" />
          )}
          </div>
        </TableCell>
      </TableRow>
    )
  } else {
    renderOneRow = (row, sp, measureRef) => {
      if (row.getIsGrouped()) {
        return (
          <TableRow key={row.id} ref={measureRef} data-slot="data-table-group" className="bg-muted/40 hover:bg-muted/60">
            <TableCell colSpan={visibleColumns} className={cn(cellPad, "px-2")}>{groupHeading(row)}</TableCell>
          </TableRow>
        )
      }
      const tone = effectiveRowTone?.(row.original)
      // The engine's wiring for this row: drag starts only on the grip, so text stays selectable and
      // controls keep their clicks. Its touch-action style merges with the tone style.
      const { style: dragStyle, ...drag } = (sp?.itemProps(row.id, ROWS_CONTAINER, { handle: "[data-row-grip]", disabled: !canDrag }) ?? {}) as { style?: React.CSSProperties }
      return (
        <React.Fragment key={row.id}>
          <TableRow
            {...drag}
            ref={measureRef}
            data-state={row.getIsSelected() ? "selected" : undefined}
            data-tone={tone ? "" : undefined}
            style={tone || dragStyle ? { ...dragStyle, ...(tone ? toneStyle(tone) : {}) } : undefined}
            // A soft tint and a 3px edge in the row's tone: the state reads at a glance, the text stays readable.
            className={cn(
              tone && "[--row-bg:color-mix(in_oklch,var(--tone)_14%,transparent)] bg-(--row-bg) shadow-[inset_3px_0_0_var(--tone)] hover:[--row-bg:color-mix(in_oklch,var(--tone)_22%,transparent)] dark:[--row-bg:color-mix(in_oklch,var(--tone)_18%,transparent)] dark:hover:[--row-bg:color-mix(in_oklch,var(--tone)_26%,transparent)]",
              onRowClick && "cursor-pointer outline-none focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset",
            )}
            tabIndex={onRowClick ? 0 : undefined}
            aria-label={onRowClick ? (rowLabel?.(row.original) ?? `Open row ${row.index + 1}`) : undefined}
            onClick={onRowClick ? (e) => { if (!fromControl(e.target)) onRowClick(row.original) } : undefined}
            onKeyDown={onRowClick ? (e) => {
              if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
                e.preventDefault()
                onRowClick(row.original)
              }
            } : undefined}
          >
            {row.getVisibleCells().map((cell) => (
              <TableCell
                key={cell.id}
                style={withWidth(cell.column, fixedLayout ? cell.column.getSize() : undefined)}
                // Once widths are fixed, text that no longer fits WRAPS — never "…". Widths are measured from the first
                // rows shown, so later, longer data ("office → station") used to be cut off: hidden content.
                // Columns that opt out (`meta.wrap: false`) stay on one line (dates, IDs, counts).
                className={cn(
                  cellPad,
                  narrowCol(cell.column.id),
                  pinClass(cell.column),
                  columnAlignClass(metaOf(cell.column)),
                  fixedLayout && (metaOf(cell.column)?.wrap === false
                    ? "whitespace-nowrap"
                    : "whitespace-normal break-words"),
                )}
              >
                {/* In a grouped column the value is in the group's heading; repeating it on every row is noise. */}
                {cell.getIsPlaceholder() ? null : flexRender(cell.column.columnDef.cell, cell.getContext())}
              </TableCell>
            ))}
          </TableRow>
          {renderDetail && row.getIsExpanded() && (
            <TableRow data-slot="data-table-detail" className="bg-muted/30 hover:bg-muted/30">
              <TableCell colSpan={visibleColumns} className="p-4 whitespace-normal">
                {renderDetail(row.original)}
              </TableCell>
            </TableRow>
          )}
        </React.Fragment>
      )
    }
    rowsBody = (sp) => rows.map((row) => renderOneRow!(row, sp))
  }

  const virtualItems = useVirtualRows ? rowVirtualizer.getVirtualItems() : []
  const padTop = virtualItems.length ? virtualItems[0]!.start : 0
  const padBottom = virtualItems.length
    ? rowVirtualizer.getTotalSize() - virtualItems[virtualItems.length - 1]!.end
    : 0

  // Full screen with totals: a spacer row after the last row fills the height the rows leave, so the
  // TOTAL row sits at the bottom of the frame on a short page too, not halfway up the screen. (On a
  // long page it is 0 and the sticky footer keeps the totals in view.) Measured, because a table
  // hands spare height to every row rather than to one.
  const frameRef = React.useRef<HTMLDivElement>(null)
  const tableRef = React.useRef<HTMLTableElement>(null)
  const footerFillRef = React.useRef<number>(0)
  const [footerFill, setFooterFill] = React.useState<number>(0)
  const pinFooter = fullscreen && hasFooter
  React.useLayoutEffect(() => {
    const scroller = useVirtualRows ? scrollRef.current : frameRef.current
    const tableEl = tableRef.current
    if (!pinFooter || !scroller || !tableEl) {
      footerFillRef.current = 0
      setFooterFill(0)
      return
    }
    const measure = () => {
      const natural = tableEl.offsetHeight - footerFillRef.current
      const next = Math.max(0, Math.floor(scroller.clientHeight - natural))
      if (next === footerFillRef.current) return
      footerFillRef.current = next
      setFooterFill(next)
    }
    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(scroller)
    observer.observe(tableEl)
    return () => observer.disconnect()
  }, [pinFooter, useVirtualRows])

  /** The frame, inside the row-drag surface when rows reorder. `cp`: the column-drag surface's props. */
  const framed = (cp?: SortableProps) =>
    rowReorder ? (
      <SortableProvider
        surface={dragSurface}
        axis="y"
        // The rows ON SCREEN (this page, displayed order): the engine pairs them with the DOM at drop time.
        itemsByContainer={{ [ROWS_CONTAINER]: rows.map((r) => r.id) }}
        onDrop={(d) => {
          if (d.unchanged) return
          commitOrder(mergeVisibleOrder(allIds, d.order), d.id)
        }}
      >
        {(sp) => renderFrame(sp, cp)}
      </SortableProvider>
    ) : (
      renderFrame(undefined, cp)
    )

  const renderFrame = (sp?: SortableProps, cp?: SortableProps) => {
    const tableNode = (
        <Table
          ref={tableRef}
          // Fixed: columns take their widths and the table still fills its frame (extra space is shared out).
          style={fixedLayout ? { width: table.getTotalSize(), minWidth: `max(${minWidth}px, 100%)` } : { minWidth }}
          className={cn(fixedLayout && "table-fixed")}
          containerClassName="overflow-visible"
          aria-busy={loading || undefined}
        >
          <TableCaption className="sr-only">{caption}</TableCaption>
          <TableHeader className="sticky top-0 z-10 bg-card">
            {table.getHeaderGroups().map((hg) => (
              <TableRow
                key={hg.id}
                {...(cp?.listProps(COLS_CONTAINER, !canDragColumns) ?? {})}
                onClickCapture={(e) => {
                  if (!swallowClick.current) return
                  swallowClick.current = false
                  e.stopPropagation()
                  e.preventDefault()
                }}
              >
                {hg.headers.map((h) => {
                  const dir = h.column.getIsSorted()
                  const movable = !!cp && canDragColumns && movableColumnIds.includes(h.column.id)
                  return (
                    <TableHead
                      key={h.id}
                      ref={(el) => {
                        if (el) headRefs.current.set(h.column.id, el)
                        else headRefs.current.delete(h.column.id)
                      }}
                      {...(movable ? cp!.itemProps(h.column.id, COLS_CONTAINER, { handle: COL_HANDLE, exclude: "[role=separator]" }) : {})}
                      data-col-handle={movable ? "" : undefined}
                      style={{ ...(movable ? { touchAction: "none" } : {}), ...withWidth(h.column, fixedLayout ? h.getSize() : undefined) }}
                      aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : h.column.getCanSort() ? "none" : undefined}
                      // `sticky` LAST: it also anchors the resize handle, and a later `relative` silently un-froze the header.
                      className={cn(
                        narrowCol(h.column.id),
                        fixedLayout && "relative",
                        movable && "cursor-grab active:cursor-grabbing",
                        pinClass(h.column),
                        // Above the resize handles (z-2) of the columns scrolling beneath it.
                        h.column.getIsPinned() && "z-[3]",
                        columnAlignClass(metaOf(h.column)),
                      )}
                    >
                      {h.isPlaceholder ? null : (
                        typeof h.column.columnDef.header === 'string' && h.column.getCanSort()
                          ? <SortableHeader column={h.column} title={h.column.columnDef.header} />
                          : flexRender(h.column.columnDef.header, h.getContext())
                      )}
                      {fixedLayout && h.column.getCanResize() && !narrowCol(h.column.id) && (
                        <ResizeHandle
                          header={h}
                          naturalWidth={naturalWidths.current.get(h.column.id)}
                          label={columnLabel(h.column)}
                        />
                      )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
            {showFilters && canFilterColumns && (
              <TableRow className="hover:bg-transparent">
                {/* Cells, not headers: they hold inputs (an empty <th> is an a11y error for columns with no filter). */}
                {table.getVisibleLeafColumns().map((c) => {
                  const label = columnLabel(c)
                  const comboOptions = facetOptionsOf(metaOf(c)) ?? facets.find((f) => f.columnId === c.id)?.options ?? null
                  return (
                    <TableCell key={c.id} style={pinStyle(c)} className={cn("px-3 py-1.5", narrowCol(c.id), pinClass(c))}>
                      {c.getCanFilter() ? (
                        comboOptions ? (
                          <ColumnFilterCombobox
                            options={comboOptions}
                            filterValue={c.getFilterValue()}
                            onChange={(next) => {
                              c.setFilterValue(next)
                              table.setPageIndex(0)
                            }}
                            ariaLabel={`Filter ${label}`}
                          />
                        ) : (
                          <DebouncedFilterInput
                            value={String(c.getFilterValue() ?? "")}
                            onChange={(v) => c.setFilterValue(v)}
                            onPageReset={() => table.setPageIndex(0)}
                            ariaLabel={`Filter ${label}`}
                          />
                        )
                      ) : null}
                    </TableCell>
                  )
                })}
              </TableRow>
            )}
          </TableHeader>
          <TableBody {...(sp?.listProps(ROWS_CONTAINER, !canDrag) ?? {})}>
            {body ?? (useVirtualRows && renderOneRow && virtualItems.length > 0 ? (
              <>
                {padTop > 0 ? (
                  <tr aria-hidden="true">
                    <td colSpan={visibleColumns} style={{ height: padTop, padding: 0, border: 0 }} />
                  </tr>
                ) : null}
                {virtualItems.map((v) => {
                  const row = rows[v.index]
                  if (!row) return null
                  return renderOneRow(row, sp, (el) => {
                    if (!el) return
                    el.dataset.index = String(v.index)
                    rowVirtualizer.measureElement(el)
                  })
                })}
                {padBottom > 0 ? (
                  <tr aria-hidden="true">
                    <td colSpan={visibleColumns} style={{ height: padBottom, padding: 0, border: 0 }} />
                  </tr>
                ) : null}
              </>
            ) : (
              rowsBody?.(sp)
            ))}
            {footerFill > 0 && rows.length > 0 && (
              <tr aria-hidden="true" data-slot="data-table-footer-fill">
                <td colSpan={visibleColumns} style={{ height: footerFill, padding: 0, border: 0 }} />
              </tr>
            )}
          </TableBody>
          {hasFooter && rows.length > 0 && !loading && !error && (
            // The frozen cell paints `--row-bg` over the card colour; give the footer its own (TableFooter's
            // `bg-muted/50`), or the pinned TOTAL cell shows as a white patch in a grey row.
            // Sticky at the bottom of the scroll area, like the header at the top: the totals stay in view
            // while the rows scroll. The card colour underneath keeps rows from showing through the tint.
            <TableFooter className="sticky bottom-0 z-10 bg-card [--row-bg:color-mix(in_oklab,var(--muted)_50%,transparent)]">
              {table.getFooterGroups().map((fg) => (
                <TableRow key={fg.id} className="bg-muted/50">
                  {fg.headers.map((h) => (
                    <TableCell
                      key={h.id}
                      style={pinStyle(h.column)}
                      className={cn(cellPad, "font-semibold", narrowCol(h.column.id), pinClass(h.column), columnAlignClass(metaOf(h.column)))}
                    >
                      {h.isPlaceholder ? null : flexRender(h.column.columnDef.footer, h.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableFooter>
          )}
        </Table>
    )
    return (
      <Card
        ref={frameRef}
        variant="panel"
        className={cn(
          "gap-0 py-0",
          // Virtual scroll: fixed-height inner container owns both axes.
          // Normal scroll: the Card is the horizontal scroll container (Table's inner div is overflow-visible).
          useVirtualRows ? "overflow-hidden" : "overflow-x-auto",
          // Full screen: fill the height left and scroll inside, so the header stays in view.
          fullscreen && "min-h-0 flex-1",
          fullscreen && !useVirtualRows && "overflow-auto",
          // With cards, the table frame steps aside on narrow widths (loading / empty / error still show here).
          renderCard && !loading && !error && rows.length > 0 && "@max-[640px]/data-table:hidden",
        )}
      >
        {useVirtualRows ? (
          <div
            ref={scrollRef}
            className={cn("overflow-auto", fullscreen && "min-h-0 flex-1")}
            style={{ maxHeight: fullscreen ? undefined : virtualMaxHeight }}
            data-slot="data-table-virtual-scroll"
          >
            {tableNode}
          </div>
        ) : (
          tableNode
        )}
      </Card>
    )
  }

  return (
    <div
      data-slot="data-table"
      data-fullscreen={fullscreen ? "" : undefined}
      className={cn(
        // The table owns the space above it (the same step as between its own parts), so a screen never has to.
        "@container/data-table space-y-3 not-first:mt-3",
        // Above the page, below popovers (kit layer tokens), so menus and selects still open over it.
        // A column, so the table frame takes every pixel the toolbar and paging leave.
        fullscreen && "fixed inset-0 z-(--z-modal) m-0! flex flex-col overflow-auto bg-background p-4 sm:p-6",
      )}
    >
      {fullscreen && (
        // Out of the page, the table loses the heading above it: name it here.
        <h2 data-slot="data-table-title" className="heading-case text-base font-semibold">{caption}</h2>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {selected.length > 0 && selectionActions ? (
          <div
            role="region"
            // Named after the table: two tables on one page must not expose two identical landmarks.
            aria-label={`Selection in ${caption}`}
            className="flex flex-1 flex-wrap items-center gap-2 rounded-xl bg-accent px-3 py-1.5 text-accent-foreground"
          >
            <span className="text-sm font-medium" aria-live="polite">
              {selected.length} selected
            </span>
            <div className="flex flex-wrap items-center gap-2">{selectionActions(selected, () => table.resetRowSelection(), toolbarContext)}</div>
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => table.resetRowSelection()}>
              Clear selection
            </Button>
          </div>
        ) : (
          <>
            <div className={cn("flex min-w-32 flex-1 flex-wrap items-center gap-2", searchAction ? "basis-full" : "sm:flex-none")}>
              <div className={searchAction ? "flex w-full items-center gap-2" : "contents"}>
                {searchable && (
                  <InputGroup className={searchAction ? "min-w-0 flex-1" : "w-full sm:w-72"}>
                    <InputGroupAddon>
                      <Search aria-hidden />
                    </InputGroupAddon>
                    <InputGroupInput
                      aria-label={searchPlaceholder}
                      placeholder={searchPlaceholder}
                      value={searchInput}
                      onChange={(e) => {
                        setSearchInput(e.target.value)
                        table.setPageIndex(0)
                      }}
                    />
                  </InputGroup>
                )}
                {searchAction}
              </div>
              {typeof filters === "function" ? filters(toolbarContext) : filters}
            </div>
            {/* Wraps (right-aligned) on a phone, where exports + the tool group are wider than the screen. */}
            <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
              {typeof toolbar === "function" ? toolbar(toolbarContext) : toolbar}
              {/* The table's tools, one joined group (ButtonGroup story): what the old table's icon strip had —
                  column filters, density, columns, reset layout, full screen. A tool is tinted only while ON. */}
              {tools && (
              <ButtonGroup aria-label="Table tools">
                {canFilterColumns && (
                  <ToolButton
                    label={showFilters ? "Hide column filters" : "Show column filters"}
                    active={showFilters || activeColumnFilters > 0}
                    pressed={showFilters}
                    count={activeColumnFilters}
                    onClick={() => setShowFilters((v) => !v)}
                  >
                    <ListFilter aria-hidden />
                  </ToolButton>
                )}
                {groupItems.length > 0 && (
                  <GroupingPanel
                    items={groupItems}
                    onToggle={(id, on) => {
                      setGrouping((g) => (on ? [...g.filter((x) => x !== id), id] : g.filter((x) => x !== id)))
                      table.setPageIndex(0)
                    }}
                    onClear={() => setGrouping([])}
                    allExpanded={allGroupsExpanded}
                    // Groups only: a leaf row's detail panel is its own choice, not part of folding the groups.
                    onExpandAll={(open) =>
                      table.setExpanded(open ? Object.fromEntries(groupRows.map((r) => [r.id, true])) : {})
                    }
                  />
                )}
                <ToolButton
                  label={density === "compact" ? "Comfortable rows" : "Compact rows"}
                  active={density === "compact"}
                  pressed={density === "compact"}
                  onClick={() => setDensity((d) => (d === "compact" ? "comfortable" : "compact"))}
                >
                  <Rows3 aria-hidden />
                </ToolButton>
                {hideable.length > 0 && (
                  <ColumnsPanel
                    items={hideable.map((c) => {
                      const moveAt = movableColumnIds.indexOf(c.id)
                      return {
                        id: c.id,
                        label: columnLabel(c),
                        visible: c.getIsVisible(),
                        pin: pins.start.includes(c.id) ? "start" : pins.end.includes(c.id) ? "end" : false,
                        canMoveLeft: canDragColumns && moveAt > 0,
                        canMoveRight: canDragColumns && moveAt >= 0 && moveAt < movableColumnIds.length - 1,
                      }
                    })}
                    onToggle={(id, on) => table.getColumn(id)?.toggleVisibility(on)}
                    onShowAll={() => setAllVisible(true)}
                    onHideAll={() => setAllVisible(false)}
                    onPin={pinColumn}
                    onMove={canDragColumns ? moveColumnBy : undefined}
                    pinnable={pinnableColumns}
                    reorderable={reorderableColumns}
                  />
                )}
                <ToolButton label="Reset layout" onClick={resetLayout}>
                  <RotateCcw aria-hidden />
                </ToolButton>
                <ToolButton
                  label={fullscreen ? "Exit full screen" : "Full screen"}
                  active={fullscreen}
                  pressed={fullscreen}
                  onClick={() => setFullscreen((v) => !v)}
                >
                  {fullscreen ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
                </ToolButton>
              </ButtonGroup>
              )}
            </div>
          </>
        )}
      </div>

      {facets.length > 0 && selected.length === 0 && (
        <DataTableFacets facets={facets} table={table} />
      )}
      {selected.length === 0 && (
        <DataTableActiveFilters
          table={table}
          searchLabel={searchPlaceholder}
          totalUnfiltered={server ? undefined : data.length}
          filteredCount={records}
        />
      )}

      {renderCard && !loading && !error && rows.length > 0 && (
        <ul data-slot="data-table-cards" aria-label={caption} className="hidden gap-3 @max-[640px]/data-table:grid">
          {rows.map((row) =>
            row.getIsGrouped() ? (
              <li key={row.id} data-slot="data-table-card-group" className="rounded-xl bg-muted/40 px-2 py-1.5">
                {groupHeading(row)}
              </li>
            ) : (
              <li key={row.id} data-slot="data-table-card-item">{renderCard(row.original)}</li>
            ),
          )}
        </ul>
      )}

      {reorderableColumns ? (
        // Columns: one surface per table, sideways. The engine moves the header AND that column's body cells.
        <SortableProvider
          surface={colSurface}
          axis="x"
          itemsByContainer={{ [COLS_CONTAINER]: movableColumnIds }}
          onDrop={(d) => {
            swallowClick.current = true
            window.setTimeout(() => { swallowClick.current = false }, 0)
            if (!d.unchanged) dropColumn(d.order)
          }}
        >
          {(cp) => framed(cp)}
        </SortableProvider>
      ) : (
        framed()
      )}
      <p data-slot="data-table-announcer" aria-live="assertive" className="sr-only">{announcement}</p>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <p data-slot="data-table-range" aria-live="polite" className="tabular">
          {total === 0
            ? "No rows"
            : (() => {
                const base = `${from}–${to} of ${new Intl.NumberFormat(locale).format(total)}`
                const groupBit = grouped
                  ? ` · ${new Intl.NumberFormat(locale).format(records)} ${records === 1 ? "record" : "records"}`
                  : ""
                const sort = sorting[0]
                const sortCol = sort ? table.getColumn(sort.id) : undefined
                const sortBit = sort
                  ? ` · sorted by ${sortCol ? columnLabel(sortCol) : sort.id} ${sort.desc ? "↓" : "↑"}`
                  : ""
                return `${base}${groupBit}${sortBit}`
              })()}
        </p>
        <div className="flex items-center gap-2">
          <span id={rowsPerPageId}>Rows per page</span>
          <Select
            items={PAGE_SIZES.map((n) => ({ value: String(n), label: String(n) }))}
            value={String(pagination.pageSize)}
            onValueChange={(v) => table.setPageSize(Number(v))}
          >
            <SelectTrigger size="sm" aria-labelledby={rowsPerPageId} className="w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZES.map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Previous page"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
          >
            <ChevronLeft aria-hidden />
          </Button>
          {table.getPageCount() > 1 && (
            <Pagination className="mx-0 w-auto" aria-label={`${caption} pages`}>
              <PaginationContent>
                {pageList(pagination.pageIndex, table.getPageCount()).map((p, i) =>
                  p === "gap" ? (
                    <PaginationItem key={`gap-${i}`}>
                      <PaginationEllipsis />
                    </PaginationItem>
                  ) : (
                    <PaginationItem key={p}>
                      <Button
                        variant={p === pagination.pageIndex ? "outline" : "ghost"}
                        size="icon-sm"
                        aria-label={`Page ${p + 1}`}
                        aria-current={p === pagination.pageIndex ? "page" : undefined}
                        onClick={() => table.setPageIndex(p)}
                        className="tabular"
                      >
                        {p + 1}
                      </Button>
                    </PaginationItem>
                  ),
                )}
              </PaginationContent>
            </Pagination>
          )}
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Next page"
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </div>
    </div>
  )
}
