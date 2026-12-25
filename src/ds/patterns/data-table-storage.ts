import type {
  ColumnFiltersState,
  ColumnOrderState,
  ColumnSizingState,
  ColumnVisibilityState,
  GroupingState,
  SortingState,
} from "@tanstack/react-table"

import type { Density } from "@/ds/lib/appearance"

export interface PinState {
  start: string[]
  end: string[]
}

/** What a table remembers for its viewer (`stateKey`): layout, sort, page size and search. */
interface SavedTableState {
  sizing?: ColumnSizingState
  visibility?: ColumnVisibilityState
  density?: Density
  /** Column order the viewer dragged to (data columns only; utility columns always lead). */
  order?: ColumnOrderState
  /** Columns the viewer pinned (data columns only). */
  pinning?: PinState
  /** Columns the viewer grouped rows by, outermost first. */
  grouping?: GroupingState
  /** Sort the viewer last chose. */
  sorting?: SortingState
  /** Rows-per-page the viewer last chose. */
  pageSize?: number
  /** Global search box text. */
  globalFilter?: string
  /** Whether the per-column filter row is open. */
  filtersOpen?: boolean
  /** Per-column filter values the viewer last set. */
  columnFilters?: ColumnFiltersState
}

const storageKey = (key: string) => `wt-table:${key}`

export function readTableState(key?: string): SavedTableState {
  if (!key) return {}
  try {
    return JSON.parse(localStorage.getItem(storageKey(key)) ?? "{}") as SavedTableState
  } catch {
    return {} // private mode, blocked storage, bad JSON: the table just starts fresh
  }
}

export function writeTableState(key: string | undefined, state: SavedTableState) {
  if (!key) return
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(state))
  } catch {
    /* storage unavailable: nothing to remember, nothing breaks */
  }
}

export function clearTableState(key?: string) {
  if (!key) return
  try {
    localStorage.removeItem(storageKey(key))
  } catch {
    /* storage unavailable: nothing was remembered */
  }
}
