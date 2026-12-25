import * as React from "react"
import { flexRender, type ColumnFiltersState, type PaginationState, type SortingState } from "@tanstack/react-table"
import { ChevronLeft, ChevronRight, ListFilter, Maximize2, Minimize2, RotateCcw, Rows3, Search } from "lucide-react"
import { useLocale } from "react-aria-components"

import Button from "@/components/common/button/Button"
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants"
import IconButton from "@/components/common/button/IconButton"
import { ButtonGroup } from "@/ds/ui/button-group"
import { Card } from "@/ds/ui/card"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/ds/ui/input-group"
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem } from "@/ds/ui/pagination"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ds/ui/select"
import { Table, TableCaption, TableCell, TableFooter, TableRow } from "@/ds/ui/table"
import { DataTableBody, GroupHeading, ROWS_CONTAINER } from "./data-table-body"
import { ColumnsPanel } from "./data-table-columns"
import { DataTableActiveFilters, DataTableFacets } from "./data-table-facets"
import { GroupingPanel } from "./data-table-grouping"
import { COLUMNS_CONTAINER, DataTableHeader } from "./data-table-header"
import { ToolButton } from "./tool-button"

import { useDataTable, type DataTableController } from "@/ds/hooks/use-data-table"
import { SortableProvider, type SortableProps } from "@/ds/lib/sortable"
import type { Tone } from "@/ds/lib/tone"
import { cn } from "@/ds/lib/utils"
import { colDefMeta, columnAlignClass, columnLabel, isExportOnly, type ColumnDef, type Row, type RowData } from "./data-table-features"

export type { FacetMeta } from "./data-table-facets"
export type { ColumnDef, DataTableColumnMeta, RowData } from "./data-table-features"
export { colDefId, colDefMeta, columnAlignClass, columnHAlign, columnLabel, isExportOnly } from "./data-table-features"
export { SortableHeader } from "./data-table-header"

/** What a toolbar control (Export, a bulk menu) needs to act on exactly what the table is showing. */
export type DataTableToolbarContext<T> = {
  /** Rows after search and filters, in the order shown, all pages. */
  rows: T[]
  /** Ticked rows (empty without `selectable`). */
  selected: T[]
  /** Columns currently shown, by id, left to right — an export should leave out what the user hid. */
  visibleColumnIds: string[]
}

export interface DataTableProps<T extends RowData> {
  /** Names the table for assistive tech (rendered visually hidden). */
  caption: string
  columns: ColumnDef<T>[]
  data: T[]
  getRowId?: (row: T, index: number) => string
  searchPlaceholder?: string
  /** `false` when the page already has a search box for these rows: one search per list, never two. */
  searchable?: boolean
  /** A checkbox on every row. */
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
  /** Server sort: pass with `rowCount` and `onSortingChange`. */
  sorting?: SortingState
  onSortingChange?: (next: SortingState) => void
  /** Server search: pass with `rowCount` and `onGlobalFilterChange`. */
  globalFilter?: string
  onGlobalFilterChange?: (next: string) => void
  /**
   * Per-column TEXT filters (MaterialTable filter row). Normally off while `rowCount` is set (one page would
   * mislead). Pass `onColumnFiltersChange` to keep the filter UI on a server-paged table — the parent can then
   * load every matching row and clear `rowCount` (Leads hydrate pattern).
   */
  columnFilters?: ColumnFiltersState
  onColumnFiltersChange?: (next: ColumnFiltersState) => void
  /** The table keeps at least this width (px, default 720); narrower screens scroll the table, not the page. */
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
  /**
   * Mounts only the rows in view, for long pages: pair it with a larger `initialPageSize` or server paging.
   * Ignored with `rowReorder`, because positioned rows fight the drag engine.
   */
  virtualized?: boolean
  /** Height of the scrolling body when `virtualized` (default 70vh). */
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
  /** `false` drops the icon tools (filters, grouping, density, columns, reset, full screen) for a quieter table. */
  tools?: boolean
  /**
   * Open the per-column filter row on first render. Off by default: the viewer opens it from the table tools.
   * Remembered per viewer when `stateKey` is set.
   */
  initialFiltersOpen?: boolean
  /** Vertical alignment of body cells. `top` keeps short cells level with the first line of tall ones. */
  cellAlign?: "top" | "middle"
}

interface DataTablePartProps<T extends RowData> {
  dataTable: DataTableController<T>
}

/** Column filters, grouping, density, columns, reset and full screen: one joined group, each tinted only while ON. */
function DataTableTools<T extends RowData>({ dataTable }: DataTablePartProps<T>) {
  const { table, showFilters, density, fullscreen, movableColumnIds, canDragColumns } = dataTable
  const activeColumnFilters = dataTable.columnFilters.length
  const compact = density === "compact"
  // In the table's CURRENT order (the panel lists what you see, left to right); export-only columns never show.
  const hideable = table.getAllLeafColumns().filter((c) => c.getCanHide() && !isExportOnly(c.columnDef))
  const setAllVisible = (on: boolean) =>
    // Hide All keeps the first column (the record's name): a table of no columns has nothing to show.
    table.setColumnVisibility((v) => ({ ...v, ...Object.fromEntries(hideable.map((c, i) => [c.id, on || i === 0])) }))

  return (
    <ButtonGroup aria-label="Table tools">
      {dataTable.canFilterColumns && (
        <ToolButton
          label={showFilters ? "Hide column filters" : "Show column filters"}
          active={showFilters || activeColumnFilters > 0}
          pressed={showFilters}
          count={activeColumnFilters}
          onClick={() => dataTable.setShowFilters((v) => !v)}
        >
          <ListFilter aria-hidden />
        </ToolButton>
      )}
      {dataTable.groupItems.length > 0 && (
        <GroupingPanel
          items={dataTable.groupItems}
          onToggle={(id, on) => {
            table.setGrouping((g) => (on ? [...g.filter((x) => x !== id), id] : g.filter((x) => x !== id)))
            table.setPageIndex(0)
          }}
          onClear={() => table.setGrouping([])}
          allExpanded={dataTable.allGroupsExpanded}
          onExpandAll={dataTable.expandAllGroups}
        />
      )}
      <ToolButton
        label={compact ? "Comfortable rows" : "Compact rows"}
        active={compact}
        pressed={compact}
        onClick={() => dataTable.setDensity(compact ? "comfortable" : "compact")}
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
              pin: dataTable.pinOf(c.id),
              canMoveLeft: canDragColumns && moveAt > 0,
              canMoveRight: canDragColumns && moveAt >= 0 && moveAt < movableColumnIds.length - 1,
            }
          })}
          onToggle={(id, on) => table.getColumn(id)?.toggleVisibility(on)}
          onShowAll={() => setAllVisible(true)}
          onHideAll={() => setAllVisible(false)}
          onPin={dataTable.pinColumn}
          onMove={canDragColumns ? dataTable.moveColumnBy : undefined}
          pinnable={dataTable.pinnableColumns}
          reorderable={dataTable.reorderableColumns}
        />
      )}
      <ToolButton label="Reset layout" onClick={dataTable.resetLayout}>
        <RotateCcw aria-hidden />
      </ToolButton>
      <ToolButton
        label={fullscreen ? "Exit full screen" : "Full screen"}
        active={fullscreen}
        pressed={fullscreen}
        onClick={() => dataTable.setFullscreen((v) => !v)}
      >
        {fullscreen ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
      </ToolButton>
    </ButtonGroup>
  )
}

interface DataTableToolbarProps<T extends RowData>
  extends DataTablePartProps<T>, Pick<DataTableProps<T>, "caption" | "searchPlaceholder" | "searchable" | "filters" | "toolbar" | "tools" | "selectionActions"> {}

/** Search, quick filters, the screen's own actions and the table tools; the bulk actions while rows are ticked. */
function DataTableToolbar<T extends RowData>({
  dataTable,
  caption,
  searchPlaceholder,
  searchable,
  filters,
  toolbar,
  tools,
  selectionActions,
}: DataTableToolbarProps<T>) {
  const { table, selected, toolbarContext } = dataTable
  if (selected.length > 0 && selectionActions) {
    const clear = () => table.resetRowSelection()
    return (
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="region"
          // Named after the table: two tables on one page must not expose two identical landmarks.
          aria-label={`Selection in ${caption}`}
          className="flex flex-1 flex-wrap items-center gap-2 rounded-xl bg-accent px-3 py-1.5 text-accent-foreground"
        >
          <span className="text-sm font-medium" aria-live="polite">
            {selected.length} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">{selectionActions(selected, clear, toolbarContext)}</div>
          <Button size={ButtonSize.SM} variant={ButtonVariant.GHOST} className="ml-auto" onClick={clear}>
            Clear selection
          </Button>
        </div>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex min-w-32 flex-1 flex-wrap items-center gap-2 sm:flex-none">
        {searchable && (
          <InputGroup className="w-full sm:w-72">
            <InputGroupAddon>
              <Search aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              aria-label={searchPlaceholder}
              placeholder={searchPlaceholder}
              value={dataTable.searchInput}
              onChange={(e) => {
                dataTable.setSearchInput(e.target.value)
                table.setPageIndex(0)
              }}
            />
          </InputGroup>
        )}
        {typeof filters === "function" ? filters(toolbarContext) : filters}
      </div>
      {/* Wraps (right-aligned) on a phone, where exports + the tool group are wider than the screen. */}
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        {typeof toolbar === "function" ? toolbar(toolbarContext) : toolbar}
        {tools && <DataTableTools dataTable={dataTable} />}
      </div>
    </div>
  )
}

/** The totals row: columns that declare a `footer`. */
function DataTableTotals<T extends RowData>({ dataTable }: DataTablePartProps<T>) {
  const { table, cellPad, pinStyle, columnClass } = dataTable
  return (
    // The footer tint as a variable too: a pinned cell paints itself, and without it shows as a white patch.
    <TableFooter className="[--row-bg:color-mix(in_oklab,var(--muted)_50%,transparent)]">
      {table.getFooterGroups().map((group) => (
        <TableRow key={group.id}>
          {group.headers.map((h) => (
            <TableCell
              key={h.id}
              style={pinStyle(h.column)}
              className={cn(cellPad, "font-semibold", columnClass(h.column), columnAlignClass(colDefMeta(h.column.columnDef)))}
            >
              {h.isPlaceholder ? null : flexRender(h.column.columnDef.footer, h.getContext())}
            </TableCell>
          ))}
        </TableRow>
      ))}
    </TableFooter>
  )
}

const PAGE_SIZES = [10, 25, 50, 100].map((n) => ({ value: String(n), label: String(n) }))

/** Page numbers with gaps: 1 … 4 5 6 … 20 — first, last, and the current page's neighbours. */
function pageList(current: number, count: number): Array<number | "gap"> {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i)
  const keep = [...new Set([0, current - 1, current, current + 1, count - 1])].filter((i) => i >= 0 && i < count)
  return keep.flatMap((page, i) => (i > 0 && page - keep[i - 1] > 1 ? ["gap" as const, page] : [page]))
}

interface DataTablePaginationProps<T extends RowData> extends DataTablePartProps<T> {
  caption: string
}

/** The footer line: which rows are on screen and how they are sorted, rows per page, and the pages. */
function DataTablePagination<T extends RowData>({ dataTable, caption }: DataTablePaginationProps<T>) {
  const { table, pagination, sorting, grouped, records, rowCount } = dataTable
  const { pageIndex, pageSize } = pagination
  // The kit's locale (KitProvider): the same digit grouping as every other number.
  const { locale } = useLocale()
  // Unique per table: several tables share a page, so a fixed id would collide.
  const rowsPerPageId = React.useId()
  const format = (n: number) => new Intl.NumberFormat(locale).format(n)

  // Grouped, the pages count the group rows too: the range reads the lines on screen and says how many records they hold.
  const total = rowCount ?? (grouped ? table.getPrePaginatedRowModel().rows.length : records)
  const sort = sorting[0]
  const sortColumn = sort && table.getColumn(sort.id)
  const range = [
    `${pageIndex * pageSize + 1}–${Math.min(total, (pageIndex + 1) * pageSize)} of ${format(total)}`,
    grouped && `${format(records)} ${records === 1 ? "record" : "records"}`,
    sort && `sorted by ${sortColumn ? columnLabel(sortColumn) : sort.id} ${sort.desc ? "↓" : "↑"}`,
  ].filter(Boolean).join(" · ")

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
      <p data-slot="data-table-range" aria-live="polite" className="tabular">
        {total === 0 ? "No rows" : range}
      </p>
      <div className="flex items-center gap-2">
        <span id={rowsPerPageId}>Rows per page</span>
        <Select items={PAGE_SIZES} value={String(pageSize)} onValueChange={(v) => table.setPageSize(Number(v))}>
          <SelectTrigger size="sm" aria-labelledby={rowsPerPageId} className="w-20">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZES.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <IconButton
          variant={ButtonVariant.OUTLINE}
          size={ButtonSize.SM}
          label="Previous page"
          tooltip
          icon={<ChevronLeft aria-hidden />}
          disabled={!table.getCanPreviousPage()}
          onClick={() => table.previousPage()}
        />
        {table.getPageCount() > 1 && (
          <Pagination className="mx-0 w-auto" aria-label={`${caption} pages`}>
            <PaginationContent>
              {pageList(pageIndex, table.getPageCount()).map((page, i) =>
                page === "gap" ? (
                  <PaginationItem key={`gap-${i}`}>
                    <PaginationEllipsis />
                  </PaginationItem>
                ) : (
                  <PaginationItem key={page}>
                    <IconButton
                      variant={page === pageIndex ? ButtonVariant.OUTLINE : ButtonVariant.GHOST}
                      size={ButtonSize.SM}
                      label={`Page ${page + 1}`}
                      icon={page + 1}
                      aria-current={page === pageIndex ? "page" : undefined}
                      onClick={() => table.setPageIndex(page)}
                      className="tabular"
                    />
                  </PaginationItem>
                ),
              )}
            </PaginationContent>
          </Pagination>
        )}
        <IconButton
          variant={ButtonVariant.OUTLINE}
          size={ButtonSize.SM}
          label="Next page"
          tooltip
          icon={<ChevronRight aria-hidden />}
          disabled={!table.getCanNextPage()}
          onClick={() => table.nextPage()}
        />
      </div>
    </div>
  )
}

/**
 * The one data table: TanStack Table drawn in kit components. Sorting, search, column filters, grouping, paging,
 * row selection with bulk actions, column show / hide / resize / reorder / pin, density, full screen, and loading /
 * empty / error states. It scrolls sideways inside its own frame, never the page.
 *
 * Client-side by default. For server paging pass `rowCount`, `pagination` and `onPaginationChange`, and do the
 * search and sort on the server too.
 */
export function DataTable<T extends RowData>(props: DataTableProps<T>) {
  const {
    caption, data, searchPlaceholder = "Search", searchable = true, tools = true, minWidth = 720, virtualMaxHeight = "70vh",
    selectionActions, toolbar, filters, loading, error, onRetry, empty, onRowClick, rowLabel, renderDetail, renderCard, rowReorder,
  } = props
  const dataTable = useDataTable(props)
  const { table, rows, selected, facets, fixedLayout, fullscreen, virtualizer } = dataTable
  const hasRows = rows.length > 0 && !loading && !error
  const hasTotals = table.getAllLeafColumns().some((c) => c.columnDef.footer !== undefined)

  const renderTable = (columnDrag?: SortableProps, rowDrag?: SortableProps) => (
    <Table
      // Fixed: columns take their widths and the table still fills its frame (extra space is shared out).
      style={fixedLayout ? { width: table.getTotalSize(), minWidth: `max(${minWidth}px, 100%)` } : { minWidth }}
      // Separate, so each cell owns its lines: Chromium stops painting collapsed borders under pinned cells.
      // The kit draws the header's and the totals' lines on their sections, which only collapsed borders show.
      className={cn(
        "border-separate border-spacing-0 [&>thead>tr:last-child>:is(th,td)]:border-b-2!",
        "[&>tfoot>tr:first-child>td]:border-t! [&>tfoot>tr:last-child>td]:border-b-0!",
        fixedLayout && "table-fixed",
      )}
      containerClassName="overflow-visible"
      aria-busy={loading || undefined}
    >
      <TableCaption className="sr-only">{caption}</TableCaption>
      <DataTableHeader dataTable={dataTable} sortable={columnDrag} />
      <DataTableBody
        dataTable={dataTable}
        sortable={rowDrag}
        loading={loading}
        error={error}
        onRetry={onRetry}
        empty={empty}
        onRowClick={onRowClick}
        rowLabel={rowLabel}
        renderDetail={renderDetail}
      />
      {hasTotals && hasRows && <DataTableTotals dataTable={dataTable} />}
    </Table>
  )

  const renderFrame = (columnDrag?: SortableProps, rowDrag?: SortableProps) => (
    <Card
      variant="panel"
      className={cn(
        "gap-0 py-0",
        // The Card scrolls sideways; with virtual rows the fixed-height container inside it scrolls both ways.
        virtualizer ? "overflow-hidden" : "overflow-x-auto",
        // With cards, the table steps aside on narrow widths (loading / empty / error still show here).
        renderCard && hasRows && "@max-[640px]/data-table:hidden",
      )}
    >
      {virtualizer ? (
        <div ref={dataTable.scrollRef} className="overflow-auto" style={{ maxHeight: virtualMaxHeight }} data-slot="data-table-virtual-scroll">
          {renderTable(columnDrag, rowDrag)}
        </div>
      ) : (
        renderTable(columnDrag, rowDrag)
      )}
    </Card>
  )

  const renderRowDragSurface = (columnDrag?: SortableProps) =>
    rowReorder ? (
      <SortableProvider
        surface={dataTable.rowSurface}
        axis="y"
        // The rows ON SCREEN (this page, displayed order): the engine pairs them with the DOM at drop time.
        itemsByContainer={{ [ROWS_CONTAINER]: rows.map((r) => r.id) }}
        onDrop={dataTable.dropRow}
      >
        {(rowDrag) => renderFrame(columnDrag, rowDrag)}
      </SortableProvider>
    ) : (
      renderFrame(columnDrag)
    )

  return (
    <div
      data-slot="data-table"
      data-fullscreen={fullscreen ? "" : undefined}
      className={cn(
        // The table owns the space above it (the same step as between its own parts), so a screen never has to.
        "@container/data-table space-y-3 not-first:mt-3",
        // Above the page, below popovers (kit layer tokens), so menus and selects still open over it.
        fullscreen && "fixed inset-0 z-(--z-modal) m-0! overflow-auto bg-background p-4 sm:p-6",
      )}
    >
      <DataTableToolbar
        dataTable={dataTable}
        caption={caption}
        searchPlaceholder={searchPlaceholder}
        searchable={searchable}
        filters={filters}
        toolbar={toolbar}
        tools={tools}
        selectionActions={selectionActions}
      />

      {selected.length === 0 && (
        <>
          <DataTableFacets facets={facets} table={table} />
          <DataTableActiveFilters
            table={table}
            searchLabel={searchPlaceholder}
            totalUnfiltered={dataTable.rowCount === undefined ? data.length : undefined}
            filteredCount={dataTable.records}
          />
        </>
      )}

      {renderCard && hasRows && (
        <ul data-slot="data-table-cards" aria-label={caption} className="hidden gap-3 @max-[640px]/data-table:grid">
          {rows.map((row) =>
            row.getIsGrouped() ? (
              <li key={row.id} data-slot="data-table-card-group" className="rounded-xl bg-muted/40 px-2 py-1.5">
                <GroupHeading dataTable={dataTable} row={row} />
              </li>
            ) : (
              <li key={row.id} data-slot="data-table-card-item">{renderCard(row.original)}</li>
            ),
          )}
        </ul>
      )}

      {dataTable.reorderableColumns ? (
        // One surface per table, sideways. The engine moves the header AND that column's body cells.
        <SortableProvider
          surface={dataTable.columnSurface}
          axis="x"
          itemsByContainer={{ [COLUMNS_CONTAINER]: dataTable.movableColumnIds }}
          onDrop={dataTable.dropColumn}
        >
          {(columnDrag) => renderRowDragSurface(columnDrag)}
        </SortableProvider>
      ) : (
        renderRowDragSurface()
      )}
      <p data-slot="data-table-announcer" aria-live="assertive" className="sr-only">{dataTable.announcement}</p>

      <DataTablePagination dataTable={dataTable} caption={caption} />
    </div>
  )
}
