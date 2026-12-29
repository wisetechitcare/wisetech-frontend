import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor } from "storybook/test"

import { Progress, ProgressLabel, ProgressValue } from "./progress"

import { toneStyle } from "@/ds/lib/tone"

/** How far one thing has got: a completion, time against a target, leave used. The label and the value are text. */
const meta = {
  title: "Components/Progress",
  component: Progress,
  decorators: [(Story) => <div className="max-w-sm"><Story /></div>],
  args: { value: 68 },
} satisfies Meta<typeof Progress>

export default meta
type Story = StoryObj<typeof meta>

/** Gift handover: the share of recipients reached. The percentage counts up to its value. */
export const Completion: Story = {
  render: (args) => (
    <Progress {...args}>
      <ProgressLabel>Overall Completion</ProgressLabel>
      <ProgressValue />
    </Progress>
  ),
  play: async ({ canvas }) => {
    const bar = canvas.getByRole("progressbar", { name: "Overall Completion" })
    await expect(bar).toHaveAttribute("aria-valuenow", "68")
    await waitFor(() => expect(canvas.getByText("68%")).toBeInTheDocument(), { timeout: 3000 })
  },
}

/** Today's working time against the target. The screen writes the amounts; screen readers hear the same words. */
export const TimeAgainstTarget: Story = {
  args: { value: 72, getAriaValueText: () => "6h 30m of 9h" },
  render: (args) => (
    <Progress {...args}>
      <ProgressLabel>Total Working Time</ProgressLabel>
      <ProgressValue>{() => "6h 30m of 9h"}</ProgressValue>
    </Progress>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "6h 30m of 9h")
  },
}

/** Leave used of the year's balance, in the leave type's colour from Appearance Settings. */
export const ConfiguredColour: Story = {
  args: { value: (4 / 12) * 100, getAriaValueText: () => "4 of 12 days" },
  render: (args) => (
    <Progress {...args} style={toneStyle("#0f766e")} indicatorClassName="bg-tone-strong">
      <ProgressLabel>Casual Leave</ProgressLabel>
      <ProgressValue>{() => "4 of 12 days"}</ProgressValue>
    </Progress>
  ),
}
