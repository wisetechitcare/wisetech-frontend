import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent } from 'storybook/test'

import { RevealToggle } from './reveal-toggle'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/ds/ui/input-group'

import { animationsSettled } from '@/ds/lib/motion'

/**
 * The one show / hide button for masked fields. Password Field and Secret Field both use it — never draw
 * another eye button. Name the hidden thing with `noun`; the label, tooltip and `aria-pressed` follow.
 */
const meta = {
  title: 'Forms/Input/Reveal Toggle',
  component: RevealToggle,
  args: { controls: 'reveal-demo', revealed: false, onRevealedChange: () => {}, noun: 'code' },
  render: function Render(args) {
    const [revealed, setRevealed] = React.useState(args.revealed)
    return (
      <InputGroup className="max-w-sm">
        <InputGroupInput id={args.controls} aria-label="Demo" defaultValue="a1b2-c3d4" />
        <InputGroupAddon align="inline-end">
          <RevealToggle {...args} revealed={revealed} onRevealedChange={setRevealed} />
        </InputGroupAddon>
      </InputGroup>
    )
  },
} satisfies Meta<typeof RevealToggle>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const toggle = canvas.getByRole('button', { name: 'Show code' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(toggle).toHaveAttribute('aria-controls', 'reveal-demo')
    await userEvent.click(toggle)
    await expect(canvas.getByRole('button', { name: 'Hide code' })).toHaveAttribute('aria-pressed', 'true')
    await animationsSettled()
  },
}

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Show code' })).toBeDisabled()
  },
}
