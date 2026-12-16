import type { Meta, StoryObj } from '@storybook/react-vite'
// StoryObj used without required args — render owns the tree.
import { expect, fn, userEvent } from 'storybook/test'
import { Button } from '@/ds/ui/button'
import { DataTable, type ColumnDef } from './data-table'
import { DataTableExport, registerDataTableExportButton } from './data-table-export'

type Row = { id: string; name: string; amount: number }

const ROWS: Row[] = [
  { id: '1', name: 'Travel', amount: 1200 },
  { id: '2', name: 'Meals', amount: 450 },
]

const COLUMNS: ColumnDef<Row, any>[] = [
  // No `meta.label`: the export falls back to the header text.
  { accessorKey: 'name', header: 'Category' },
  {
    accessorKey: 'amount',
    meta: { label: 'Amount', exportType: 'currency', exportTotal: true },
    header: 'Amount',
    cell: ({ getValue }) => String(getValue()),
  },
]

const onExport = fn()

// The stand-in the story registers. `outline` because that is what the app's real ExportButton
// renders in its text form (modules/common/components/ExportButton), so the story shows the shape
// a screen actually gets — and a kit Button, not a bare one, since this file is scanned by
// src/ds/consistency.test.ts like any other.
registerDataTableExportButton((props) => (
  <Button
    variant="outline"
    disabled={props.disabled}
    onClick={() => onExport({ rows: props.data.length, cols: props.columns.length, filename: props.filename })}
  >
    {props.label ?? 'Export'}
  </Button>
))

const meta = {
  title: 'Patterns/Data Table Export',
  component: DataTableExport,
} satisfies Meta<typeof DataTableExport>

export default meta

/** Toolbar export uses visible columns + filtered rows (stub ExportButton in Storybook). */
export const InToolbar: StoryObj<typeof DataTableExport> = {
  render: () => (
    <DataTable
      caption="Claims"
      data={ROWS}
      getRowId={(r) => r.id}
      columns={COLUMNS}
      toolbar={(ctx) => <DataTableExport columns={COLUMNS} ctx={ctx} filename="Claims" />}
    />
  ),
  play: async ({ canvasElement }) => {
    const btn = canvasElement.querySelector('button')
    expect(btn).toBeTruthy()
    await userEvent.click(btn!)
    expect(onExport).toHaveBeenCalledWith(expect.objectContaining({ rows: 2, cols: 2 }))
  },
}
