import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent } from "storybook/test"

import { ChartCard, ChartCardStatus } from "./chart-card"
import { DonutChart } from "./donut-chart"

/** The frame around every chart: header, the chart, and the loading, empty and error states in its place. */
const meta = {
  title: "Components/Charts/Chart Card",
  component: ChartCard,
  decorators: [(Story) => <div className="max-w-md"><Story /></div>],
  args: {
    title: "Leads by Status",
    description: "This financial year",
    children: (
      <DonutChart
        aria-label="Leads by status"
        items={[
          { label: "Received", value: 42 },
          { label: "Pending", value: 31 },
          { label: "Not Received", value: 18 },
          { label: "Hold", value: 9 },
        ]}
      />
    ),
  },
} satisfies Meta<typeof ChartCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Loading: Story = {
  args: { status: ChartCardStatus.LOADING },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-slot="card-content"]')).toHaveAttribute("aria-busy", "true")
  },
}

export const Empty: Story = {
  args: { status: ChartCardStatus.EMPTY, message: "Create a lead to see the status breakdown." },
}

export const LoadError: Story = {
  args: { status: ChartCardStatus.ERROR, message: "The server didn't respond.", onRetry: fn() },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }))
    await expect(args.onRetry).toHaveBeenCalled()
  },
}
