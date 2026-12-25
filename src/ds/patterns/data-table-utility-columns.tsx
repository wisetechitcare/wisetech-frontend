import type * as React from "react"
import { ChevronDown, GripVertical } from "lucide-react"

import { ButtonSize } from "@/components/common/button/button-variants"
import IconButton from "@/components/common/button/IconButton"
import { Checkbox } from "@/ds/ui/checkbox"

import { cn } from "@/ds/lib/utils"
import type { ColumnDef, Row, RowData } from "./data-table-features"

// The grip, checkbox and chevron columns: narrow, never resized, always leading.
export const SELECT_COLUMN_ID = "__select"
export const DRAG_COLUMN_ID = "__drag"
export const EXPAND_COLUMN_ID = "__expand"

/** What the grip cells need, read live through a ref so the columns are not rebuilt on every move. */
export interface ReorderHandle {
  canDrag: boolean
  pausedReason: string
  move: (id: string, delta: -1 | 1) => void
  position: (id: string) => [number, number]
}

export function dragColumn<T extends RowData>(live: React.RefObject<ReorderHandle | null>): ColumnDef<T> {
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
        <IconButton
          size={ButtonSize.SM}
          label={`Move row ${pos} of ${total}`}
          icon={<GripVertical aria-hidden />}
          data-row-grip=""
          data-row-id={row.id}
          disabled={!h?.canDrag}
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
        />
      )
    },
  }
}

export function expandColumn<T extends RowData>(): ColumnDef<T> {
  return {
    id: EXPAND_COLUMN_ID,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    size: 40,
    header: () => <span className="sr-only">Details</span>,
    cell: ({ row }) => (
      <IconButton
        size={ButtonSize.SM}
        label={row.getIsExpanded() ? "Hide details" : "Show details"}
        tooltip
        icon={<ChevronDown aria-hidden className={cn("transition-transform duration-(--duration-control) ease-move", row.getIsExpanded() && "rotate-180")} />}
        aria-expanded={row.getIsExpanded()}
        onClick={(e) => {
          e.stopPropagation()
          row.toggleExpanded()
        }}
      />
    ),
  }
}

/** Shift-click range select (current page), like Gmail — live via ref so the column is not rebuilt each click. */
export interface ShiftSelectHandle<T extends RowData> {
  shift: boolean
  lastId: string | null
  toggle: (row: Row<T>, on: boolean) => void
}

export function selectColumn<T extends RowData>(live: React.RefObject<ShiftSelectHandle<T> | null>): ColumnDef<T> {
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
