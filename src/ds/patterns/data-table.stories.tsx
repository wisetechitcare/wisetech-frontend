import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { PaginationState, SortingState } from '@tanstack/react-table'
import { ChevronDown, Download, UserPlus } from 'lucide-react'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import Button from '@/components/common/button/Button'
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants'
import { Card, CardContent } from '@/ds/ui/card'
import { DataTable } from './data-table'
import { bodyRows, EMPLOYEES, employeeTableArgs, onRowAction, type Employee } from './data-table.fixtures'
import { EmptyState } from './empty-state'

import { animationsSettled } from '@/ds/lib/motion'

/**
 * The one data table: use it for every list of records. Build columns with the factories in
 * `src/app/modules/common/components/table/columns.tsx` and pass a `stateKey` so the viewer's layout is remembered.
 * Column options are under Data Table Columns, row options under Data Table Rows. For a few fixed rows with no search,
 * sort or pages, use Table.
 */
const meta = {
  title: 'Patterns/Data Table',
  component: DataTable<Employee>,
  args: {
    ...employeeTableArgs,
    toolbar: <Button variant={ButtonVariant.OUTLINE} startIcon={<Download aria-hidden />} endIcon={<ChevronDown aria-hidden />}>Export</Button>,
  },
} satisfies Meta<typeof DataTable<Employee>>

export default meta
type Story = StoryObj<typeof meta>

/** What most screens show: search, export and the table tools above; sortable, resizable columns; pages below. */
export const Default: Story = {}

function ServerPagedTable(props: React.ComponentProps<typeof DataTable<Employee>>) {
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize: 10 })
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [search, setSearch] = React.useState<string>('')
  // Stands in for the endpoint: it searches, sorts and returns one page plus the total.
  const matches = props.data.filter((r) => r.name.toLowerCase().includes(search.toLowerCase()))
  const [sort] = sorting
  if (sort) {
    const key = sort.id as keyof Employee
    matches.sort((a, b) => a[key].localeCompare(b[key]) * (sort.desc ? -1 : 1))
  }
  const start = pagination.pageIndex * pagination.pageSize
  return (
    <DataTable
      {...props}
      data={matches.slice(start, start + pagination.pageSize)}
      rowCount={matches.length}
      pagination={pagination}
      onPaginationChange={setPagination}
      sorting={sorting}
      onSortingChange={setSorting}
      globalFilter={search}
      onGlobalFilterChange={setSearch}
    />
  )
}

/**
 * Server paging: `data` is one page and `rowCount` the total. The screen owns paging, sorting and search together,
 * so all three reach the server. Column filters and grouping are off, since they would only see one page.
 */
export const ServerPaged: Story = {
  render: (args) => <ServerPagedTable {...args} />,
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button', { name: 'Show column filters' })).not.toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: 'Page 2' }))
    await expect(canvas.getByText('11–20 of 34')).toBeInTheDocument()
    await userEvent.type(canvas.getByRole('textbox', { name: 'Search employees' }), 'Meera')
    await waitFor(() => expect(canvas.getByText('1–4 of 4')).toBeInTheDocument())
  },
}

/**
 * The table's tools (one joined group, tinted while ON): column filters — each matches the text the column SHOWS —
 * density, columns, reset layout, and full screen (Esc leaves it).
 */
export const TableTools: Story = {
  play: async ({ canvas, canvasElement }) => {
    const table = canvas.getByRole('table', { name: 'Employees' })
    await expect(canvas.getByRole('group', { name: 'Table tools' })).toBeInTheDocument()
    // Every tool explains itself on hover — the columns menu too.
    await userEvent.hover(canvas.getByRole('button', { name: 'Show or hide columns' }))
    await expect(await screen.findByText('Show or hide columns', { selector: '[data-slot="tooltip-content"], [data-slot="tooltip-content"] *' })).toBeInTheDocument()
    await userEvent.unhover(canvas.getByRole('button', { name: 'Show or hide columns' }))

    // Open column filters (default is closed), then type to narrow rows.
    await userEvent.click(canvas.getByRole('button', { name: 'Show column filters' }))
    await userEvent.type(canvas.getByRole('textbox', { name: 'Filter Employee' }), 'Meera')
    await waitFor(() => expect(bodyRows(table).every((r) => within(r).queryByText(/Meera/))).toBe(true))

    // Reset layout clears the filter (and widths, density, sorting).
    await userEvent.click(canvas.getByRole('button', { name: 'Reset layout' }))
    await waitFor(() => expect(canvas.getByText(/^1–10 of 34/)).toBeInTheDocument())

    // Full screen covers the viewport; Esc leaves it.
    await userEvent.click(canvas.getByRole('button', { name: 'Full screen' }))
    const root = canvasElement.querySelector('[data-slot="data-table"]') as HTMLElement
    await expect(getComputedStyle(root).position).toBe('fixed')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(getComputedStyle(root).position).not.toBe('fixed'))
    ;(document.activeElement as HTMLElement | null)?.blur()
    await animationsSettled()
  },
}

/** `renderCard`: below 640px of table width the rows become cards; search and paging stay. */
export const PhoneCards: Story = {
  decorators: [(Story) => <div className="w-90"><Story /></div>],
  args: {
    renderCard: (r: Employee) => (
      <Card size="sm" variant="panel">
        <CardContent className="text-sm">
          <div className="font-semibold">{r.name}</div>
          <div className="text-muted-foreground">{r.designation} · {r.department}</div>
        </CardContent>
      </Card>
    ),
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('list', { name: 'Employees' })).toBeVisible()
    await expect(canvasElement.querySelector('[data-slot="card"] table')?.closest('[data-slot="card"]')).not.toBeVisible()
    await expect(canvas.getByText('1–10 of 34')).toBeInTheDocument()
  },
}

/** Long pages: `virtualized` windows rows inside a scrollport. */
export const Virtualized: StoryObj<typeof DataTable<Employee>> = {
  render: () => (
    <DataTable
      {...employeeTableArgs}
      data={Array.from({ length: 200 }, (_, i) => ({
        ...EMPLOYEES[i % EMPLOYEES.length]!,
        id: String(i + 1),
        name: `${EMPLOYEES[i % EMPLOYEES.length]!.name} #${i + 1}`,
        code: `WT-${String(i + 1).padStart(4, '0')}`,
      }))}
      virtualized
      virtualMaxHeight={360}
      initialPageSize={100}
      stateKey="story.datatable.virtualized"
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-slot="data-table-virtual-scroll"]')).toBeTruthy()
  },
}

/** Loading: skeleton rows in the table's shape, the table marked busy. */
export const Loading: Story = {
  args: { loading: true, data: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('table', { name: 'Employees' })).toHaveAttribute('aria-busy', 'true')
  },
}

/** No rows yet: the empty state says what to do next. */
export const Empty: Story = {
  args: {
    data: [],
    empty: (
      <EmptyState
        size="sm"
        title="No employees yet"
        description="Add your first employee or import a spreadsheet."
        action={<Button size={ButtonSize.SM} startIcon={<UserPlus aria-hidden />}>Add employee</Button>}
      />
    ),
  },
}

/** Loading failed: an alert with Retry instead of rows. */
export const LoadFailed: Story = {
  args: { data: [], error: 'The server did not respond. Your filters are kept.', onRetry: fn() },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent("Couldn't Load This Table")
  },
}

/** Sorting: the header button toggles, and the column header reports `aria-sort`. */
export const Sort: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  play: async ({ canvas }) => {
    const table = canvas.getByRole('table', { name: 'Employees' })
    await userEvent.click(canvas.getByRole('button', { name: /^Joined/ }))
    await expect(canvas.getByRole('columnheader', { name: /Joined/ })).toHaveAttribute('aria-sort', 'ascending')
    await expect(bodyRows(table)[0]).toHaveTextContent('2018.01.01')
    await expect(canvas.getByText(/^1–10 of 34/)).toBeInTheDocument()
    // Narrow screens scroll the table inside its frame, never the page.
    await expect(getComputedStyle(table.closest('[data-slot="card"]')!).overflowX).toBe('auto')
  },
}

/** Search narrows the rows; a search that finds nothing offers to clear it. */
export const Search: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  play: async ({ canvas }) => {
    const box = canvas.getByRole('textbox', { name: 'Search employees' })
    await userEvent.type(box, 'Dubai')
    await waitFor(() => expect(canvas.getByText(/of 8$/)).toBeInTheDocument())
    await userEvent.clear(box)
    await userEvent.type(box, 'zzz')
    await waitFor(() => expect(canvas.getByText(/nothing matches/i)).toBeInTheDocument())
    // "Clear Search" — kit Button title-cases its children ("Clear search" → "Clear Search").
    await userEvent.click(await canvas.findByRole('button', { name: 'Clear Search' }))
    await waitFor(() => expect(canvas.getByText(/^1–10 of 34/)).toBeInTheDocument())
  },
}

/** The page has its own (server) search, so the table draws none. */
export const NoSearchBox: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  args: { searchable: false },
}

/** Paging and the row actions menu. */
export const PagingAndRowActions: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  beforeEach: () => onRowAction.mockReset(),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Next page' }))
    await expect(canvas.getByText('11–20 of 34')).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: `Actions for ${EMPLOYEES[10].name}` }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'View profile' }))
    await expect(onRowAction).toHaveBeenCalledWith('view', '11')
    await animationsSettled()
  },
}

/** Numbered pages beside Previous / Next: first, last and the current page's neighbours (1 … 4 5 6 … 20). */
export const NumberedPages: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page')
    await userEvent.click(canvas.getByRole('button', { name: 'Page 3' }))
    await expect(canvas.getByText('21–30 of 34')).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: 'Page 3' })).toHaveAttribute('aria-current', 'page')
  },
}

/** Compact density for people who scan long lists. */
export const Compact: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  play: async ({ canvas }) => {
    const toggle = canvas.getByRole('button', { name: 'Compact rows' })
    await userEvent.click(toggle)
    await expect(canvas.getByRole('button', { name: 'Comfortable rows' })).toHaveAttribute('aria-pressed', 'true')
    await animationsSettled()
  },
}

/** `toolbar` as a function gets the live table — rows after search, the selection, visible columns — so an
 *  Export acts on exactly what is on screen. */
export const ToolbarWithTableState: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  args: {
    selectable: true,
    toolbar: ({ rows, selected, visibleColumnIds }) => (
      <Button variant={ButtonVariant.OUTLINE} startIcon={<Download aria-hidden />} data-columns={visibleColumnIds.length}>
        {`Export ${selected.length ? `${selected.length} selected` : `${rows.length} rows`}`}
      </Button>
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Export 34 Rows' })).toBeInTheDocument()
    // Search narrows what an export would take (debounced — wait for the count to drop).
    await userEvent.type(canvas.getByRole('textbox', { name: 'Search employees' }), 'Pune')
    await waitFor(() => {
      const btn = canvas.getByRole('button', { name: /^Export \d+ Rows$/ })
      expect(Number(btn.textContent?.match(/\d+/)?.[0])).toBeLessThan(34)
    })
    // …and a selection wins over the search result.
    await userEvent.click(canvas.getAllByRole('checkbox', { name: /Select row/ })[0])
    await expect(await canvas.findByRole('button', { name: 'Export 1 Selected' })).toBeInTheDocument()
  },
}

/** `stateKey` remembers this viewer's widths, hidden columns and density: resize, remount, still resized. */
function RemountableTable(props: React.ComponentProps<typeof DataTable<Employee>> & { stateKey: string }) {
  const [mounted, setMounted] = React.useState<boolean>(true)
  return (
    <div className="space-y-3">
      <Button size={ButtonSize.SM} variant={ButtonVariant.OUTLINE} onClick={() => { setMounted(false); setTimeout(() => setMounted(true), 0) }}>Remount table</Button>
      {mounted && <DataTable<Employee> {...props} />}
    </div>
  )
}

export const RemembersWidths: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  render: (args) => <RemountableTable {...args} stateKey="story.remembers-widths" />,
  beforeEach: () => { try { localStorage.removeItem('wt-table:story.remembers-widths') } catch { /* noop */ } },
  play: async ({ canvas }) => {
    const handle = await canvas.findByRole('separator', { name: 'Resize Branch' })
    const before = Number(handle.getAttribute('aria-valuenow'))
    handle.focus()
    await userEvent.keyboard('{Shift>}{ArrowRight}{ArrowRight}{/Shift}')
    await new Promise((r) => setTimeout(r, 400)) // the save is debounced
    await userEvent.click(canvas.getByRole('button', { name: 'Remount Table' }))
    const again = await canvas.findByRole('separator', { name: 'Resize Branch' })
    await expect(Number(again.getAttribute('aria-valuenow'))).toBe(before + 80)
  },
}

/** `stateKey` also remembers sort, page size and search text. */
export const RemembersSortPageSearch: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  render: (args) => <RemountableTable {...args} stateKey="story.remembers-sort-page-search" />,
  beforeEach: () => { try { localStorage.removeItem('wt-table:story.remembers-sort-page-search') } catch { /* noop */ } },
  play: async ({ canvas }) => {
    // Click the sort BUTTON inside the header (clicking the th itself doesn't trigger sorting).
    await userEvent.click(canvas.getByRole('button', { name: /^Department/ }))
    await expect(canvas.getByRole('columnheader', { name: /Department/ })).toHaveAttribute('aria-sort', 'ascending')
    await userEvent.type(canvas.getByRole('textbox', { name: 'Search employees' }), 'Meera')
    await userEvent.click(canvas.getByRole('combobox', { name: /Rows per page/i }))
    const opt25 = await screen.findByRole('option', { name: '25' })
    await userEvent.click(opt25)
    // Wait for the debounced state save (search debounce + save debounce) to actually write to localStorage.
    await waitFor(() => {
      const raw = localStorage.getItem('wt-table:story.remembers-sort-page-search')
      expect(raw).toBeTruthy()
      const saved = JSON.parse(raw!)
      expect(saved.sorting?.[0]?.id).toBe('department')
      expect(saved.globalFilter).toBe('Meera')
      expect(saved.pageSize).toBe(25)
    })
    await userEvent.click(canvas.getByRole('button', { name: 'Remount Table' }))
    // After remount, the table reads saved state from localStorage.
    await waitFor(() => {
      expect(canvas.getByRole('columnheader', { name: /Department/ })).toHaveAttribute('aria-sort', 'ascending')
      expect(canvas.getByRole('textbox', { name: 'Search employees' })).toHaveValue('Meera')
      expect(canvas.getByRole('combobox', { name: /Rows per page/i })).toHaveTextContent('25')
    })
  },
}

function LateDataTable(props: React.ComponentProps<typeof DataTable<Employee>>) {
  // Starts empty and NOT loading — how a screen looks before its first fetch resolves.
  const [rows, setRows] = React.useState<Employee[]>([])
  React.useEffect(() => {
    const t = window.setTimeout(() => setRows(props.data), 150)
    return () => window.clearTimeout(t)
  }, [props.data])
  return <DataTable {...props} data={rows} />
}

/**
 * Rows that arrive after the first render get the same column widths as rows that were there from the start:
 * natural widths are measured from real rows, never from the header-only empty state (which clipped a Batch ID
 * badge in the app when a screen rendered empty and not-yet-loading before its first fetch).
 */
export const DataArrivesLater: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  render: (args) => (
    <div className="grid gap-6">
      <DataTable {...args} caption="From the start" />
      <LateDataTable {...args} caption="Arrives later" />
    </div>
  ),
  play: async ({ canvas }) => {
    const late = canvas.getByRole('table', { name: 'Arrives later' })
    await waitFor(() => expect(bodyRows(late).length).toBe(10))
    await new Promise((r) => setTimeout(r, 100))
    const widths = (name: string) =>
      within(canvas.getByRole('table', { name })).getAllByRole('columnheader').map((h) => Math.round(h.getBoundingClientRect().width))
    await expect(widths('Arrives later')).toEqual(widths('From the start'))
  },
}

/**
 * The table spaces itself from whatever sits above it (a filter bar, a page title), so no screen has to remember to.
 * First in its container it adds nothing, and a larger margin above wins rather than adding up.
 */
export const UnderAFilterBar: Story = {
  tags: ['!dev', '!autodocs'], // a test, not a demo
  render: (args) => (
    <>
      <Card size="sm">
        <CardContent>Period filters</CardContent>
      </Card>
      <DataTable {...args} />
    </>
  ),
  play: async ({ canvas, canvasElement }) => {
    const root = canvasElement.querySelector('[data-slot="data-table"]') as HTMLElement
    const above = root.previousElementSibling!
    const gap = () => root.getBoundingClientRect().top - above.getBoundingClientRect().bottom
    await expect(gap()).toBe(12)

    // Full screen covers the viewport edge to edge: the spacing must not push it down.
    await userEvent.click(canvas.getByRole('button', { name: 'Full screen' }))
    await expect(root.getBoundingClientRect().top).toBe(0)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(gap()).toBe(12))
    ;(document.activeElement as HTMLElement | null)?.blur()
    await animationsSettled()
  },
}
