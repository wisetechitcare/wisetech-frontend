// @vitest-environment jsdom
import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { DataTable, type ColumnDef } from './data-table'

type Row = { id: string; name: string }
const ROWS: Row[] = [{ id: '1', name: 'Row' }]
const COLUMNS: ColumnDef<Row>[] = [
  { accessorKey: 'name', header: 'Name' },
  { id: 'actions', header: 'Actions', cell: () => 'Edit', meta: { pin: 'end' } },
]

const viewport = (phone: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: phone && query.includes('max-width'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))

const actionsCell = () => screen.getByText('Edit').closest('td') as HTMLElement
const renderTable = () => render(<DataTable<Row> caption="T" columns={COLUMNS} data={ROWS} getRowId={(r) => r.id} />)

describe('DataTable column pinning', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('keeps row actions at the right edge on a wide screen', () => {
    viewport(false)
    renderTable()
    expect(actionsCell().className).toContain('sticky')
  })

  it('lets row actions scroll on a phone, where a pinned column hides the data', () => {
    viewport(true)
    renderTable()
    expect(actionsCell().className).not.toContain('sticky')
  })

  it('keeps each filter box under its own heading when a middle column is pinned', () => {
    viewport(false)
    const columns: ColumnDef<Row>[] = [
      { accessorKey: 'id', header: 'Code' },
      { accessorKey: 'name', header: 'Name', meta: { pin: 'start' } },
    ]
    render(<DataTable<Row> caption="T" columns={columns} data={ROWS} getRowId={(r) => r.id} initialFiltersOpen />)
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Name', 'Code'])
    expect(screen.getAllByRole('textbox', { name: /^Filter/ }).map((i) => i.getAttribute('aria-label'))).toEqual(['Filter Name', 'Filter Code'])
  })
})
