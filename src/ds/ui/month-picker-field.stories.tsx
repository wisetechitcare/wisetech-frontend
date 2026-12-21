import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import { MonthPickerField, type MonthPickerFieldProps } from './month-picker-field'

import { animationsSettled } from '@/ds/lib/motion'
import type { IsoDate } from '@/ds/lib/iso-date'

function MonthDemo({ value, onChange, ...props }: MonthPickerFieldProps) {
  const [month, setMonth] = useState<IsoDate>(value ?? '')
  return (
    <div className="w-60">
      <MonthPickerField
        {...props}
        value={month}
        onChange={(next) => {
          setMonth(next)
          onChange(next)
        }}
      />
    </div>
  )
}

/**
 * A month on a form, `"YYYY-MM-01"` in and out, `''` when cleared. Opens the kit calendar's month grid;
 * the title switches to years. Any day of a month is read, so a stored date shows its month.
 */
const meta = {
  title: 'Forms/Date & Time/Month Picker Field',
  component: MonthPickerField,
  args: { label: 'Retention start month', value: '2026-10-01', onChange: fn() },
  render: (args) => <MonthDemo {...args} />,
} satisfies Meta<typeof MonthPickerField>

export default meta
type Story = StoryObj<typeof meta>

const openGrid = async (canvas: ReturnType<typeof within>, name: RegExp) => {
  await userEvent.click(canvas.getByRole('button', { name }))
  const dialog = await screen.findByRole('dialog')
  await animationsSettled()
  return dialog
}

/** Click a month: the popover closes and onChange gets the 1st of that month. */
export const Default: Story = {
  play: async ({ args, canvas }) => {
    const dialog = await openGrid(canvas, /Oct 2026/)
    await userEvent.click(within(dialog).getByRole('button', { name: 'November 2026' }))
    await waitFor(() => expect(args.onChange).toHaveBeenCalledWith('2026-11-01'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await expect(canvas.getByRole('button', { name: /Nov 2026/ })).toBeInTheDocument()
    await animationsSettled()
  },
}

const COLOR_TRANSPARENT = 'rgba(0, 0, 0, 0)'

/** Empty with a label: the label rests in the field and the placeholder stays hidden until the field is opened. */
export const Empty: Story = {
  args: { value: '', placeholder: 'Auto-filled from joining month' },
  play: async ({ canvas }) => {
    const placeholder = canvas.getByText('Auto-filled from joining month')
    await expect(placeholder).toBeInTheDocument()
    await waitFor(() => expect(getComputedStyle(placeholder).color).toBe(COLOR_TRANSPARENT))
  },
}

/** Empty without a label: nothing else names the field, so the placeholder shows. */
export const EmptyWithoutLabel: Story = {
  args: { label: undefined, 'aria-label': 'Retention month', value: '', placeholder: 'Pick a month' },
  play: async ({ canvas }) => {
    await expect(getComputedStyle(canvas.getByText('Pick a month')).color).not.toBe(COLOR_TRANSPARENT)
  },
}

/** `minValue` / `maxValue` take any day of a month; months outside are disabled. */
export const WithBounds: Story = {
  args: { label: 'Retention end month', minValue: '2026-04-15', maxValue: '2026-11-09' },
  play: async ({ canvas }) => {
    const dialog = await openGrid(canvas, /Oct 2026/)
    await expect(within(dialog).getByRole('button', { name: 'April 2026' })).toBeEnabled()
    await expect(within(dialog).getByRole('button', { name: 'March 2026' })).toBeDisabled()
    await expect(within(dialog).getByRole('button', { name: 'December 2026' })).toBeDisabled()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await animationsSettled()
  },
}

/** Required and invalid, with the form's message under the field. */
export const Invalid: Story = {
  args: { isRequired: true, isInvalid: true, value: '', errorMessage: 'Pick the retention start month' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Pick the retention start month')).toBeInTheDocument()
  },
}

export const Disabled: Story = {
  args: { isDisabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: /Oct 2026/ })).toBeDisabled()
  },
}
