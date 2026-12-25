import * as React from "react"
import { flexRender } from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react"

import Button from "@/components/common/button/Button"
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/ds/ui/combobox"
import { Input } from "@/ds/ui/input"
import { TableCell, TableHead, TableHeader, TableRow } from "@/ds/ui/table"

import type { DataTableController } from "@/ds/hooks/use-data-table"
import { useDebouncedValue } from "@/ds/hooks/use-debounced-value"
import type { SortableProps } from "@/ds/lib/sortable"
import { cn } from "@/ds/lib/utils"
import {
  colDefMeta,
  columnAlignClass,
  columnHAlign,
  columnLabel,
  type Column,
  type DataTableColumnMeta,
  type FacetOption,
  type Header,
  type RowData,
} from "./data-table-features"

/**
 * A sortable column header: the button names the column and its sort state; the `<th>` carries
 * `aria-sort`. Use it in a column's `header` when that column may be sorted.
 */
interface SortableHeaderProps<T extends RowData> {
  column: Column<T>
  title: string
}

export function SortableHeader<T extends RowData>({ column, title }: SortableHeaderProps<T>) {
  const dir = column.getIsSorted()
  const Icon = dir === "asc" ? ArrowUp : dir === "desc" ? ArrowDown : ArrowUpDown
  const align = columnHAlign(colDefMeta(column.columnDef))
  return (
    <Button
      variant={ButtonVariant.GHOST}
      size={ButtonSize.SM}
      // The header's own type (heading-case: uppercase, letter-spacing; size, weight): a sortable column must
      // read exactly like its plain neighbours — the button only adds the arrow and the click.
      className={cn(
        "h-8 px-2 has-data-[icon=inline-end]:pr-2 font-[inherit] text-[length:inherit] tracking-[inherit] [text-transform:inherit]",
        align === "right" ? "-mr-2 w-full justify-end" : "-ml-2",
      )}
      onClick={() => column.toggleSorting(dir === "asc")}
      endIcon={<Icon aria-hidden className={cn(!dir && "text-muted-foreground/60")} />}
    >
      {title}
    </Button>
  )
}

interface FilterComboOption {
  value: string
  label: string
}

interface ColumnFilterComboboxProps {
  options: FacetOption[]
  filterValue: unknown
  onChange: (next: string[] | undefined) => void
  ariaLabel: string
}

const filterComboEqual = (a: FilterComboOption, b: FilterComboOption) => a.value === b.value

/** Explicit `meta.facet.options` → compact Combobox (placeholder All). */
function ColumnFilterCombobox({
  options,
  filterValue,
  onChange,
  ariaLabel,
}: ColumnFilterComboboxProps) {
  // One item per value: lookups scoped to several companies repeat names, and repeated values break
  // the list's keys and its type-to-filter.
  const items = React.useMemo<FilterComboOption[]>(() => {
    const byValue = new Map<string, FilterComboOption>()
    for (const o of options) {
      if (!byValue.has(o.value)) byValue.set(o.value, { value: o.value, label: o.label ?? o.value })
    }
    return [...byValue.values()]
  }, [options])
  const selectedRaw = String((Array.isArray(filterValue) ? filterValue[0] : filterValue) ?? "")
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
  return (typeof facet === "object" && facet.options) || null
}

interface DebouncedFilterInputProps {
  value: string
  onChange: (v: string | undefined) => void
  onPageReset: () => void
  ariaLabel: string
}

function DebouncedFilterInput({ value, onChange, onPageReset, ariaLabel }: DebouncedFilterInputProps) {
  const [input, setInput] = React.useState<string>(value)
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

interface ResizeHandleProps<T extends RowData> {
  header: Header<T>
  label: string
  naturalWidth?: number
}

/**
 * A column's resize handle. Mouse/touch drag like any table; it is ALSO a focusable separator, so a keyboard
 * user resizes with ← / → (Shift = bigger steps) and a screen reader hears the width — a drag-only handle
 * shuts both out. Double-click (or Enter) puts the column back to its default width.
 */
function ResizeHandle<T extends RowData>({ header, label, naturalWidth }: ResizeHandleProps<T>) {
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
        "absolute inset-y-1 -end-1 z-2 w-2 in-[th:last-child]:end-0 cursor-col-resize touch-none select-none rounded-full outline-none",
        "after:absolute after:inset-y-0 after:start-1/2 after:w-px after:-translate-x-1/2", // at rest the column separator is the line
        "hover:after:w-0.5 hover:after:bg-primary focus-visible:after:w-0.5 focus-visible:after:bg-primary focus-visible:ring-2 focus-visible:ring-ring/50",
        column.getIsResizing() && "after:w-0.5 after:bg-primary",
      )}
    />
  )
}

/** The one container id the column-drag engine knows the headers by. */
export const COLUMNS_CONTAINER = "cols"
/** Where a column drag may start: the header cell, and the sort button inside it (a click still sorts). */
const COLUMN_HANDLE = "[data-col-handle], [data-col-handle] [data-slot=button]"

const ARIA_SORT = { asc: "ascending", desc: "descending" } as const

interface DataTableHeaderProps<T extends RowData> {
  dataTable: DataTableController<T>
  /** The column-drag surface's props; absent when columns do not reorder. */
  sortable?: SortableProps
}

/** Column headings (sort, drag, resize, pin) and the per-column filter row. */
export function DataTableHeader<T extends RowData>({ dataTable, sortable }: DataTableHeaderProps<T>) {
  const { table, facets, fixedLayout, headRefs, naturalWidths, movableColumnIds, canDragColumns, swallowClick, pinStyle, columnClass } = dataTable
  return (
    <TableHeader className="sticky top-0 z-10 bg-card">
      {table.getHeaderGroups().map((group) => (
        <TableRow
          key={group.id}
          // The header tint as a variable too: a pinned header cell paints itself, and without it shows as a white patch.
          className="[--row-bg:color-mix(in_oklab,var(--muted)_50%,transparent)] hover:bg-transparent"
          {...sortable?.listProps(COLUMNS_CONTAINER, !canDragColumns)}
          onClickCapture={(e) => {
            if (!swallowClick.current) return
            swallowClick.current = false
            e.stopPropagation()
            e.preventDefault()
          }}
        >
          {group.headers.map((h) => {
            const { column } = h
            const { header } = column.columnDef
            const dir = column.getIsSorted()
            const drag = canDragColumns && movableColumnIds.includes(column.id)
              ? sortable?.itemProps(column.id, COLUMNS_CONTAINER, { handle: COLUMN_HANDLE, exclude: "[role=separator]" })
              : undefined
            return (
              <TableHead
                key={h.id}
                ref={(el) => {
                  if (el) headRefs.current.set(column.id, el)
                  else headRefs.current.delete(column.id)
                }}
                {...drag}
                data-col-handle={drag ? "" : undefined}
                style={{ ...(drag && { touchAction: "none" }), ...(fixedLayout && { width: h.getSize() }), ...pinStyle(column) }}
                aria-sort={dir ? ARIA_SORT[dir] : column.getCanSort() ? "none" : undefined}
                className={cn(
                  drag && "cursor-grab active:cursor-grabbing",
                  columnClass(column),
                  // Above the resize handles (z-2) of the columns scrolling beneath it.
                  column.getIsPinned() && "z-3",
                  columnAlignClass(colDefMeta(column.columnDef)),
                )}
              >
                {h.isPlaceholder ? null : typeof header === "string" && column.getCanSort() ? (
                  <SortableHeader column={column} title={header} />
                ) : (
                  flexRender(header, h.getContext())
                )}
                {fixedLayout && column.getCanResize() && (
                  <ResizeHandle header={h} naturalWidth={naturalWidths.current.get(column.id)} label={columnLabel(column)} />
                )}
              </TableHead>
            )
          })}
        </TableRow>
      ))}
      {dataTable.showFilters && dataTable.canFilterColumns && (
        <TableRow className="hover:bg-transparent">
          {/* Cells, not headers: they hold inputs (an empty <th> is an a11y error for columns with no filter). */}
          {dataTable.visibleColumns.map((column) => {
            const ariaLabel = `Filter ${columnLabel(column)}`
            const options = facetOptionsOf(colDefMeta(column.columnDef)) ?? facets.find((f) => f.columnId === column.id)?.options
            return (
              <TableCell
                key={column.id}
                style={pinStyle(column)}
                className={cn("px-3 py-1.5", columnClass(column))}
              >
                {!column.getCanFilter() ? null : options ? (
                  <ColumnFilterCombobox
                    options={options}
                    filterValue={column.getFilterValue()}
                    onChange={(next) => {
                      column.setFilterValue(next)
                      table.setPageIndex(0)
                    }}
                    ariaLabel={ariaLabel}
                  />
                ) : (
                  <DebouncedFilterInput
                    value={String(column.getFilterValue() ?? "")}
                    onChange={(v) => column.setFilterValue(v)}
                    onPageReset={() => table.setPageIndex(0)}
                    ariaLabel={ariaLabel}
                  />
                )}
              </TableCell>
            )
          })}
        </TableRow>
      )}
    </TableHeader>
  )
}
