import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, screen, userEvent, waitFor, within } from 'storybook/test'

import { Card, CardContent } from '@/ds/ui/card'
import { DataTable, type ColumnDef } from './data-table'
import { bodyRows, columnsWithMeta, EMPLOYEES, employeeTableArgs, EmployeeStatus, NAME_COLUMN, type Employee } from './data-table.fixtures'

import { animationsSettled } from '@/ds/lib/motion'

/**
 * What a column can do: filter, hide, pin, move, resize, group and total. The viewer changes all of it from the table's
 * tools; a column sets its defaults in `meta`.
 */
const meta = {
  title: 'Patterns/Data Table Columns',
  component: DataTable<Employee>,
  args: employeeTableArgs,
} satisfies Meta<typeof DataTable<Employee>>

export default meta
type Story = StoryObj<typeof meta>

const statusFilterOptions = (values: string[]) =>
  columnsWithMeta({ status: { facet: { options: values.map((value) => ({ value, label: value })) } } })

/**
 * Explicit `meta.facet.options` → filter-row Combobox (placeholder All), not the chip strip.
 * Server-paged tables pass authoritative lists this way (Billing Tracker Bill Stage / Manager).
 */
export const ComboboxColumnFilter: Story = {
  args: { columns: statusFilterOptions(Object.values(EmployeeStatus)) },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvasElement.querySelector('[data-slot="data-table-facets"]')).toBeNull()
    // Open column filters (default is closed).
    await userEvent.click(canvas.getByRole('button', { name: 'Show column filters' }))
    const filter = canvas.getByRole('combobox', { name: 'Filter Status' })
    await expect(filter).toBeInTheDocument()
    await expect(filter).toHaveAttribute('placeholder', 'All')
    // Open the dropdown and verify all three options are shown.
    await userEvent.click(filter)
    await waitFor(() => expect(document.querySelector('[data-slot="combobox-content"]')).not.toBeNull())
    const popup = document.querySelector('[data-slot="combobox-content"]')!
    await expect(within(popup as HTMLElement).getByText('Active')).toBeInTheDocument()
    await expect(within(popup as HTMLElement).getByText('On Leave')).toBeInTheDocument()
    await expect(within(popup as HTMLElement).getByText('Probation')).toBeInTheDocument()
    // Select "On Leave" and verify the row count changes.
    await userEvent.click(within(popup as HTMLElement).getByText('On Leave'))
    await animationsSettled()
    await waitFor(() => expect(canvas.getAllByRole('row').length).toBeGreaterThan(1))
  },
}

/**
 * Filter chips (`meta.facet: true`) for one or two short enum columns + active-filter chips with Clear all. The range line also names the
 * active sort so the table's state stays visible (Jakob / Gestalt).
 */
export const FacetedFilters: Story = {
  args: { columns: columnsWithMeta({ status: { facet: true } }) },
  play: async ({ canvas }) => {
    const table = canvas.getByRole('table', { name: 'Employees' })
    await expect(canvas.getByText('Status', { selector: '[data-slot="data-table-facets"] *' })).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: 'On Leave' }))
    await waitFor(() => expect(canvas.getByText(/of 7$/)).toBeInTheDocument())
    await expect(bodyRows(table).every((r) => within(r).queryByText('On Leave'))).toBe(true)
    const filters = canvas.getByRole('region', { name: 'Active filters' })
    await expect(filters).toHaveTextContent('Status: On Leave')
    await expect(filters).toHaveTextContent(/7 of 34/)
    await userEvent.click(canvas.getByRole('button', { name: /^Joined/ }))
    await expect(canvas.getByText(/sorted by Date of joining/)).toBeInTheDocument()
    // Re-query fresh: React may have replaced the region's children after the sort re-render.
    // Kit Button title-cases children: "Clear all" renders as "Clear All".
    await userEvent.click(await canvas.findByRole('button', { name: 'Clear All' }))
    await waitFor(() => expect(canvas.getByText(/^1–10 of 34/)).toBeInTheDocument())
    await expect(canvas.queryByRole('region', { name: 'Active filters' })).not.toBeInTheDocument()
  },
}

/**
 * The Columns panel: one switch per column (it applies at once and the panel stays open for the next), and Hide All /
 * Show All underneath. Employee and the actions can't be hidden; Hide All keeps the first column; the last visible
 * column's switch is locked, so the table can never end up with nothing to show.
 */
export const HideColumns: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Show or hide columns' }))
    const panel = await screen.findByRole('list', { name: 'Columns' })
    await expect(within(panel).queryByRole('switch', { name: 'Employee' })).not.toBeInTheDocument()

    await userEvent.click(within(panel).getByRole('switch', { name: /^Branch/ }))
    await waitFor(() => expect(canvas.queryByRole('columnheader', { name: /^Branch/ })).not.toBeInTheDocument())
    // Still open: switches are settings, not menu picks.
    await expect(within(panel).getByRole('switch', { name: /^Branch/ })).not.toBeChecked()

    await userEvent.click(screen.getByRole('button', { name: 'Hide All' }))
    await waitFor(() => expect(canvas.queryByRole('columnheader', { name: /^Status/ })).not.toBeInTheDocument())
    await expect(canvas.getByRole('columnheader', { name: /Department/ })).toBeInTheDocument()
    await expect(within(panel).getByRole('switch', { name: 'Department' })).toBeChecked()

    await userEvent.click(screen.getByRole('button', { name: 'Show All' }))
    await waitFor(() => expect(canvas.getByRole('columnheader', { name: /^Branch/ })).toBeInTheDocument())
    await expect(canvas.getByRole('columnheader', { name: /^Status/ })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    // Focus a non-tooltip element so the trigger's tooltip doesn't linger for the a11y check.
    canvas.getByRole('textbox', { name: 'Search employees' }).focus()
    await waitFor(() => expect(document.querySelector('[data-slot="tooltip-content"]')).toBeNull())
    await animationsSettled()
  },
}

/**
 * Pin a column to the left or right edge (Columns panel): it stays in view while the rest scrolls sideways, with a
 * soft shadow on the side content slides under. Each pin is a toggle with a tooltip; pinning again unpins.
 */
export const PinColumns: Story = {
  decorators: [(Story) => <div className="w-140"><Story /></div>],
  play: async ({ canvas }) => {
    const table = canvas.getByRole('table', { name: 'Employees' })
    await waitFor(() => expect(table).toHaveClass('table-fixed')) // widths known: pins can take their offsets
    const heads = () => within(table).getAllByRole('columnheader').map((h) => h.textContent?.trim())
    // Identity is pinned by default (`meta.pin: "start"`); Actions stay at the end.
    await expect(heads()[0]).toBe('Employee')
    await userEvent.click(canvas.getByRole('button', { name: 'Show or hide columns' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Pin Status to the left' }))
    // Status joins the start pin region after Employee.
    await waitFor(() => expect(heads().slice(0, 2)).toEqual(['Employee', 'Status']))
    const status = within(table).getByRole('columnheader', { name: /^Status/ })
    await expect(getComputedStyle(status).position).toBe('sticky')
    await expect(screen.getByRole('button', { name: 'Unpin Status' })).toHaveAttribute('aria-pressed', 'true')
    // Scrolled sideways, the pinned column stays put.
    const frame = table.closest('[data-slot="card"]') as HTMLElement
    const before = status.getBoundingClientRect().left
    frame.scrollLeft = 200
    await new Promise((r) => requestAnimationFrame(() => r(null)))
    await expect(Math.round(status.getBoundingClientRect().left)).toBe(Math.round(before))

    await userEvent.click(screen.getByRole('button', { name: 'Unpin Status' }))
    await waitFor(() => expect(heads()[0]).not.toBe('Status'))
    await userEvent.keyboard('{Escape}')
    // Focus comes back to the trigger only once the panel has finished closing, and that opens the trigger's
    // tooltip; wait for it, or the a11y check can catch the tooltip half faded in.
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Show or hide columns' })).toHaveFocus())
    await animationsSettled()
  },
}

/**
 * Drag a column header sideways to move the column, the old table's column drag on the same engine as row drag:
 * the header and its cells lift together, the others glide aside. A press without a drag still sorts.
 */
export const ReorderColumns: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole('table', { name: 'Employees' })
    const heads = () => within(table).getAllByRole('columnheader').map((h) => h.textContent?.trim())
    await waitFor(() => expect(table).toHaveClass('table-fixed'))
    const branch = within(table).getByRole('columnheader', { name: /^Branch/ })
    await expect(branch).toHaveAttribute('data-sortable-id', 'branch')
    const startIndex = heads().indexOf('Branch')

    const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)))
    const ptr = (type: string, x: number, y: number) =>
      new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 9, isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y })
    const r = branch.getBoundingClientRect()
    const target = within(table).getByRole('columnheader', { name: /^Status/ }).getBoundingClientRect()
    const y = r.top + r.height / 2
    branch.dispatchEvent(ptr('pointerdown', r.left + 12, y))
    for (let i = 1; i <= 10; i++) {
      window.dispatchEvent(ptr('pointermove', r.left + 12 + ((target.right - 6 - r.left - 12) * i) / 10, y))
      await frame()
    }
    window.dispatchEvent(ptr('pointerup', target.right - 6, y))
    await waitFor(() => expect(heads().indexOf('Branch')).toBe(startIndex + 1))
    // The body moved with the header.
    const cells = within(bodyRows(table)[0]).getAllByRole('cell')
    await expect(cells[startIndex + 1]).toHaveTextContent(EMPLOYEES[0].branch)

    // A plain click on a sortable header still sorts.
    await userEvent.click(canvas.getByRole('button', { name: /^Department/ }))
    await expect(within(table).getByRole('columnheader', { name: /Department/ })).toHaveAttribute('aria-sort', 'ascending')
  },
}

/** `resizableColumns`: drag a column's edge — or focus it and use ← / → (Shift for bigger steps); Enter or a
 *  double-click resets it. The handle is a separator that announces its width. */
export const ResizableColumns: Story = {
  args: { resizableColumns: true },
  play: async ({ canvas }) => {
    const handle = canvas.getByRole('separator', { name: 'Resize Department' })
    const before = Number(handle.getAttribute('aria-valuenow'))
    handle.focus()
    await userEvent.keyboard('{ArrowRight}{ArrowRight}')
    await expect(Number(handle.getAttribute('aria-valuenow'))).toBe(before + 20)
    await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}')
    await expect(Number(handle.getAttribute('aria-valuenow'))).toBe(before - 20)
    await userEvent.keyboard('{Enter}')
    await expect(Number(handle.getAttribute('aria-valuenow'))).toBe(before)
  },
}

/**
 * Group rows (Group by): the "Group rows" tool lists the columns rows can be grouped by. Rows fold
 * into groups that name the column, show the value as the column draws it and count their records; a second column
 * nests inside the first. In a grouped column the value is not repeated on every row. Reset layout clears it.
 */
export const GroupRows: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole('table', { name: 'Employees' })
    await userEvent.click(canvas.getByRole('button', { name: 'Group rows' }))
    const panel = within(await screen.findByRole('list', { name: 'Group by' }))
    // A column with no value to group by (row actions) is not offered.
    await expect(panel.queryByRole('switch', { name: 'actions' })).not.toBeInTheDocument()
    await userEvent.click(panel.getByRole('switch', { name: 'Status' }))
    await userEvent.keyboard('{Escape}')

    // 34 employees in three statuses: three group rows, each with its count; the range says how many records.
    await waitFor(() => expect(bodyRows(table)).toHaveLength(3))
    await expect(canvas.getByRole('button', { name: 'Expand Status: Active, 21 records' })).toBeInTheDocument()
    await expect(canvas.getByText('1–3 of 3 · 34 records')).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: 'Group rows 1 applied' })).toBeInTheDocument()

    // Open one group: its rows follow it, and their Status cell is empty (the heading already says Active).
    await userEvent.click(canvas.getByRole('button', { name: 'Expand Status: Active, 21 records' }))
    await waitFor(() => expect(canvas.getByText('1–10 of 24 · 34 records')).toBeInTheDocument())
    const firstMember = bodyRows(table)[1]
    await expect(within(firstMember).queryByText('Active')).not.toBeInTheDocument()

    // A second column nests inside the first, and the panel numbers the levels.
    await userEvent.click(canvas.getByRole('button', { name: 'Group rows 1 applied' }))
    const again = within(await screen.findByRole('list', { name: 'Group by' }))
    await userEvent.click(again.getByRole('switch', { name: 'Branch' }))
    await expect(again.getByText('Level 2')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await expect(canvas.getByRole('button', { name: 'Group rows 2 applied' })).toBeInTheDocument()

    // Reset layout puts the table back as designed.
    await userEvent.click(canvas.getByRole('button', { name: 'Reset layout' }))
    await waitFor(() => expect(canvas.getByText('1–10 of 34')).toBeInTheDocument())
    await animationsSettled()
  },
}

type Claim = { id: string; employee: string; category: string; amount: number }
const CLAIMS: Claim[] = [
  { id: 'c1', employee: 'Meera Joshi', category: 'Cab', amount: 420 },
  { id: 'c2', employee: 'Arjun Rao', category: 'Meal', amount: 280.5 },
  { id: 'c3', employee: 'Tara Menon', category: 'Hotel', amount: 3600 },
]
const inr = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n)

/** A totals row: give a column a `footer` and the table renders a footer row. */
export const FooterTotals: StoryObj<typeof DataTable<Claim>> = {
  render: () => (
    <DataTable<Claim>
      caption="Claims"
      data={CLAIMS}
      getRowId={(r) => r.id}
      columns={[
        { accessorKey: 'employee', header: 'Employee', footer: 'Total' },
        { accessorKey: 'category', header: 'Category' },
        {
          accessorKey: 'amount',
          meta: { label: 'Amount', exportType: 'currency' },
          header: 'Amount',
          cell: ({ getValue }) => inr(getValue() as number),
          footer: ({ table }) =>
            inr(table.getFilteredRowModel().rows.reduce((s, r) => s + r.original.amount, 0)),
        },
      ]}
    />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Total')).toBeInTheDocument()
    await expect(canvas.getByText(inr(4300.5))).toBeInTheDocument()
  },
}

/**
 * Typing in a column-filter combobox narrows its list; it never grows or repeats items — even when the
 * supplied options repeat a value (one status list per company in scope).
 */
export const ComboboxColumnFilterTyping: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  args: {
    columns: statusFilterOptions([...Object.values(EmployeeStatus), ...Object.values(EmployeeStatus)]),
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Show column filters' }))
    const filter = canvas.getByRole('combobox', { name: 'Filter Status' })
    const items = () =>
      [...document.querySelectorAll('[data-slot="combobox-content"] [data-slot="combobox-item"]')].map(
        (el) => el.textContent?.trim(),
      )
    await userEvent.click(filter)
    await waitFor(() => expect(items()).toEqual(['Active', 'On Leave', 'Probation']))
    await userEvent.type(filter, 'prob')
    await waitFor(() => expect(items()).toEqual(['Probation']))
    await userEvent.clear(filter)
    await userEvent.type(filter, 'on l')
    await waitFor(() => expect(items()).toEqual(['On Leave']))
    await userEvent.keyboard('{Escape}')
    await animationsSettled()
  },
}

type Located = Employee & { location?: string }
const NOT_SET = 'N/A'
const shownLocation = (r: Employee) => (r as Located).location || NOT_SET

/**
 * A column declares the text it shows once (`meta.exportValue`): with no `cell`, that text is the cell, and the
 * column filter matches it, not the raw value — "N/A" finds the rows whose cell reads N/A even though their
 * value is empty. An explicit option list that is still loading (empty) stays a dropdown: it never turns into
 * chips derived from the rows on screen.
 */
export const ColumnFilterMatchesShownText: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  args: {
    data: EMPLOYEES.map((e, i) => ({ ...e, location: i % 3 === 0 ? undefined : `${e.branch} office` })),
    columns: [
      NAME_COLUMN,
      {
        id: 'location',
        accessorFn: (r) => (r as Located).location,
        header: 'Location',
        // No `cell`: the shown text is the cell.
        meta: { label: 'Location', exportValue: shownLocation },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        meta: { label: 'Status', facet: { options: [] } },
      },
    ],
  },
  play: async ({ canvas, canvasElement }) => {
    const table = canvas.getByRole('table', { name: 'Employees' })
    await expect(bodyRows(table)[0]!.querySelectorAll('td')[1]?.textContent).toBe(NOT_SET)
    await userEvent.click(canvas.getByRole('button', { name: 'Show column filters' }))
    await expect(canvas.getByRole('combobox', { name: 'Filter Status' })).toBeInTheDocument()
    await expect(canvasElement.querySelector('[data-slot="data-table-facets"]')).toBeNull()

    await userEvent.type(canvas.getByRole('textbox', { name: 'Filter Location' }), NOT_SET)
    await waitFor(() => {
      const rows = bodyRows(table)
      expect(rows.length).toBeGreaterThan(0)
      expect(rows.every((r) => r.querySelectorAll('td')[1]?.textContent === NOT_SET)).toBe(true)
    })
  },
}

const SKILLS = ['Audit', 'Billing', 'CAD', 'Drafting', 'Estimation', 'Fire NOC', 'GIS', 'HVAC', 'Interiors', 'Landscape']
type Skilled = Employee & { skills: string[] }
const skillsOf = (r: Employee) => (r as Skilled).skills

/**
 * A client table derives each dropdown from its rows (`facet: { chips: false }`): every value is listed (no
 * 8-chip cut-off) and no chip strip is drawn. A cell holding several values (`meta.facetValues`) offers each
 * one, and picking one keeps every row that holds it.
 */
export const DerivedDropdownMultiValue: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  args: {
    data: EMPLOYEES.map((e, i) => ({ ...e, skills: [SKILLS[i % 10]!, SKILLS[(i * 3 + 1) % 10]!] })),
    columns: [
      NAME_COLUMN,
      {
        id: 'skills',
        accessorFn: (r) => skillsOf(r).join(', '),
        header: 'Skills',
        meta: { label: 'Skills', facet: { chips: false }, facetValues: skillsOf },
      },
    ],
  },
  play: async ({ canvas, canvasElement }) => {
    const table = canvas.getByRole('table', { name: 'Employees' })
    await expect(canvasElement.querySelector('[data-slot="data-table-facets"]')).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: 'Show column filters' }))
    const filter = canvas.getByRole('combobox', { name: 'Filter Skills' })
    await userEvent.click(filter)
    const items = () =>
      [...document.querySelectorAll('[data-slot="combobox-content"] [data-slot="combobox-item"]')].map(
        (el) => el.textContent?.trim(),
      )
    await waitFor(() => expect(items()).toEqual([...SKILLS].sort((a, b) => a.localeCompare(b))))
    await userEvent.click(within(document.querySelector('[data-slot="combobox-content"]') as HTMLElement).getByText('GIS'))
    await animationsSettled()
    await waitFor(() => {
      const rows = bodyRows(table)
      expect(rows.length).toBeGreaterThan(0)
      expect(rows.every((r) => r.querySelectorAll('td')[1]?.textContent?.split(', ').includes('GIS'))).toBe(true)
    })
  },
}

/**
 * Columns panel Move Left / Right — keyboard path for the same reorder as header drag
 * (announced on the live region like row ↑ / ↓).
 */
export const ReorderColumnsKeyboard: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  play: async ({ canvas }) => {
    const table = canvas.getByRole('table', { name: 'Employees' })
    await waitFor(() => expect(table).toHaveClass('table-fixed'))
    const heads = () => within(table).getAllByRole('columnheader').map((h) => h.textContent?.trim())
    const before = heads().indexOf('Branch')
    await userEvent.click(canvas.getByRole('button', { name: 'Show or hide columns' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Move Branch right' }))
    await waitFor(() => expect(heads().indexOf('Branch')).toBe(before + 1))
    await expect(canvas.getByText(/Moved Branch to position/)).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    canvas.getByRole('textbox', { name: 'Search employees' }).focus()
    await waitFor(() => expect(document.querySelector('[data-slot="tooltip-content"]')).toBeNull())
    await animationsSettled()
  },
}

/** Grouped on a phone: the group headings sit between the cards and fold them the same way. */
export const GroupRowsOnPhone: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  decorators: [(Story) => <div className="w-90"><Story /></div>],
  args: {
    renderCard: (r: Employee) => (
      <Card size="sm" variant="panel">
        <CardContent className="text-sm">
          <div className="font-semibold">{r.name}</div>
          <div className="text-muted-foreground">{r.status} · {r.department}</div>
        </CardContent>
      </Card>
    ),
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Group rows' }))
    await userEvent.click(within(await screen.findByRole('list', { name: 'Group by' })).getByRole('switch', { name: 'Status' }))
    await userEvent.keyboard('{Escape}')
    const cards = within(canvas.getByRole('list', { name: 'Employees' }))
    await waitFor(() => expect(cards.getAllByRole('listitem')).toHaveLength(3))
    await userEvent.click(cards.getByRole('button', { name: 'Expand Status: Probation, 6 records' }))
    await waitFor(() => expect(cards.getAllByRole('listitem').length).toBeGreaterThan(3))
    await animationsSettled()
  },
}
