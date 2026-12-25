import * as React from "react"
import { flexRender } from "@tanstack/react-table"
import { ChevronRight } from "lucide-react"

import Button from "@/components/common/button/Button"
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants"
import IconButton from "@/components/common/button/IconButton"
import { Badge } from "@/ds/ui/badge"
import { Skeleton } from "@/ds/ui/skeleton"
import { TableBody, TableCell, TableRow } from "@/ds/ui/table"
import { EmptyState } from "./empty-state"

import type { DataTableController } from "@/ds/hooks/use-data-table"
import type { SortableProps } from "@/ds/lib/sortable"
import { toneStyle } from "@/ds/lib/tone"
import { cn } from "@/ds/lib/utils"
import { colDefMeta, columnAlignClass, columnLabel, type Row, type RowData } from "./data-table-features"
import type { DataTableProps } from "./data-table"

/** The one container id the row-drag engine knows the rows by. */
export const ROWS_CONTAINER = "rows"

/** A click inside a control (a button, link, input, menu) belongs to that control, not to the row. */
const fromControl = (target: EventTarget | null) =>
  target instanceof Element && !!target.closest("button, a, input, select, textarea, label, [role=menuitem], [role=checkbox], [data-slot=checkbox]")

/** Records under a group row, however deep it nests. */
const leafCount = <T extends RowData>(row: Row<T>): number =>
  row.subRows.length ? row.subRows.reduce((n, sub) => n + leafCount(sub), 0) : 1

interface GroupHeadingProps<T extends RowData> {
  dataTable: DataTableController<T>
  row: Row<T>
}

/** A group row's heading: fold toggle, the column, its value drawn by the column's own cell, and the count. */
export function GroupHeading<T extends RowData>({ dataTable, row }: GroupHeadingProps<T>) {
  const column = row.groupingColumnId ? dataTable.table.getColumn(row.groupingColumnId) : undefined
  const cell = row.getAllCells().find((c) => c.column.id === row.groupingColumnId)
  const label = column ? columnLabel(column) : ""
  const blank = row.groupingValue === undefined || row.groupingValue === null || row.groupingValue === ""
  const count = leafCount(row)
  const countText = `${count} ${count === 1 ? "record" : "records"}`
  const open = row.getIsExpanded()
  return (
    // Nested groups step in; a depth is page geometry, so it is a computed inset rather than a class.
    <div className="flex min-w-0 flex-wrap items-center gap-2" style={row.depth ? { paddingInlineStart: `${row.depth * 1.5}rem` } : undefined}>
      <IconButton
        size={ButtonSize.SM}
        label={`${open ? "Collapse" : "Expand"} ${label}: ${blank ? "Blank" : String(row.groupingValue)}, ${countText}`}
        icon={<ChevronRight aria-hidden className={cn("transition-transform duration-(--duration-control) ease-move", open && "rotate-90")} />}
        aria-expanded={open}
        onClick={() => row.toggleExpanded()}
      />
      <span className="heading-case text-xs font-medium text-muted-foreground">{label}</span>
      <span className="min-w-0 font-medium">
        {blank || !cell ? <span className="text-muted-foreground">Blank</span> : flexRender(cell.column.columnDef.cell, cell.getContext())}
      </span>
      <Badge variant="neutral" className="tabular">{countText}</Badge>
    </div>
  )
}

type RowOptions<T extends RowData> = Pick<DataTableProps<T>, "onRowClick" | "rowLabel" | "renderDetail">

interface DataTableRowProps<T extends RowData> extends RowOptions<T> {
  dataTable: DataTableController<T>
  row: Row<T>
  sortable?: SortableProps
  /** Virtual rows report their height through this. */
  measureRef?: (el: HTMLTableRowElement | null) => void
}

function DataTableRow<T extends RowData>({ dataTable, row, sortable, measureRef, onRowClick, rowLabel, renderDetail }: DataTableRowProps<T>) {
  const { cellPad, visibleColumns, fixedLayout, pinStyle, columnClass } = dataTable
  if (row.getIsGrouped()) {
    return (
      <TableRow ref={measureRef} data-slot="data-table-group" className="bg-muted/40 hover:bg-muted/60">
        <TableCell colSpan={visibleColumns.length} className={cn(cellPad, "px-2")}>
          <GroupHeading dataTable={dataTable} row={row} />
        </TableCell>
      </TableRow>
    )
  }
  const tone = dataTable.toneOf?.(row.original)
  // The drag engine's wiring for this row: a drag starts only on the grip, so text stays selectable and controls
  // keep their clicks. Its touch-action style merges with the tone style.
  const { style: dragStyle, ...drag }: { style?: React.CSSProperties } =
    sortable?.itemProps(row.id, ROWS_CONTAINER, { handle: "[data-row-grip]", disabled: !dataTable.canDragRows }) ?? {}
  return (
    <>
      <TableRow
        {...drag}
        ref={measureRef}
        data-state={row.getIsSelected() ? "selected" : undefined}
        data-tone={tone ? "" : undefined}
        style={tone || dragStyle ? { ...dragStyle, ...(tone && toneStyle(tone)) } : undefined}
        // A soft tint in the row's tone (its edge is on the first cell): the state reads at a glance, the text stays readable.
        className={cn(
          tone && "[--row-bg:color-mix(in_oklch,var(--tone)_14%,transparent)] bg-(--row-bg) hover:[--row-bg:color-mix(in_oklch,var(--tone)_22%,transparent)] dark:[--row-bg:color-mix(in_oklch,var(--tone)_18%,transparent)] dark:hover:[--row-bg:color-mix(in_oklch,var(--tone)_26%,transparent)]",
          onRowClick && "cursor-pointer outline-none focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset",
        )}
        {...(onRowClick && {
          tabIndex: 0,
          "aria-label": rowLabel?.(row.original) ?? `Open row ${row.index + 1}`,
          onClick: (e: React.MouseEvent) => { if (!fromControl(e.target)) onRowClick(row.original) },
          onKeyDown: (e: React.KeyboardEvent) => {
            if ((e.key !== "Enter" && e.key !== " ") || e.target !== e.currentTarget) return
            e.preventDefault()
            onRowClick(row.original)
          },
        })}
      >
        {row.getVisibleCells().map((cell, index) => {
          const { column } = cell
          const meta = colDefMeta(column.columnDef)
          return (
            <TableCell
              key={cell.id}
              style={{ ...(fixedLayout && { width: column.getSize() }), ...pinStyle(column) }}
              className={cn(
                cellPad,
                // The tone's edge, drawn by the first cell: a pinned cell is opaque and would cover one drawn by the row.
                tone && index === 0 && "before:absolute before:inset-y-0 before:left-0 before:w-0.75 before:bg-(--tone)",
                columnClass(column),
                columnAlignClass(meta),
                // Once widths are fixed, text that no longer fits WRAPS, never "…": widths are measured from the first
                // rows shown, so later, longer data would be cut off. `meta.wrap: false` stays on one line (dates, IDs).
                fixedLayout && (meta?.wrap === false ? "whitespace-nowrap" : "whitespace-normal break-words"),
              )}
            >
              {/* In a grouped column the value is in the group's heading; repeating it on every row is noise. */}
              {cell.getIsPlaceholder() ? null : flexRender(column.columnDef.cell, cell.getContext())}
            </TableCell>
          )
        })}
      </TableRow>
      {renderDetail && row.getIsExpanded() && (
        <TableRow data-slot="data-table-detail" className="bg-muted/30 hover:bg-muted/30">
          <TableCell colSpan={visibleColumns.length} className="p-4 whitespace-normal">
            {renderDetail(row.original)}
          </TableCell>
        </TableRow>
      )}
    </>
  )
}

interface MessageRowProps {
  columnCount: number
  children: React.ReactNode
}

/** A full-row message, held inside the visible width of a table that scrolls sideways. */
function MessageRow({ columnCount, children }: MessageRowProps) {
  return (
    <TableRow>
      <TableCell colSpan={columnCount} className="p-4">
        <div className="sticky left-4 w-full max-w-[calc(100cqw-2rem)]">{children}</div>
      </TableCell>
    </TableRow>
  )
}

interface SpacerRowProps {
  columnCount: number
  height: number
}

/** Stands in for the virtual rows that are not mounted. */
function SpacerRow({ columnCount, height }: SpacerRowProps) {
  if (height <= 0) return null
  return (
    <tr aria-hidden="true">
      <td colSpan={columnCount} style={{ height, padding: 0, border: 0 }} />
    </tr>
  )
}

interface DataTableBodyProps<T extends RowData>
  extends RowOptions<T>, Pick<DataTableProps<T>, "loading" | "error" | "onRetry" | "empty"> {
  dataTable: DataTableController<T>
  /** The row-drag surface's props; absent when rows do not reorder. */
  sortable?: SortableProps
}

/** The rows, or what stands in for them: loading, failed, no match, nothing yet. */
export function DataTableBody<T extends RowData>({ dataTable, sortable, loading, error, onRetry, empty, ...rowOptions }: DataTableBodyProps<T>) {
  const { rows, cellPad, visibleColumns, pinStyle, columnClass, globalFilter, virtualizer } = dataTable
  const columnCount = visibleColumns.length
  const rowProps = { dataTable, sortable, ...rowOptions }

  const content = () => {
    if (loading) {
      return Array.from({ length: Math.min(dataTable.pagination.pageSize, 5) }, (_, i) => (
        <TableRow key={i}>
          {visibleColumns.map((c) => (
            <TableCell key={c.id} style={pinStyle(c)} className={cn(cellPad, columnClass(c))}>
              <Skeleton className="h-4 w-full max-w-40" />
            </TableCell>
          ))}
        </TableRow>
      ))
    }
    if (error) {
      return (
        <MessageRow columnCount={columnCount}>
          <EmptyState
            variant="error"
            size="sm"
            title="Couldn't load this table"
            description={error}
            action={onRetry && <Button size={ButtonSize.SM} variant={ButtonVariant.OUTLINE} onClick={onRetry}>Retry</Button>}
          />
        </MessageRow>
      )
    }
    if (rows.length === 0) {
      return (
        <MessageRow columnCount={columnCount}>
          {globalFilter ? (
            <EmptyState
              variant="no-match"
              size="sm"
              title={`Nothing matches “${globalFilter}”`}
              description="Check the spelling or search for something else."
              action={<Button size={ButtonSize.SM} variant={ButtonVariant.OUTLINE} onClick={dataTable.clearSearch}>Clear search</Button>}
            />
          ) : (
            empty ?? <EmptyState size="sm" title="Nothing here yet" />
          )}
        </MessageRow>
      )
    }
    const items = virtualizer?.getVirtualItems()
    if (!virtualizer || !items?.length) return rows.map((row) => <DataTableRow key={row.id} row={row} {...rowProps} />)
    return (
      <>
        <SpacerRow columnCount={columnCount} height={items[0].start} />
        {items.map(({ index }) => {
          const row = rows[index]
          return row && (
            <DataTableRow
              key={row.id}
              row={row}
              {...rowProps}
              measureRef={(el) => {
                if (!el) return
                el.dataset.index = String(index)
                virtualizer.measureElement(el)
              }}
            />
          )
        })}
        <SpacerRow columnCount={columnCount} height={virtualizer.getTotalSize() - items[items.length - 1].end} />
      </>
    )
  }

  return <TableBody {...sortable?.listProps(ROWS_CONTAINER, !dataTable.canDragRows)}>{content()}</TableBody>
}
