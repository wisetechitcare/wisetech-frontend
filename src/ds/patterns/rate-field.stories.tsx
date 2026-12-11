import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test'
import { animationsSettled } from '@/ds/lib/motion'
import { RateField, type RateFieldProps } from './rate-field'

// Payroll-like units are story data only: the pattern itself knows nothing about pay.
const UNITS = [
  { value: 'ANNUAL', label: 'Annual', amountLabel: 'Annual CTC' },
  { value: 'MONTHLY', label: 'Monthly', amountLabel: 'Monthly Salary' },
  { value: 'DAILY', label: 'Daily', amountLabel: 'Daily Rate' },
  { value: 'HOURLY', label: 'Hourly', amountLabel: 'Hourly Rate' },
]

const onChange = fn()

/** Controlled host, like a form field: keeps the unit and amount the field reports. */
function Host(props: RateFieldProps) {
  const [value, setValue] = React.useState<{ unit: string; amount: number | null }>({
    unit: props.unit,
    amount: props.amount,
  })
  return (
    <div className="max-w-xl">
      <RateField
        {...props}
        unit={value.unit}
        amount={value.amount}
        onChange={(next) => {
          setValue(next)
          onChange(next)
        }}
      />
    </div>
  )
}

/**
 * An amount with the unit it is quoted per. The amount's label follows the selected unit; money is
 * formatted for the currency and never nudged by steppers. Stacks on narrow screens, side by side from `sm`.
 */
const meta = {
  title: 'Patterns/Rate Field',
  component: RateField,
  render: (args) => <Host {...args} />,
  args: { unit: 'ANNUAL', units: UNITS, currency: 'INR', amount: 600000, unitLabel: 'Paid Per', onChange },
  beforeEach: () => onChange.mockClear(),
} satisfies Meta<typeof RateField>

export default meta
type Story = StoryObj<typeof meta>

export const Annual: Story = {
  args: { hint: '≈ ₹50,000 / month' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: /^Annual CTC$/i })).toBeInTheDocument()
    await expect(canvas.getByText('≈ ₹50,000 / month')).toBeInTheDocument()
  },
}

/**
 * Editing behaves like any text box: Home/End move the caret (they never jump the amount to its minimum),
 * and every character — the first digit included — can be deleted and retyped.
 */
export const EditAmount: Story = {
  play: async ({ canvas }) => {
    const amount = canvas.getByRole('textbox', { name: /^Annual CTC$/i }) as HTMLInputElement
    await userEvent.click(amount)
    await userEvent.keyboard('{Home}')
    await expect(amount).toHaveValue('₹6,00,000.00')
    await expect(amount.selectionStart).toBe(0)
    await userEvent.keyboard('{End}')
    await expect(amount.selectionStart).toBe(amount.value.length)
    await userEvent.keyboard('{Backspace>12/}')
    await expect(amount).toHaveValue('')
    await userEvent.keyboard('750000')
    await userEvent.tab()
    await expect(amount).toHaveValue('₹7,50,000.00')
    await expect(onChange).toHaveBeenLastCalledWith({ unit: 'ANNUAL', amount: 750000 })
  },
}

/** Picking another unit relabels the amount field. */
export const Hourly: Story = {
  args: { amount: 150, hint: '≈ ₹31,200 / month at 8 h × 26 days' },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: 'Paid Per' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Hourly' }))
    await waitFor(() => expect(canvas.getByRole('textbox', { name: /^Hourly rate$/i })).toBeInTheDocument())
    await expect(onChange).toHaveBeenCalledWith({ unit: 'HOURLY', amount: 150 })
    // Without this axe runs while the closing popup is still aria-hidden with focus guards (aria-hidden-focus).
    await animationsSettled()
    await expect(canvas.getByText('≈ ₹31,200 / month at 8 h × 26 days')).toBeInTheDocument()
  },
}

export const Daily: Story = {
  args: { unit: 'DAILY', amount: 900, hint: '≈ ₹23,400 / month at 26 days' },
  play: async ({ canvas }) => {
    const amount = canvas.getByRole('textbox', { name: /^Daily rate$/i })
    await userEvent.clear(amount)
    await userEvent.type(amount, '1200')
    await userEvent.tab()
    await expect(onChange).toHaveBeenLastCalledWith({ unit: 'DAILY', amount: 1200 })
    await userEvent.clear(amount)
    await userEvent.tab()
    await expect(onChange).toHaveBeenLastCalledWith({ unit: 'DAILY', amount: null })
  },
}

export const Monthly: Story = {
  args: { unit: 'MONTHLY', amount: 30000 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: /^Monthly salary$/i })).toBeInTheDocument()
  },
}

export const Invalid: Story = {
  args: { unit: 'HOURLY', amount: null, error: 'Enter an hourly rate greater than zero.' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Enter an hourly rate greater than zero.')).toBeInTheDocument()
    await expect(canvas.getByRole('textbox', { name: /^Hourly rate$/i })).toBeInvalid()
  },
}

/** The unit is fixed (e.g. payroll already ran on it); the amount stays editable. */
export const LockedUnit: Story = {
  args: {
    unit: 'MONTHLY',
    amount: 30000,
    lockedUnit: true,
    lockedUnitReason: 'Payroll has run on this basis, so it cannot be changed.',
  },
  play: async ({ canvas }) => {
    const reason = 'Payroll has run on this basis, so it cannot be changed.'
    await expect(canvas.getByRole('combobox', { name: 'Paid Per' })).toBeDisabled()
    await userEvent.tab()
    const wrapper = canvas.getByRole('group', { name: 'Paid Per: Monthly' })
    await expect(wrapper).toHaveFocus()
    await expect(wrapper).toHaveAccessibleDescription(reason)
    await waitFor(() => expect(document.querySelector('[data-slot="tooltip-content"]')).toHaveTextContent(reason))
    // The tooltip fades in; axe would read its mid-fade colours as a contrast failure.
    await animationsSettled()
    await expect(canvas.getByRole('textbox', { name: /^Monthly salary$/i })).toBeEnabled()
  },
}

export const Disabled: Story = {
  args: { unit: 'MONTHLY', amount: 30000, disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: 'Paid Per' })).toBeDisabled()
    await expect(canvas.getByRole('textbox', { name: /^Monthly Salary$/i })).toBeDisabled()
  },
}

export const Mobile360: Story = {
  args: { unit: 'HOURLY', amount: 150, hint: '≈ ₹31,200 / month at 8 h × 26 days' },
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvas }) => {
    const select = canvas.getByRole('combobox', { name: 'Paid Per' })
    const amount = canvas.getByRole('textbox', { name: /^Hourly rate$/i })
    // Stacked: the amount sits below the unit.
    await expect(amount.getBoundingClientRect().top).toBeGreaterThan(select.getBoundingClientRect().bottom)
  },
}
