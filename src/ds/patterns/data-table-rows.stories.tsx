import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import Button from '@/components/common/button/Button'
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants'
import { DataTable } from './data-table'
import { bodyRows, EMPLOYEES, employeeTableArgs, EmployeeStatus, NAME_COLUMN, type Employee } from './data-table.fixtures'

import { animationsSettled } from '@/ds/lib/motion'
import { formatDate } from '@/utils/dateFormats'

/**
 * What a row can do: be ticked for bulk actions, open its record, show a state, unfold details, and be dragged into order.
 */
const meta = {
  title: 'Patterns/Data Table Rows',
  component: DataTable<Employee>,
  args: employeeTableArgs,
} satisfies Meta<typeof DataTable<Employee>>

export default meta
type Story = StoryObj<typeof meta>

const onBulk = fn()

/** Selecting rows swaps the toolbar for the bulk-action bar. */
export const BulkSelection: Story = {
  beforeEach: () => onBulk.mockReset(),
  args: {
    selectable: true,
    selectionActions: (rows, clear) => (
      <>
        <Button size={ButtonSize.SM} onClick={() => { onBulk(rows.map((r) => r.id)); clear() }}>Send payslips</Button>
        <Button size={ButtonSize.SM} variant={ButtonVariant.OUTLINE}>Export selected</Button>
      </>
    ),
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Select row 1' }))
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Select row 2' }))
    await expect(canvas.getByRole('region', { name: 'Selection in Employees' })).toHaveTextContent('2 selected')
    await userEvent.click(canvas.getByRole('button', { name: 'Send Payslips' }))
    await expect(onBulk).toHaveBeenCalledWith(['1', '2'])
    await waitFor(() => expect(canvas.queryByRole('region', { name: 'Selection in Employees' })).not.toBeInTheDocument())
  },
}

/**
 * Only some rows can be selected (e.g. only batches with money still owed join a payment run): the others show a
 * disabled checkbox, and "select all" skips them.
 */
export const SomeRowsSelectable: Story = {
  args: {
    selectable: true,
    canSelectRow: (r: Employee) => r.status === EmployeeStatus.ACTIVE,
    selectionActions: (rows) => <Button size={ButtonSize.SM}>Notify {rows.length}</Button>,
  },
  play: async ({ canvas }) => {
    const table = canvas.getByRole('table', { name: 'Employees' })
    const rows = bodyRows(table)
    const activeOnPage = rows.filter((r) => within(r).queryByText('Active')).length
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Select all rows on this page' }))
    await expect(canvas.getByRole('region', { name: 'Selection in Employees' })).toHaveTextContent(`${activeOnPage} selected`)
    const notSelectable = rows.find((r) => !within(r).queryByText('Active'))!
    // Base UI's checkbox is role="checkbox" with aria-disabled (the native input is hidden) — as the Checkbox story.
    await expect(within(notSelectable).getByRole('checkbox')).toHaveAttribute('aria-disabled', 'true')
  },
}

const onOpen = fn()

/** `initialSorting` opens newest first; `onRowClick` opens a record from anywhere on the row (or Enter). */
export const ClickableRowsSorted: Story = {
  args: {
    initialSorting: [{ id: 'joined', desc: true }],
    onRowClick: (r: Employee) => onOpen(r.id),
    rowLabel: (r: Employee) => `Open ${r.name}`,
  },
  beforeEach: () => onOpen.mockReset(),
  play: async ({ canvas }) => {
    const table = canvas.getByRole('table', { name: 'Employees' })
    await expect(canvas.getByRole('columnheader', { name: /Joined/ })).toHaveAttribute('aria-sort', 'descending')
    const first = bodyRows(table)[0]
    await userEvent.click(within(first).getAllByRole('cell')[1])
    await expect(onOpen).toHaveBeenCalledTimes(1)
    // A control inside the row keeps its own click.
    await userEvent.click(within(first).getByRole('button', { name: /Actions for/ }))
    await expect(onOpen).toHaveBeenCalledTimes(1)
    await userEvent.keyboard('{Escape}')
    first.focus()
    await userEvent.keyboard('{Enter}')
    await expect(onOpen).toHaveBeenCalledTimes(2)
    await animationsSettled()
  },
}

/** `rowTone` tints a row by its state — here people on probation (warning) and on leave (info). */
export const TonedRows: Story = {
  args: {
    rowTone: (r: Employee) => (r.status === EmployeeStatus.PROBATION ? 'warning' : r.status === EmployeeStatus.ON_LEAVE ? 'info' : undefined),
  },
  play: async ({ canvasElement }) => {
    const toned = canvasElement.querySelector('tbody tr[data-tone]')!
    // The coloured edge shows on the pinned first cell too.
    await expect(getComputedStyle(toned.querySelector('td')!, '::before').width).toBe('3px')
  },
}

/** `renderDetail`: a chevron per row opens a panel under it. */
export const ExpandableRows: Story = {
  args: {
    renderDetail: (r: Employee) => (
      <p className="text-sm">
        {r.name} joined on {formatDate(r.joined)} as {r.designation}, {r.branch}.
      </p>
    ),
  },
  play: async ({ canvas }) => {
    const toggle = canvas.getAllByRole('button', { name: 'Show details' })[0]
    await userEvent.click(toggle)
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(canvas.getByText(/joined on/)).toBeInTheDocument()
    await userEvent.click(toggle)
    await expect(canvas.queryByText(/joined on/)).toBeNull()
    // The chevron's tooltip fades out after the click; the a11y check must not catch it half gone.
    await animationsSettled()
  },
}

function ReorderableTable(props: React.ComponentProps<typeof DataTable<Employee>>) {
  const [rows, setRows] = React.useState<Employee[]>(props.data)
  const byId = React.useMemo(() => new Map(props.data.map((r) => [r.id, r])), [props.data])
  return (
    <DataTable
      {...props}
      data={rows}
      rowReorder={{ onReorder: (ids) => setRows(ids.map((id) => byId.get(id)!)) }}
    />
  )
}

/**
 * Draggable rows: drag a row by its grip (mouse or touch), or focus the grip and press ↑ / ↓ — each move is
 * announced. `onReorder` gets the full id order to persist. Reordering pauses while the table is sorted or
 * searched, since the order on screen is then not the stored order. The same drag engine as the Task board.
 */
export const ReorderableRows: Story = {
  render: (args) => <ReorderableTable {...args} />,
  play: async ({ canvas }) => {
    const table = canvas.getByRole('table', { name: 'Employees' })
    const first = EMPLOYEES[0].name
    const second = EMPLOYEES[1].name
    await expect(bodyRows(table)[0]).toHaveTextContent(first)
    // Every row is wired to the drag engine, with drag starting only on its grip.
    await expect(bodyRows(table)[0]).toHaveAttribute('data-sortable-id', EMPLOYEES[0].id)

    // Keyboard: the focused grip moves its row and keeps focus as it goes.
    const grip = canvas.getByRole('button', { name: 'Move row 1 of 34' })
    grip.focus()
    await userEvent.keyboard('{ArrowDown}')
    await waitFor(() => expect(bodyRows(table)[0]).toHaveTextContent(second))
    await expect(bodyRows(table)[1]).toHaveTextContent(first)
    await expect(canvas.getByText('Moved to position 2 of 34.')).toBeInTheDocument()
    await waitFor(() => expect(document.activeElement).toHaveAccessibleName('Move row 2 of 34'))
    await userEvent.keyboard('{ArrowUp}')
    await waitFor(() => expect(bodyRows(table)[0]).toHaveTextContent(first))

    // Pointer: press the first grip, drag it below the third row, release — the row lands third.
    const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)))
    const at = (el: Element) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }
    const ptr = (type: string, x: number, y: number) =>
      new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y })
    const from = at(canvas.getByRole('button', { name: 'Move row 1 of 34' }))
    const target = bodyRows(table)[2].getBoundingClientRect()
    canvas.getByRole('button', { name: 'Move row 1 of 34' }).dispatchEvent(ptr('pointerdown', from.x, from.y))
    for (let i = 1; i <= 8; i++) {
      window.dispatchEvent(ptr('pointermove', from.x, from.y + ((target.bottom - 4 - from.y) * i) / 8))
      await frame()
    }
    window.dispatchEvent(ptr('pointerup', from.x, target.bottom - 4))
    await waitFor(() => expect(bodyRows(table)[2]).toHaveTextContent(first))
    await expect(bodyRows(table)[0]).toHaveTextContent(second)
    await expect(canvas.getByText('Moved to position 3 of 34.')).toBeInTheDocument()

    // Sorted: the grips pause.
    await userEvent.click(canvas.getByRole('button', { name: /^Joined/ }))
    for (const g of canvas.getAllByRole('button', { name: /^Move row/ })) await expect(g).toBeDisabled()
  },
}

/**
 * Shift-click a checkbox to select a contiguous range on the current page (Gmail-style).
 */
export const ShiftRangeSelect: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  args: {
    selectable: true,
    selectionActions: (rows) => <Button size={ButtonSize.SM}>Notify {rows.length}</Button>,
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Select row 1' }))
    // Shift-click for range select: dispatch pointerdown with shiftKey then click.
    // userEvent.keyboard('{Shift>}') + userEvent.click does not propagate modifiers
    // to pointer events in the browser test runner (Chromium via dispatchEvent).
    const row3 = canvas.getByRole('checkbox', { name: 'Select row 3' })
    row3.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, shiftKey: true }))
    row3.click()
    await waitFor(() => expect(canvas.getByRole('region', { name: 'Selection in Employees' })).toHaveTextContent('3 selected'))
  },
}

type Configured = Employee & { statusColor?: string }
const STATUS_COLOUR: Record<string, string> = { [EmployeeStatus.ACTIVE]: '#16A34A', [EmployeeStatus.PROBATION]: '#D97706' }

/**
 * A status column declares the row colour once with `meta.tone` as a function of the row — an admin-configured
 * hex here — and every table using that column tints its rows; the page passes no `rowTone`.
 */
export const ColumnToneFromRow: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  args: {
    data: EMPLOYEES.map((e) => ({ ...e, statusColor: STATUS_COLOUR[e.status] })),
    columns: [
      NAME_COLUMN,
      {
        accessorKey: 'status',
        header: 'Status',
        meta: { label: 'Status', tone: (r) => (r as Configured).statusColor },
      },
    ],
  },
  play: async ({ canvas }) => {
    const rows = bodyRows(canvas.getByRole('table', { name: 'Employees' }))
    const statusOf = (row: HTMLElement) => row.querySelectorAll('td')[1]?.textContent
    const coloured = rows.filter((r) => statusOf(r) === EmployeeStatus.ACTIVE)
    const plain = rows.filter((r) => !STATUS_COLOUR[statusOf(r) ?? ''])
    await expect(coloured.length).toBeGreaterThan(0)
    await expect(plain.length).toBeGreaterThan(0)
    for (const row of coloured) {
      await expect(row).toHaveAttribute('data-tone')
      await expect(row.style.getPropertyValue('--tone')).toBe(STATUS_COLOUR[EmployeeStatus.ACTIVE])
    }
    for (const row of plain) await expect(row).not.toHaveAttribute('data-tone')
  },
}
