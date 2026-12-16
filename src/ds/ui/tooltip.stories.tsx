import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor } from 'storybook/test'
import { Settings } from 'lucide-react'
import { Button } from './button'
import { InfoTooltip, Tooltip } from './tooltip'

/**
 * Short supplementary label on hover or focus. Never the only way to get essential information:
 * Base UI treats the popup as visual only (no role="tooltip"), so the trigger needs its own
 * accessible name (here `aria-label`).
 */
const meta = {
  title: 'Components/Tooltip',
  component: Tooltip,
  args: {
    content: 'Settings',
    children: (
      <Button variant="outline" size="icon" aria-label="Settings">
        <Settings aria-hidden />
      </Button>
    ),
  },
} satisfies Meta<typeof Tooltip>

export default meta
type Story = StoryObj<typeof meta>

/** Keyboard focus shows the tooltip. */
export const OnFocus: Story = {
  play: async () => {
    await userEvent.tab()
    await waitFor(() =>
      expect(document.querySelector('[data-slot="tooltip-content"]')).toHaveTextContent('Settings'),
    )
  },
}

/** An info icon next to a label. The button reads the text out for screen readers. */
export const Info: Story = {
  render: () => (
    <div className="flex items-center gap-1 text-sm">
      Net pay
      <InfoTooltip label="Net pay" content="Salary after tax and deductions." />
    </div>
  ),
}
