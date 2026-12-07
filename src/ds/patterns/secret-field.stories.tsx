import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent } from 'storybook/test'

import { Field, FieldError, FieldLabel } from '@/ds/ui/field'
import { SecretField } from './secret-field'

import { animationsSettled } from '@/ds/lib/motion'

/**
 * A one-time secret that is not a password — an MFA recovery code. Dots while typing, a reveal toggle
 * with a tooltip. A plain text input: password managers leave it alone and paste works. Copy and cut
 * are blocked while it is masked. For a PIN or authenticator code use the OTP Field with `masked`.
 */
const meta = {
  title: 'Forms/Input/Secret Field',
  component: SecretField,
  args: { id: 'recovery-code', placeholder: 'xxxx-xxxx-xxxx' },
  render: (args) => (
    <Field className="max-w-sm">
      <FieldLabel htmlFor={args.id}>Recovery code</FieldLabel>
      <SecretField {...args} />
    </Field>
  ),
} satisfies Meta<typeof SecretField>

export default meta
type Story = StoryObj<typeof meta>

/** Masked from the first keystroke; revealing shows the same value. Never a password field. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const input = canvas.getByLabelText('Recovery Code') as HTMLInputElement
    await expect(input).toHaveAttribute('type', 'text')
    await expect(input).toHaveAttribute('autocomplete', 'off')
    await userEvent.type(input, 'a1b2-c3d4-e5f6')
    await expect(getComputedStyle(input).getPropertyValue('-webkit-text-security')).toBe('disc')

    const toggle = canvas.getByRole('button', { name: 'Show code' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(toggle)
    await expect(getComputedStyle(input).getPropertyValue('-webkit-text-security')).toBe('none')
    await expect(input.value).toBe('a1b2-c3d4-e5f6')

    await userEvent.click(canvas.getByRole('button', { name: 'Hide code' }))
    await expect(getComputedStyle(input).getPropertyValue('-webkit-text-security')).toBe('disc')
    await animationsSettled()
  },
}

/** Recovery codes are pasted from a saved file, so paste must work while masked. */
export const PasteWhileMasked: Story = {
  args: { id: 'recovery-paste' },
  play: async ({ canvas }) => {
    const input = canvas.getByLabelText('Recovery Code') as HTMLInputElement
    await userEvent.click(input)
    await userEvent.paste('aabb-ccdd-eeff')
    await expect(input.value).toBe('aabb-ccdd-eeff')
  },
}

export const Invalid: Story = {
  args: { id: 'recovery-invalid', invalid: true, 'aria-describedby': 'recovery-invalid-error' },
  render: (args) => (
    <Field className="max-w-sm" data-invalid>
      <FieldLabel htmlFor={args.id}>Recovery code</FieldLabel>
      <SecretField {...args} />
      <FieldError id="recovery-invalid-error">That recovery code is not valid.</FieldError>
    </Field>
  ),
  play: async ({ canvas }) => {
    const input = canvas.getByLabelText('Recovery Code')
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await expect(input).toHaveAccessibleDescription('That recovery code is not valid.')
  },
}

export const Disabled: Story = {
  args: { disabled: true, defaultValue: 'a1b2-c3d4-e5f6' },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('Recovery Code')).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Show code' })).toBeDisabled()
  },
}
