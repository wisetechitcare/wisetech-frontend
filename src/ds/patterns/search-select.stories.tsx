import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within, waitFor } from 'storybook/test'

import { animationsSettled } from '@/ds/lib/motion'
import { SearchSelect, type SearchSelectOption } from './search-select'

/**
 * Pick ONE value from a list you can search. A single value is never a dialog.
 *
 * Two modes:
 * - **Local** (default) — you pass every option; the field filters as you type and shows the first `limit`.
 * - **Server search** (`onSearch`) — for lists too large to send whole (every project of a large tenant). You
 *   replace `options` with the matches for the typed text; the field stops filtering and shows what it is given.
 */
const meta = {
  title: 'Forms/Select/Search Select',
  component: SearchSelect,
  args: {
    id: 'project',
    label: 'Project',
    placeholder: 'Search projects',
    value: null,
    options: [],
    onValueChange: () => {},
  },
} satisfies Meta<typeof SearchSelect>

export default meta
type Story = StoryObj<typeof meta>

const PROJECTS: SearchSelectOption[] = [
  { value: 'p1', label: 'WT/PROJECT/26-27/101 - Kurla Hospital Fit-out' },
  { value: 'p2', label: 'WT/PROJECT/26-27/102 - Pune Warehouse Survey' },
  { value: 'p3', label: 'WT/PROJECT/26-27/103 - Kurla Metro Station Audit' },
  { value: 'p4', label: 'WT/PROJECT/26-27/104 - Nagpur Plant Inspection' },
]

function Local(args: React.ComponentProps<typeof SearchSelect>) {
  const [value, setValue] = React.useState<string | null>(null)
  return (
    <div className="max-w-md">
      <SearchSelect {...args} options={PROJECTS} value={value} onValueChange={(v) => setValue(v)} />
    </div>
  )
}

/** The field filters locally as you type. */
export const Default: Story = {
  render: (args) => <Local {...args} />,
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByLabelText('Project'), 'pune')
    const list = within(document.body)
    await expect(await list.findByRole('option', { name: /Pune Warehouse/ })).toBeInTheDocument()
    await expect(list.queryByRole('option', { name: /Kurla/ })).toBeNull()
    // Close the list: while it is open the page behind it is aria-hidden, and the a11y check runs after play.
    await userEvent.keyboard('{Escape}')
    await animationsSettled()
  },
}

/** A stand-in for the server: each search returns the matching page after a beat, and says whether there is more. */
function Server(args: React.ComponentProps<typeof SearchSelect>) {
  const [value, setValue] = React.useState<string | null>(null)
  const [options, setOptions] = React.useState<SearchSelectOption[]>(PROJECTS.slice(0, 2))
  const [loading, setLoading] = React.useState(false)
  const [searches, setSearches] = React.useState<string[]>([])

  const onSearch = (q: string) => {
    setSearches((s) => [...s, q])
    setLoading(true)
    window.setTimeout(() => {
      setOptions(PROJECTS.filter((p) => p.label.toLowerCase().includes(q.toLowerCase())).slice(0, 2))
      setLoading(false)
    }, 0)
  }

  return (
    <div className="max-w-md">
      <SearchSelect
        {...args}
        options={options}
        value={value}
        onValueChange={(v) => setValue(v)}
        onSearch={onSearch}
        loading={loading}
        hasMore
      />
      <p data-testid="searches" className="mt-2 text-xs text-muted-foreground">{searches.join('|')}</p>
    </div>
  )
}

/**
 * Server search. The field shows exactly the options it is given (no local filtering), says when the server has
 * more, and keeps the chosen option on screen after a later search no longer returns it.
 */
export const ServerSearch: Story = {
  render: (args) => <Server {...args} />,
  play: async ({ canvas }) => {
    const input = canvas.getByLabelText('Project')
    await userEvent.type(input, 'nagpur')
    const list = within(document.body)
    await expect(await list.findByRole('option', { name: /Nagpur Plant/ })).toBeInTheDocument()
    await expect(list.queryByRole('option', { name: /Kurla/ })).toBeNull()
    await expect(list.getByText(/More matches exist/)).toBeInTheDocument()

    await userEvent.click(list.getByRole('option', { name: /Nagpur Plant/ }))
    await waitFor(() => expect(canvas.getByTestId('searches').textContent).not.toBe(''))
    // Choosing writes the label into the input; that must not trigger a search for the label.
    const before = canvas.getByTestId('searches').textContent
    await new Promise((r) => setTimeout(r, 50))
    await expect(canvas.getByTestId('searches').textContent).toBe(before)
    await expect(input).toHaveValue('WT/PROJECT/26-27/104 - Nagpur Plant Inspection')
    await animationsSettled()
  },
}
