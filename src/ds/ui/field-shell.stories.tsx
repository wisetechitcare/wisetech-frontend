import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'

import { FieldShell } from './field'
import { Input } from './input'

/**
 * The frame every single-control form field shares: floating label, the control, then its hint — replaced by
 * the error while the field is invalid. Pass the control as a function to receive `aria-describedby` and
 * `aria-invalid`, so the message is announced with the control and no field wires it by hand.
 * The form adapters (`@/components/form/*`) are built on it; build new fields on it too.
 */
const meta = {
  title: 'Forms/Field Shell',
  component: FieldShell,
  args: {
    label: 'Branch name',
    htmlFor: 'branch',
    hint: 'As it appears on payslips.',
    children: (a11y) => <Input id="branch" {...a11y} />,
  },
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FieldShell>

export default meta
type Story = StoryObj<typeof meta>

export const WithHint: Story = {
  play: async ({ canvas }) => {
    const input = canvas.getByLabelText(/Branch name/i)
    await expect(input).toHaveAccessibleDescription('As it appears on payslips.')
    await expect(input).not.toHaveAttribute('aria-invalid')
  },
}

/** The error replaces the hint, is announced with the control, and marks it invalid. */
export const Invalid: Story = {
  args: { error: 'Enter a branch name.' },
  play: async ({ canvas }) => {
    const input = canvas.getByLabelText(/Branch name/i)
    await expect(input).toHaveAccessibleDescription('Enter a branch name.')
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await expect(canvas.queryByText('As it appears on payslips.')).not.toBeInTheDocument()
  },
}

/** Invalid with no message of its own: the hint stays, in the error style. */
export const InvalidWithoutMessage: Story = {
  args: { invalid: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('As it appears on payslips.')
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
    children: (a11y) => <Input id="branch" defaultValue="Mumbai HQ" disabled {...a11y} />,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText(/Branch name/i)).toBeDisabled()
  },
}
