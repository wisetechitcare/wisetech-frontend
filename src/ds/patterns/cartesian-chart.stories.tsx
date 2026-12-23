import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent, waitFor } from "storybook/test"

import { CartesianChart, SeriesCurve, SeriesMark } from "./cartesian-chart"
import { ChartCard } from "./chart-card"

interface LeadMonth {
  month: string
  inquiries: number
  received: number
  target: number
  projects: number
  cumulative: number
  actual: number | null
  forecast: number | null
}

/** One financial year of leads. September is the current month: `actual` stops there and `forecast` carries on. */
const LEAD_MONTHS: LeadMonth[] = [
  { month: "Apr", inquiries: 64, received: 41, target: 45, projects: 12, cumulative: 41, actual: 41, forecast: null },
  { month: "May", inquiries: 58, received: 37, target: 45, projects: 10, cumulative: 78, actual: 37, forecast: null },
  { month: "Jun", inquiries: 71, received: 46, target: 50, projects: 15, cumulative: 124, actual: 46, forecast: null },
  { month: "Jul", inquiries: 80, received: 52, target: 50, projects: 17, cumulative: 176, actual: 52, forecast: null },
  { month: "Aug", inquiries: 76, received: 49, target: 55, projects: 14, cumulative: 225, actual: 49, forecast: null },
  { month: "Sep", inquiries: 88, received: 60, target: 55, projects: 19, cumulative: 285, actual: 60, forecast: 60 },
  { month: "Oct", inquiries: 92, received: 63, target: 60, projects: 21, cumulative: 348, actual: null, forecast: 64 },
  { month: "Nov", inquiries: 85, received: 55, target: 60, projects: 18, cumulative: 403, actual: null, forecast: 67 },
  { month: "Dec", inquiries: 70, received: 44, target: 60, projects: 13, cumulative: 447, actual: null, forecast: 69 },
  { month: "Jan", inquiries: 95, received: 62, target: 65, projects: 20, cumulative: 509, actual: null, forecast: 72 },
  { month: "Feb", inquiries: 101, received: 68, target: 65, projects: 23, cumulative: 577, actual: null, forecast: 75 },
  { month: "Mar", inquiries: 110, received: 75, target: 70, projects: 26, cumulative: 652, actual: null, forecast: 79 },
]

const selectMonth = fn<(row: LeadMonth) => void>()

/**
 * Columns, grouped columns, lines and areas from one component: the screen passes the rows, the category field and
 * the series. On a screen it sits in a `ChartCard`, whose title is also the chart's `aria-label`.
 */
const meta = {
  title: "Components/Charts/Cartesian Chart",
  component: CartesianChart<LeadMonth>,
  decorators: [
    (Story, { args }) => (
      <div className="max-w-2xl">
        <ChartCard title={args["aria-label"]} description="This financial year">
          <Story />
        </ChartCard>
      </div>
    ),
  ],
  args: {
    "aria-label": "Leads received per month",
    data: LEAD_MONTHS,
    x: "month",
    series: [{ field: "received", label: "Received", mark: SeriesMark.BAR }],
    onSelect: selectMonth,
  },
} satisfies Meta<typeof CartesianChart<LeadMonth>>

export default meta
type Story = StoryObj<typeof meta>

/** One series of columns. Tab into the chart, move with the arrow keys, Enter selects the month. */
export const Columns: Story = {
  play: async ({ canvas }) => {
    const chart = await canvas.findByRole("img", { name: "Leads received per month" })
    await userEvent.tab()
    await expect(chart).toHaveFocus()
    const tip = () => canvas.getByRole("status").textContent
    await waitFor(() => expect(tip()).toBe("AprReceived41"))
    const bubble = () => document.querySelector("[data-slot=tooltip-content]")?.textContent
    await waitFor(() => expect(bubble()).toBe("AprReceived41"))
    await userEvent.keyboard("{ArrowRight}")
    await waitFor(() => expect(tip()).toBe("MayReceived37"))
    await userEvent.keyboard("{Enter}")
    await expect(selectMonth.mock.lastCall?.[0].month).toBe("May")
  },
}

/** Two series side by side, with a dashed target line over them. The tooltip shows all three for the month. */
export const GroupedColumnsWithLine: Story = {
  args: {
    "aria-label": "Inquiries and received leads",
    data: LEAD_MONTHS.slice(0, 6),
    series: [
      { field: "inquiries", label: "Inquiries", mark: SeriesMark.BAR },
      { field: "received", label: "Received", mark: SeriesMark.BAR },
      { field: "target", label: "Target", mark: SeriesMark.LINE, dashed: true },
    ],
  },
  play: async ({ canvas }) => {
    await canvas.findByRole("img", { name: "Inquiries and received leads" })
    await userEvent.tab()
    const tip = () => canvas.getByRole("status").textContent
    await waitFor(() => expect(tip()).toBe("AprInquiries64Received41Target45"))
  },
}

/** Leads so far, the forecast for the rest of the year and the target, both dashed: an empty value leaves a gap. */
export const LineWithTargetAndForecast: Story = {
  args: {
    "aria-label": "Leads against target",
    series: [
      { field: "actual", label: "Received", mark: SeriesMark.LINE, curve: SeriesCurve.SMOOTH },
      { field: "forecast", label: "Forecast", mark: SeriesMark.LINE, curve: SeriesCurve.SMOOTH, dashed: true },
      { field: "target", label: "Target", mark: SeriesMark.LINE, dashed: true },
    ],
  },
}

/** Several series as smooth areas, one over the other (not stacked). */
export const SmoothArea: Story = {
  args: {
    "aria-label": "Leads and projects per month",
    series: [
      { field: "received", label: "Leads", mark: SeriesMark.AREA, curve: SeriesCurve.SMOOTH },
      { field: "projects", label: "Projects", mark: SeriesMark.AREA, curve: SeriesCurve.SMOOTH },
    ],
  },
}

/** A running total as steps: one flat step per month. */
export const StepArea: Story = {
  args: {
    "aria-label": "Leads received this year",
    series: [{ field: "cumulative", label: "Total Received", mark: SeriesMark.AREA, curve: SeriesCurve.STEP }],
  },
}
