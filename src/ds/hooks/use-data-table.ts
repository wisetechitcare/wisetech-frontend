import * as React from "react"
import {
  useTable,
  type ColumnFiltersState,
  type ColumnOrderState,
  type ColumnSizingState,
  type ColumnVisibilityState,
  type GroupingState,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table"
import { useVirtualizer } from "@tanstack/react-virtual"

import type { ColumnPin } from "@/ds/patterns/data-table-columns"
import { facetColumns, facetFilterFn } from "@/ds/patterns/data-table-facets"
import {
  DRAG_COLUMN_ID,
  dragColumn,
  EXPAND_COLUMN_ID,
  expandColumn,
  SELECT_COLUMN_ID,
  selectColumn,
  type ReorderHandle,
  type ShiftSelectHandle,
} from "@/ds/patterns/data-table-utility-columns"

import type { Density } from "@/ds/lib/appearance"
import { mergeVisibleOrder, type SortableDrop } from "@/ds/lib/sortable"
import { cn } from "@/ds/lib/utils"
import {
  colDefId,
  colDefMeta,
  columnLabel,
  dataTableFeatures,
  isExportOnly,
  type Column,
  type ColumnDef,
  type Row,
  type RowData,
} from "@/ds/patterns/data-table-features"
import type { DataTableProps, DataTableToolbarContext } from "@/ds/patterns/data-table"
import { clearTableState, readTableState, writeTableState, type PinState } from "@/ds/patterns/data-table-storage"
import { useDebouncedValue } from "./use-debounced-value"
import { useIsMobile } from "./use-mobile"

/** One stable empty sizing, so "no widths yet" does not re-run the save effect every render. */
const NO_SIZING: ColumnSizingState = Object.freeze({}) as ColumnSizingState
// A stable empty grouping: a fresh `[]` per render reads as a state change to the table, which
// auto-resets the page index — so with `groupableColumns={false}` no page past 1 would ever stick.
const NO_GROUPING: GroupingState = []

/** The records of a row model in display order, without the group header rows. */
const recordsOf = <T extends RowData>(rows: Row<T>[]): T[] =>
  rows.flatMap((r) => (r.getIsGrouped() ? recordsOf(r.subRows) : [r.original]))

/** The columns hidden as designed (export-only, or `meta.defaultVisible: false`): how a table opens and what Reset layout restores. */
const defaultVisibilityOf = <T extends RowData>(columns: ColumnDef<T>[]): ColumnVisibilityState =>
  Object.fromEntries(
    columns.filter((c) => isExportOnly(c) || colDefMeta(c)?.defaultVisible === false).map((c) => [colDefId(c), false]),
  )

/**
 * The state and behaviour behind the kit's DataTable: what the viewer sorted, searched, pinned, sized and ticked,
 * remembered per `stateKey`. The components in `ds/patterns/data-table-*` only draw what this returns.
 */
export function useDataTable<T extends RowData>({
  columns,
  data,
  getRowId,
  selectable = false,
  loading = false,
  error,
  initialPageSize = 10,
  rowCount,
  pagination: controlledPagination,
  onPaginationChange,
  sorting: controlledSorting,
  onSortingChange,
  globalFilter: controlledGlobalFilter,
  onGlobalFilterChange,
  columnFilters: controlledColumnFilters,
  onColumnFiltersChange,
  initialSorting,
  rowTone,
  renderDetail,
  resizableColumns = true,
  stateKey,
  rowReorder,
  canSelectRow,
  reorderableColumns = true,
  pinnableColumns = true,
  groupableColumns = true,
  initialFiltersOpen = false,
  cellAlign = "middle",
  virtualized = false,
}: DataTableProps<T>) {
  // Auto-derive row tinting from the first column with `meta.tone`, unless the caller passed `rowTone`.
  const toneOf = React.useMemo(() => {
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
  const [localGlobalFilter, setLocalGlobalFilter] = React.useState<string>(() => saved.globalFilter ?? "")
  const [searchInput, setSearchInput] = React.useState<string>(() => saved.globalFilter ?? "")
  const [localColumnFilters, setLocalColumnFilters] = React.useState<ColumnFiltersState>(() => saved.columnFilters ?? [])
  const sorting = controlledSorting ?? localSorting
  const globalFilter = controlledGlobalFilter ?? localGlobalFilter
  const columnFilters = controlledColumnFilters ?? localColumnFilters
  const setSorting = React.useCallback(
    (updater: SortingState | ((old: SortingState) => SortingState)) => {
      const next = typeof updater === "function" ? updater(sorting) : updater
      if (onSortingChange) onSortingChange(next)
      else setLocalSorting(next)
    },
    [sorting, onSortingChange],
  )
  const setGlobalFilter = React.useCallback(
    (updater: string | ((old: string) => string)) => {
      const next = typeof updater === "function" ? updater(globalFilter) : updater
      if (onGlobalFilterChange) onGlobalFilterChange(next)
      else setLocalGlobalFilter(next)
    },
    [globalFilter, onGlobalFilterChange],
  )
  const setColumnFilters = React.useCallback(
    (updater: ColumnFiltersState | ((old: ColumnFiltersState) => ColumnFiltersState)) => {
      const next = typeof updater === "function" ? updater(columnFilters) : updater
      if (onColumnFiltersChange) onColumnFiltersChange(next)
      else setLocalColumnFilters(next)
    },
    [columnFilters, onColumnFiltersChange],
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
    if (onSortingChange && saved.sorting?.length) onSortingChange(saved.sorting)
    if (onGlobalFilterChange && saved.globalFilter) onGlobalFilterChange(saved.globalFilter)
    if (onColumnFiltersChange && saved.columnFilters?.length) onColumnFiltersChange(saved.columnFilters)
    // Mount-only, by design (the ref guards it) — the handlers and `saved` are read once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateKey])
  // Export-only columns are never shown; that wins over anything remembered.
  const [columnVisibility, setColumnVisibility] = React.useState<ColumnVisibilityState>(() => ({
    ...defaultVisibilityOf(columns),
    ...saved.visibility,
  }))
  // Never remembered: a tick from an earlier visit would silently join the next bulk action.
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})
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
  const [density, setDensity] = React.useState<Density>(saved.density ?? "comfortable")
  const [showFilters, setShowFilters] = React.useState<boolean>(() => saved.filtersOpen ?? initialFiltersOpen)
  const [fullscreen, setFullscreen] = React.useState<boolean>(false)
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
  const scrollRef = React.useRef<HTMLDivElement>(null)

  const reorderLive = React.useRef<ReorderHandle | null>(null)
  const shiftSelectLive = React.useRef<ShiftSelectHandle<T> | null>(null)
  const allColumns = React.useMemo(
    () => [
      ...(rowReorder ? [dragColumn<T>(reorderLive)] : []),
      ...(selectable ? [selectColumn<T>(shiftSelectLive)] : []),
      ...(renderDetail ? [expandColumn<T>()] : []),
      ...columns.map((col) => {
        const meta = colDefMeta<T>(col)
        // The text a column says it shows (`meta.exportValue`) is also its default cell, so a screen writes
        // that text once and the cell, filter, export and facet options cannot drift apart.
        const exportValue = meta?.exportValue
        const c: ColumnDef<T> =
          exportValue && !col.cell
            ? { ...col, cell: ({ row }: { row: Row<T> }) => String(exportValue(row.original) ?? "") }
            : col
        if (c.filterFn) return c
        // Filters match the text a person SEES (a formatted date, a status label), not the raw value.
        const filterFn = (row: Row<T>, columnId: string, value: unknown) => facetFilterFn(row, columnId, value, meta)
        return { ...c, filterFn: filterFn as NonNullable<ColumnDef<T>["filterFn"]> }
      }),
    ],
    [rowReorder, selectable, renderDetail, columns],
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
  // Only ticked rows that match the search and filters: a bulk action must not reach a row the viewer filtered out.
  const selected = table.getFilteredSelectedRowModel().rows
  // Column filters filter what the table holds; on a server-paged table that is one page — misleading, so off
  // unless the parent opted in via `onColumnFiltersChange` (hydrate to client rows, then clear `rowCount`).
  const canFilterColumns = !server || !!onColumnFiltersChange

  // Shift-click range select on the current page (Gmail-style). Assign each render — columns close over the ref.
  if (selectable) {
    const prev = shiftSelectLive.current
    shiftSelectLive.current = {
      shift: prev?.shift ?? false,
      lastId: prev?.lastId ?? null,
      toggle(row, on) {
        const h = shiftSelectLive.current!
        const pageRows = table.getRowModel().rows
        // Positions on screen: `row.index` is the row's place in `data`, which sorting, filters and paging change.
        const last = pageRows.findIndex((r) => r.id === h.lastId)
        const current = pageRows.findIndex((r) => r.id === row.id)
        if (h.shift && last >= 0 && current >= 0) {
          pageRows
            .slice(Math.min(last, current), Math.max(last, current) + 1)
            .forEach((r) => { if (!r.getIsGrouped()) r.toggleSelected(on) })
        } else {
          row.toggleSelected(on)
        }
        h.lastId = row.id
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

  // Off with `rowReorder`: positioned rows fight the drag engine.
  const virtualRows = virtualized && !rowReorder
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLTableRowElement>({
    count: virtualRows && !loading && !error ? rows.length : 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => (density === "compact" ? 40 : 52),
    overscan: 10,
  })

  const clearSearch = () => {
    setSearchInput("")
    setGlobalFilter("")
  }

  /** Back to the table as designed: widths, hidden columns, density, sorting, column filters; forgets the saved layout. */
  const resetLayout = () => {
    naturalWidths.current.clear()
    table.setColumnSizing({})
    setColumnVisibility(defaultVisibilityOf(columns))
    setDensity("comfortable")
    setColumnOrder([])
    setUserPinning(null)
    setSorting(initialSorting ?? [])
    clearSearch()
    setLocalPagination({ pageIndex: 0, pageSize: initialPageSize })
    setGrouping([])
    setShowFilters(initialFiltersOpen)
    table.resetColumnFilters()
    setRowSelection({})
    clearTableState(stateKey)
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
  // Records after search and filters, all pages.
  const records = table.getFilteredRowModel().rows.length
  const pinOf = (id: string): ColumnPin => (pins.start.includes(id) ? "start" : pins.end.includes(id) ? "end" : false)
  const pinColumn = (id: string, pin: ColumnPin) =>
    setUserPinning((prev) => {
      const p = prev ?? basePinning
      return {
        start: pin === "start" ? [...p.start.filter((x) => x !== id), id] : p.start.filter((x) => x !== id),
        end: pin === "end" ? [id, ...p.end.filter((x) => x !== id)] : p.end.filter((x) => x !== id),
      }
    })
  const cellPad = cn(density === "compact" ? "py-1.5" : "py-3", cellAlign === "top" && "align-top")
  // Left to right as drawn: pinned columns sit at the edges, whatever their place in the column order.
  const leadingColumns = [...table.getStartVisibleLeafColumns(), ...table.getCenterVisibleLeafColumns()]
  const visibleColumns = [...leadingColumns, ...table.getEndVisibleLeafColumns()]
  const visibleIds = visibleColumns.map((c) => c.id)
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
    }), 300)
    return () => window.clearTimeout(t)
  }, [stateKey, columnSizing, columnVisibility, density, columnOrder, userPinning, grouping, sorting, pagination.pageSize, globalFilter, showFilters, columnFilters])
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

  // ── Row reorder ────────────────────────────────────────────────────────────
  const rowSurface = `rows-${React.useId()}`
  const allIds = React.useMemo(() => data.map((r, i) => (getRowId ? getRowId(r, i) : String(i))), [data, getRowId])
  const canDragRows = !!rowReorder && sorting.length === 0 && !globalFilter
  const [announcement, setAnnouncement] = React.useState<string>("")
  const refocusId = React.useRef<string | null>(null)
  const commitOrder = (order: string[], movedId: string) => {
    rowReorder?.onReorder(order)
    setAnnouncement(`Moved to position ${order.indexOf(movedId) + 1} of ${order.length}.`)
  }
  const dropRow = (drop: SortableDrop) => {
    if (!drop.unchanged) commitOrder(mergeVisibleOrder(allIds, drop.order), drop.id)
  }
  reorderLive.current = rowReorder ? {
    canDrag: canDragRows,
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
  const pinOffset = (c: Column<T>) => {
    const pos = c.getIsPinned()
    if (!pos) return undefined
    const offset = pos === "start" ? c.getStart("start") : c.getAfter("end")
    return fixedLayout || offset === 0 ? { pos, offset } : undefined
  }
  const pinStyle = (c: Column<T>): React.CSSProperties | undefined => {
    const p = pinOffset(c)
    return p && (p.pos === "start" ? { left: p.offset } : { right: p.offset })
  }
  const lastLeadingId = leadingColumns[leadingColumns.length - 1]?.id
  /** What every cell of a column shares: its separator, and how it is drawn while pinned. */
  const columnClass = (c: Column<T>) => {
    const p = pinOffset(c)
    return cn(
      utilityIds.includes(c.id) && "w-10",
      // A right-pinned column draws its left side, so its line stays while the others scroll beneath it.
      "relative after:pointer-events-none after:absolute after:inset-y-0 after:w-px after:bg-border",
      c.getIsPinned() === "end" ? "after:left-0" : c.id === lastLeadingId ? "after:hidden" : "after:right-0",
      // Opaque (it covers scrolled cells) yet painted exactly like the rest of its row, over the card colour: at
      // rest the row's tone (--row-bg); hovered / expanded / selected, the row's tint (--row-hover, published by
      // TableRow) REPLACES the tone, just as the row's own hover background replaces it for every other cell.
      p && "sticky z-1 transition-colors [background:linear-gradient(var(--row-hover,var(--row-bg,transparent)),var(--row-hover,var(--row-bg,transparent))),var(--card)]",
      // A soft shadow on the side the content scrolls under, on the innermost pinned column only.
      p?.pos === "start" && c.getIsLastColumn("start") && "shadow-[10px_0_10px_-10px_rgb(0_0_0/0.18)]",
      p?.pos === "end" && c.getIsFirstColumn("end") && "shadow-[-10px_0_10px_-10px_rgb(0_0_0/0.18)]",
    )
  }

  // ── Column reorder (drag a header sideways) ────────────────────────────────
  const columnSurface = `cols-${React.useId()}`
  // Utility and pinned columns stay put; the rest move.
  const movableColumnIds = table.getCenterVisibleLeafColumns().map((c) => c.id).filter((id) => !utilityIds.includes(id))
  const canDragColumns = reorderableColumns && movableColumnIds.length > 1
  // A drop ends with a click on the header under the pointer; that click must not also sort the column.
  const swallowClick = React.useRef(false)
  const applyColumnOrder = (order: string[]) => {
    const full = table.getAllLeafColumns().map((c) => c.id).filter((id) => !utilityIds.includes(id))
    setColumnOrder(mergeVisibleOrder(full, order))
  }
  const dropColumn = (drop: SortableDrop) => {
    swallowClick.current = true
    window.setTimeout(() => { swallowClick.current = false }, 0)
    if (!drop.unchanged) applyColumnOrder(drop.order)
  }
  /** Keyboard path for column reorder (Columns panel Move Left / Right) — same order model as header drag. */
  const moveColumnBy = (id: string, delta: -1 | 1) => {
    if (!canDragColumns) return
    const ids = [...movableColumnIds]
    const from = ids.indexOf(id)
    const to = from + delta
    if (from < 0 || to < 0 || to >= ids.length) return
    ids.splice(to, 0, ids.splice(from, 1)[0]!)
    applyColumnOrder(ids)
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
  /** Groups only: a leaf row's detail panel is its own choice, not part of folding the groups. */
  const expandAllGroups = (open: boolean) =>
    table.setExpanded(open ? Object.fromEntries(groupRows.map((r) => [r.id, true])) : {})

  return {
    // The table and its rows
    table, rows, rowCount, records, selected, facets, visibleColumns, toolbarContext, toneOf, cellPad, pagination,
    // Search, sort and filters
    searchInput, setSearchInput, clearSearch, globalFilter, sorting, columnFilters, canFilterColumns, showFilters, setShowFilters,
    // Layout the viewer controls
    density, setDensity, fullscreen, setFullscreen, resetLayout,
    // Column widths, pins and order
    fixedLayout, headRefs, naturalWidths, pinStyle, columnClass, pinOf, pinColumn, pinnableColumns,
    reorderableColumns, canDragColumns, movableColumnIds, moveColumnBy, columnSurface, dropColumn, swallowClick,
    // Row reorder, grouping and virtual rows
    canDragRows, rowSurface, dropRow, announcement,
    grouped, groupItems, allGroupsExpanded, expandAllGroups,
    scrollRef, virtualizer: virtualRows ? virtualizer : undefined,
  }
}

/** What {@link useDataTable} hands to the parts that draw the table. */
export type DataTableController<T extends RowData> = ReturnType<typeof useDataTable<T>>
