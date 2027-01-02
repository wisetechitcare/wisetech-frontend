import { describe, expect, it } from 'vitest'
import { columnLabel } from './data-table-features'

const column = (columnDef: { header?: unknown; meta?: unknown }) => ({ id: 'ctc', columnDef })

describe('columnLabel', () => {
  it('names a column as its heading reads', () => {
    expect(columnLabel(column({ header: 'Expected CTC' }))).toBe('Expected CTC')
  })

  it('lets meta.label override the heading', () => {
    expect(columnLabel(column({ header: 'CTC', meta: { label: 'Expected CTC (per year)' } }))).toBe('Expected CTC (per year)')
  })

  it('falls back to the id when the heading is not text', () => {
    expect(columnLabel(column({ header: () => null }))).toBe('ctc')
    expect(columnLabel(column({ header: '  ' }))).toBe('ctc')
  })
})
