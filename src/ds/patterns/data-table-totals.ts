interface TotalsTable<T> {
  getFilteredRowModel: () => { rows: { original: T }[] }
}

/**
 * A footer total over the records the table shows: every page, after its search and column filters.
 * Use it in a column's `footer`; a total worked out from `data` ignores the search box.
 * Anything that is not a number ("-", null) counts as 0. Rounded to 2 decimals.
 */
export const sumShown = <T>(table: TotalsTable<T>, pick: (row: T) => unknown): number => {
  const sum = table.getFilteredRowModel().rows.reduce((total, { original }) => {
    const value = Number(pick(original))
    return Number.isFinite(value) ? total + value : total
  }, 0)
  return Math.round(sum * 100) / 100
}
