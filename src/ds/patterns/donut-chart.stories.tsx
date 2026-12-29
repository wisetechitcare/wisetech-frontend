import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent, waitFor } from "storybook/test"

import { ChartCard } from "./chart-card"
import { DonutChart, DonutChartVariant } from "./donut-chart"

import { formatCurrencyCompact } from "@/utils/currency"
import type { BreakdownSegment } from "./breakdown-bar"

const selectItem = fn<(item: BreakdownSegment) => void>()

/**
 * Parts of a whole. On a screen it sits in a `ChartCard`, which brings the title and the loading, empty and error
 * states (see Chart Card). The card's title is also the chart's `aria-label`.
 */
const meta = {
  title: "Components/Charts/Donut Chart",
  component: DonutChart,
  decorators: [
    (Story, { args }) => (
      <div className="max-w-lg">
        <ChartCard title={args["aria-label"]}>
          <Story />
        </ChartCard>
      </div>
    ),
  ],
  args: {
    "aria-label": "Leads by status",
    items: [
      { label: "Received", value: 42 },
      { label: "Pending", value: 31 },
      { label: "Not Received", value: 18 },
      { label: "Hold", value: 9 },
    ],
    centerValue: "100",
    centerLabel: "Leads",
    onSelect: selectItem,
  },
} satisfies Meta<typeof DonutChart>

export default meta
type Story = StoryObj<typeof meta>

/** Tab into the chart, move with the arrow keys, Enter selects the slice. The legend lists every part in text. */
export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const chart = await canvas.findByRole("img", { name: "Leads by status" })
    await expect(canvas.getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "Received4242%",
      "Pending3131%",
      "Not Received1818%",
      "Hold99%",
    ])

    const wrapper = canvasElement.querySelector<HTMLElement>('[data-slot="donut-chart"]')
    const style = getComputedStyle(wrapper as HTMLElement)
    await expect(style.getPropertyValue("--ts-chart-1").trim()).toBe(style.getPropertyValue("--primary").trim())

    await userEvent.tab()
    await expect(chart).toHaveFocus()
    const tip = () => canvas.getByRole("status").textContent
    await waitFor(() => expect(tip()).not.toBe(""))
    const first = tip()
    await userEvent.keyboard("{ArrowRight}")
    await waitFor(() => expect(tip()).not.toBe(first))
    await userEvent.keyboard("{Enter}")
    await expect(tip()).toContain(selectItem.mock.lastCall?.[0].label)

    // The bubble can cover the slice under the pointer, so the pointer has to pass through it.
    const bubble = document.querySelector('[data-slot="tooltip-content"]')!
    const { x, y, width, height } = bubble.getBoundingClientRect()
    await expect(bubble.contains(document.elementFromPoint(x + width / 2, y + height / 2))).toBe(false)
  },
}

/** A salary split as a pie, with amounts in the app's currency format. */
export const Pie: Story = {
  args: {
    "aria-label": "Salary breakdown",
    variant: DonutChartVariant.PIE,
    items: [
      { label: "Basic", value: 50000 },
      { label: "HRA", value: 20000 },
      { label: "Special Allowance", value: 15000 },
      { label: "Provident Fund", value: 6000 },
    ],
    formatValue: formatCurrencyCompact,
  },
}

/** Parts that are statuses take the status colour. A part of 0 is left out of the chart and the legend. */
export const StatusColours: Story = {
  args: {
    "aria-label": "Tasks by status",
    items: [
      { label: "Done", value: 18, tone: "success" },
      { label: "In Progress", value: 12, tone: "info" },
      { label: "In Review", value: 6, tone: "warning" },
      { label: "Blocked", value: 3, tone: "danger" },
      { label: "Not Started", value: 9, tone: "neutral" },
      { label: "Cancelled", value: 0, tone: "slate" },
    ],
    centerValue: "48",
    centerLabel: "Tasks",
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("listitem")).toHaveLength(5)
    await expect(canvas.queryByText("Cancelled")).toBeNull()
  },
}
