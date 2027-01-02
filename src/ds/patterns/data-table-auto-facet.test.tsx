// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { suitsAutoFacet, wantsAutoFacet } from './data-table-auto-facet'
import { DataTable, type ColumnDef } from './data-table'

type Row = { id: string; name: string; org: string; branch: string; status: string }
const MEP = 'WISETECH MEP CONSULTANTS Pvt. Ltd.'
const ASS = 'WISETECH AND ASSOCIATES'
const ROWS: Row[] = [
  { id: 'WT-141', name: 'Abhishek', org: MEP, branch: 'MEP JOGESHWARI', status: '1' },
  { id: 'WT-83', name: 'Akram', org: ASS, branch: 'ASS JOGESHWARI', status: '0' },
  { id: 'WT-73', name: 'Amaan', org: MEP, branch: 'MEP JOGESHWARI', status: '1' },
]
const shown: ColumnDef<Row>['cell'] = ({ getValue }) => String(getValue() || 'N/A')
const COLUMNS: ColumnDef<Row>[] = [
  { accessorKey: 'name', header: 'Name', cell: shown },
  { accessorKey: 'org', header: 'Sub Organization', cell: shown },
  { accessorKey: 'branch', header: 'Branch', cell: shown },
  { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => (getValue() === '1' ? 'Active' : 'Inactive') },
]

beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined,
  }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('automatic dropdown filters', () => {
  it('lists the values of a Sub Organization column and filters by the one picked', async () => {
    render(<DataTable<Row> caption="T" columns={COLUMNS} data={ROWS} getRowId={(r) => r.id} />)
    fireEvent.click(screen.getByRole('button', { name: 'Show column filters' }))
    const filter = screen.getByRole('combobox', { name: 'Filter Sub Organization' })
    expect(screen.getByRole('combobox', { name: 'Filter Branch' })).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Filter Name' })).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Filter Status' })).toBeTruthy()

    act(() => filter.focus())
    fireEvent.keyDown(filter, { key: 'ArrowDown' })
    await waitFor(() => expect(document.querySelectorAll('[data-slot="combobox-item"]')).toHaveLength(2), {
      onTimeout: () => new Error('the dropdown did not open'),
    })
    const options = [...document.querySelectorAll('[data-slot="combobox-item"]')]
    expect(options.map((o) => o.textContent)).toEqual([ASS, MEP])
    fireEvent.click(options[0]!)
    await waitFor(() => expect(screen.queryByText('Abhishek')).toBeNull())
    expect(screen.getByText('Akram')).toBeTruthy()
  })

  it('leaves the filters of a screen that controls them alone', () => {
    render(
      <DataTable<Row> caption="T" columns={COLUMNS} data={ROWS} getRowId={(r) => r.id} columnFilters={[]} onColumnFiltersChange={() => undefined} />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Show column filters' }))
    expect(screen.getByRole('textbox', { name: 'Filter Branch' })).toBeTruthy()
  })
})

describe('which columns qualify', () => {
  const column = (header: string, rest: Partial<ColumnDef<Row>> = {}) => ({ accessorKey: 'name', header, ...rest }) as ColumnDef<Row>

  it('goes by the header, and a column can opt out', () => {
    for (const h of ['Sub Organization', 'Department', 'Branch Name', 'Lead Status', 'Leave Type', 'Assigned To']) expect(wantsAutoFacet(column(h)), h).toBe(true)
    for (const h of ['ID', 'Name', 'Company Phone Number', 'Basic Salary', 'Date']) expect(wantsAutoFacet(column(h)), h).toBe(false)
    expect(wantsAutoFacet(column('Branch', { meta: { facet: false } }))).toBe(false)
  })

  it('refuses stored codes, joined lists and long unique lists', () => {
    const own = { cell: shown }
    expect(suitsAutoFacet(column('Status', own), new Set(['PENDING']), 9)).toBe(false)
    expect(suitsAutoFacet(column('Status'), new Set(['PENDING']), 9)).toBe(true)
    expect(suitsAutoFacet(column('Status', own), new Set(['Pending', 'Paid']), 9)).toBe(true)
    expect(suitsAutoFacet(column('Assigned To', own), new Set(['Asha, Ravi']), 9)).toBe(false)
    expect(suitsAutoFacet(column('Company'), new Set(Array.from({ length: 40 }, (_, i) => `Co ${i}`)), 40)).toBe(false)
  })
})
