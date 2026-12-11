import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor } from 'storybook/test'

import { Field, FieldDescription, FieldLabel } from '@/ds/ui/field'
import { CopyField } from './copy-field'

import { animationsSettled } from '@/ds/lib/motion'

/**
 * A value to copy, not to edit — a generated link or key shown once (the biometric push link). Read-only,
 * focus selects it all, and a copy button with a tooltip that says what it copies, then "Copied".
 * For a secret the user TYPES, use the Secret Field.
 */
const meta = {
  title: 'Forms/Input/Copy Field',
  component: CopyField,
  args: {
    id: 'push-link',
    noun: 'push link',
    value: 'https://api.example.test/api/biometric/webhook?secret=3f9c0a7d2b6e41c8a5d0f7e9b1c2d3e4',
    onCopied: fn(),
  },
  render: (args) => (
    <Field className="max-w-xl">
      <FieldLabel htmlFor={args.id}>Push link</FieldLabel>
      <CopyField {...args} aria-describedby="push-link-help" />
      <FieldDescription id="push-link-help">Paste it into the Bio Server's Post URL.</FieldDescription>
    </Field>
  ),
} satisfies Meta<typeof CopyField>

export default meta
type Story = StoryObj<typeof meta>

/** Copying puts the exact value on the clipboard; the button then says "Copied". */
export const Default: Story = {
  play: async ({ args, canvas }) => {
    const writeText = fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const input = canvas.getByLabelText('Push Link') as HTMLInputElement
    await expect(input).toHaveAttribute('readonly')
    await expect(input.value).toBe(args.value)

    await userEvent.click(canvas.getByRole('button', { name: 'Copy push link' }))
    await expect(writeText).toHaveBeenCalledWith(args.value)
    await expect(args.onCopied).toHaveBeenCalled()
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Copied' })).toBeVisible())
    await animationsSettled()
  },
}

/** Clipboard blocked: the value is selected instead, so Ctrl+C still works. Nothing claims "Copied". */
export const ClipboardBlocked: Story = {
  play: async ({ args, canvas }) => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('blocked') } }, configurable: true })
    const input = canvas.getByLabelText('Push Link') as HTMLInputElement
    await userEvent.click(canvas.getByRole('button', { name: 'Copy push link' }))
    await waitFor(() => expect(input.selectionEnd! - input.selectionStart!).toBe(args.value.length))
    await expect(canvas.queryByRole('button', { name: 'Copied' })).toBeNull()
    // The tooltip opened on hover: let it finish before the accessibility check reads its colours.
    await animationsSettled()
  },
}

/** A long value scrolls inside the field at 360px; the button never moves out of view. */
export const LongValueOnAPhone: Story = {
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Copy push link' })
    const group = button.closest('[data-slot="input-group"]') as HTMLElement
    const b = button.getBoundingClientRect()
    const g = group.getBoundingClientRect()
    await expect(b.right).toBeLessThanOrEqual(g.right)
    await expect(b.left).toBeGreaterThanOrEqual(g.left)
  },
}
