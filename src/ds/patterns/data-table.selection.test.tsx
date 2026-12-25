// @vitest-environment jsdom
import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DataTable, type ColumnDef } from './data-table'

type R = { id: string; name: string; amount: number; note: string }
const ROWS: R[] = [10, 50, 20, 40, 30].map((amount) => ({ id: `id${amount}`, name: `n${amount}`, amount, note: 'x' }))
const COLUMNS: ColumnDef<R>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'amount', header: 'Amount' },
  { accessorKey: 'note', header: 'Note', meta: { defaultVisible: false } },
]

let selected: string[] = []
const renderTable = () =>
  render(
    <DataTable<R>
      caption="T"
      columns={COLUMNS}
      data={ROWS}
      getRowId={(r) => r.id}
      stateKey="selection-test"
      initialSorting={[{ id: 'amount', desc: true }]}
      selectable
      toolbar={(ctx) => {
        selected = ctx.selected.map((r) => r.name).sort()
        return null
      }}
    />,
  )
const rowCheckbox = (position: number) => screen.getAllByRole('checkbox')[position]!

describe('DataTable selection and reset', () => {
  beforeEach(() => localStorage.clear())
  afterEach(cleanup)

  it('Shift-click ticks the rows between the two clicks as shown, on a sorted table', () => {
    renderTable()
    fireEvent.click(rowCheckbox(1))
    fireEvent.pointerDown(rowCheckbox(3), { shiftKey: true })
    fireEvent.click(rowCheckbox(3))
    expect(selected).toEqual(['n30', 'n40', 'n50'])
  })

  it('leaves a ticked row out of bulk actions while a search hides it', async () => {
    renderTable()
    fireEvent.click(rowCheckbox(1))
    expect(selected).toEqual(['n50'])
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'n10' } })
    await waitFor(() => expect(selected).toEqual([]))
  })

  it('does not bring ticks back on the next visit', async () => {
    localStorage.setItem('wt-table:selection-test', JSON.stringify({ rowSelection: { id50: true } }))
    renderTable()
    expect(selected).toEqual([])
    fireEvent.click(rowCheckbox(1))
    await waitFor(() => expect(localStorage.getItem('wt-table:selection-test')).toContain('pageSize'))
    expect(localStorage.getItem('wt-table:selection-test')).not.toContain('rowSelection')
  })

  it('Reset layout keeps columns hidden by default hidden', () => {
    renderTable()
    fireEvent.click(screen.getByLabelText('Reset layout'))
    expect(screen.queryByText('Note')).toBeNull()
  })
})
