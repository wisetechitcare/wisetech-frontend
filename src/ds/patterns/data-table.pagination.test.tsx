// @vitest-environment jsdom
import * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DataTable, type ColumnDef } from './data-table'

type R = { id: string; name: string }
const ROWS: R[] = Array.from({ length: 100 }, (_, i) => ({ id: String(i), name: `Row ${i}` }))
const COLUMNS: ColumnDef<R, any>[] = [{ accessorKey: 'name', meta: { label: 'Name' } }]

const onPage2 = () => screen.getByLabelText('Page 2').getAttribute('aria-current') === 'page'

async function goToPage2() {
  await screen.findByLabelText('Page 2')
  await userEvent.click(screen.getByLabelText('Page 2'))
}

describe('DataTable client-side pagination', () => {
  afterEach(cleanup)

  it('stays on page 2 when groupableColumns is off', async () => {
    // A fresh `[]` grouping per render once made the table auto-reset to page 1.
    render(<DataTable<R> caption="T" columns={COLUMNS} data={ROWS} getRowId={(r) => r.id} groupableColumns={false} />)
    await goToPage2()
    await new Promise((r) => setTimeout(r, 250))
    expect(onPage2()).toBe(true)
  })

  it('stays on page 2 with default grouping', async () => {
    render(<DataTable<R> caption="T" columns={COLUMNS} data={ROWS} getRowId={(r) => r.id} />)
    await goToPage2()
    await new Promise((r) => setTimeout(r, 250))
    expect(onPage2()).toBe(true)
  })
})
