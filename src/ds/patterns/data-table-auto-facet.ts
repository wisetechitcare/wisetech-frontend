import { colDefMeta, type ColumnDef, type RowData } from "./data-table-features"

/** Headers whose values come from a short, repeating list. Matched on the end, so "Company Phone Number" is not one. */
const NAME_LIST_HEADER =
  /(^|\s)(organi[sz]ations?|sub[- ]?organi[sz]ations?|departments?|branch(es)?|branch name|designations?|teams?|compan(y|ies)|company name)$/i
const CATEGORY_HEADER =
  /(^|\s)(status|type|category|sub[- ]?category|stage|priority|level|mode|source|gender|role|state|city|country|location|service|sub[- ]?services?|manager|assigned to|created by)$/i

/** More values than this are quicker to type than to pick. */
const MAX_OPTIONS = 300
/** Up to here a list is worth offering even when no value repeats. */
const ALWAYS_LISTED = 20
const MAX_LABEL_LENGTH = 80

const STORED_CODE = /^(\d+|true|false|[0-9a-f]{8}-[0-9a-f-]{27}|[A-Z0-9]*_[A-Z0-9_]*)$/
/** "approved", "PENDING": a cell with its own renderer may well show these as something else. */
const LIKELY_RELABELLED = /^([a-z].*|[A-Z0-9 -]{2,})$/

const headerOf = <T extends RowData>(column: ColumnDef<T>): string =>
  (colDefMeta<T>(column)?.label ?? (typeof column.header === "string" ? column.header : "")).trim()

/** Whether a column that says nothing about its filter should offer its values as a dropdown. */
export function wantsAutoFacet<T extends RowData>(column: ColumnDef<T>): boolean {
  const meta = colDefMeta<T>(column)
  if (meta?.facet !== undefined || column.filterFn || column.enableColumnFilter === false) return false
  if (meta?.exportType === "number" || meta?.exportType === "currency") return false
  const header = headerOf(column)
  return NAME_LIST_HEADER.test(header) || CATEGORY_HEADER.test(header)
}

/**
 * Whether the values found in the rows make a good dropdown. They must be the text the cell shows: a column
 * that draws its own cell without `meta.exportValue` may hold codes, and those keep the text filter.
 */
export function suitsAutoFacet<T extends RowData>(column: ColumnDef<T>, values: ReadonlySet<string>, rowCount: number): boolean {
  if (values.size > MAX_OPTIONS) return false
  if (values.size > ALWAYS_LISTED && values.size > rowCount / 2) return false
  const meta = colDefMeta<T>(column)
  const textIsKnown = !!meta?.exportValue || !!meta?.facetValues || !column.cell
  const isNameList = NAME_LIST_HEADER.test(headerOf(column))
  for (const value of values) {
    if (value.length > MAX_LABEL_LENGTH || value === "[object Object]") return false
    // A joined list ("Asha, Ravi") is not one value, unless the column names its separate values.
    if (!meta?.facetValues && value.includes(", ")) return false
    if (textIsKnown) continue
    if (STORED_CODE.test(value) || (!isNameList && LIKELY_RELABELLED.test(value))) return false
  }
  return true
}
