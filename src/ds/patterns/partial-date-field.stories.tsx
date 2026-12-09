import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { PartialDateField } from './partial-date-field'

/**
 * A date whose year is optional: Day, Month and Year as three searchable selects under one caption.
 * Use it for birthdays and anniversaries, where the year is often unknown. For a date that is always complete,
 * use **Date Picker Field**.
 *
 * - **ISO in, ISO out.** `YYYY-MM-DD`. Until day and month are both picked the value is `''`, and the parts picked
 *   so far stay on screen.
 * - **Unknown year.** Saved as `unknownYear`, a year the caller chooses. Pick a leap year so 29 February fits.
 *   The field shows such a date with no year.
 * - **Day past the month's end** (31 → February) is pulled back to the last day.
 */
const meta = {
  title: 'Forms/Date & Time/Partial Date Field',
  component: PartialDateField,
  args: {
    id: 'birthday',
    label: 'Date of Birth',
    value: '',
    unknownYear: 1904,
    onValueChange: () => {},
  },
} satisfies Meta<typeof PartialDateField>

export default meta
type Story = StoryObj<typeof meta>

/** Holds the value the way a form would, and prints it so the stories can assert on it. */
function Controlled(args: React.ComponentProps<typeof PartialDateField>) {
  const [value, setValue] = React.useState(args.value ?? '')
  return (
    <div className="max-w-xl space-y-3">
      <PartialDateField {...args} value={value} onValueChange={setValue} />
      <p className="text-xs text-muted-foreground">
        Value: <code data-testid="value">{value || '(empty)'}</code>
      </p>
    </div>
  )
}

/**
 * Opens one select's list, picks the option, and waits for the list to close. Clicking (not typing) opens it:
 * a select that already has a value keeps its text in the input, and typed text would be appended to it.
 */
async function pick(canvas: ReturnType<typeof within>, label: string, option: string | RegExp) {
  await userEvent.click(canvas.getByLabelText(label))
  await userEvent.click(await within(document.body).findByRole('option', { name: option }))
  await waitFor(() => expect(within(document.body).queryByRole('listbox')).toBeNull())
}

/** Day and month are enough. The year is saved as the placeholder. */
export const Default: Story = {
  render: (args) => <Controlled {...args} />,
  play: async ({ canvas }) => {
    await pick(canvas, 'Month', /March/)
    await pick(canvas, 'Day', '12')
    await expect(canvas.getByTestId('value')).toHaveTextContent('1904-03-12')
    await expect(canvas.getByText('Year is optional.')).toBeInTheDocument()
  },
}

/** A known year is saved as picked. */
export const WithYear: Story = {
  args: { value: '1990-03-12' },
  render: (args) => <Controlled {...args} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByTestId('value')).toHaveTextContent('1990-03-12')
    await pick(canvas, 'Year', '1985')
    await expect(canvas.getByTestId('value')).toHaveTextContent('1985-03-12')
  },
}

/** The placeholder year reads as no year: the Year select stays empty. */
export const YearUnknown: Story = {
  args: { value: '1904-03-12' },
  render: (args) => <Controlled {...args} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByTestId('value')).toHaveTextContent('1904-03-12')
    await expect(canvas.queryByText('1904')).toBeNull()
  },
}

/** Only one of day and month is picked: no value yet, the pick stays, and the hint says what is missing. */
export const Incomplete: Story = {
  render: (args) => <Controlled {...args} />,
  play: async ({ canvas }) => {
    await pick(canvas, 'Month', /March/)
    await expect(canvas.getByTestId('value')).toHaveTextContent('(empty)')
    await expect(canvas.getByText('March')).toBeInTheDocument()
    await expect(canvas.getByText('Pick both the day and the month.')).toBeInTheDocument()
  },
}

/** 31 January → February: the day is pulled back to the last day, 29 while the year is unknown. */
export const DayPastMonthEnd: Story = {
  args: { value: '1904-01-31' },
  render: (args) => <Controlled {...args} />,
  play: async ({ canvas }) => {
    await pick(canvas, 'Month', /February/)
    await expect(canvas.getByTestId('value')).toHaveTextContent('1904-02-29')
    await pick(canvas, 'Year', '2023')
    await expect(canvas.getByTestId('value')).toHaveTextContent('2023-02-28')
  },
}

/** Below 36rem of room the selects stack (Day | Month, then Year) so each one still fits its value and label. */
export const Narrow: Story = {
  args: { value: '1990-03-12' },
  render: (args) => (
    <div className="w-72">
      <Controlled {...args} />
    </div>
  ),
}

/** The same control for an anniversary: only the caption changes. */
export const Anniversary: Story = {
  args: { id: 'anniversary', label: 'Anniversary' },
  render: (args) => <Controlled {...args} />,
}

export const Disabled: Story = {
  args: { value: '1990-03-12', disabled: true },
  render: (args) => <Controlled {...args} />,
}
