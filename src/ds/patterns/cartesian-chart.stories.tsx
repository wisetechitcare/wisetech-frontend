import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent, waitFor } from "storybook/test"

import {
  CartesianChart,
  HorizontalBarChart,
  SeriesCurve,
  SeriesMark,
  type CartesianSelection,
  type HorizontalBarItem,
} from "./cartesian-chart"
import { ChartCard } from "./chart-card"

import { animationsSettled } from "@/ds/lib/motion"

/** Every story's row: one month, with the fields that story draws. */
interface ChartMonth {
  month: string
  inquiries?: number
  received?: number
  target?: number
  projects?: number
  cumulative?: number
  actual?: number | null
  forecast?: number | null
  pending?: number
  notReceived?: number
  hold?: number
  won?: number
  basic?: number
  net?: number
  pf?: number
  tax?: number
  average?: number
  [status: `status:${string}`]: number
}

/** One financial year of leads. September is the current month: `actual` stops there and `forecast` carries on. */
const LEAD_MONTHS: ChartMonth[] = [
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

/** Leads by status: sample counts. */
const LEAD_STATUS_MONTHS: ChartMonth[] = [
  { month: "Apr", pending: 8, notReceived: 5, hold: 2, won: 12 },
  { month: "May", pending: 6, notReceived: 9, hold: 3, won: 10 },
  { month: "Jun", pending: 9, notReceived: 7, hold: 0, won: 14 },
  { month: "Jul", pending: 11, notReceived: 6, hold: 4, won: 13 },
  { month: "Aug", pending: 14, notReceived: 4, hold: 2, won: 11 },
  { month: "Sep", pending: 10, notReceived: 8, hold: 1, won: 17 },
]

/** Statuses as the server sends them: the admin chose their names and colours. */
const PROJECT_STATUSES = [
  { id: "1", name: "Cancelled", color: "#F59E0B" },
  { id: "2", name: "Completed", color: "#16A34A" },
  { id: "3", name: "On Hold", color: "#DC2626" },
  { id: "4", name: "Ongoing", color: "#2563EB" },
]

const PROJECT_STATUS_MONTHS: ChartMonth[] = [
  { month: "Apr", "status:1": 1, "status:2": 9, "status:3": 2, "status:4": 6 },
  { month: "May", "status:1": 0, "status:2": 7, "status:3": 1, "status:4": 8 },
  { month: "Jun", "status:1": 2, "status:2": 6, "status:3": 1, "status:4": 9 },
  { month: "Jul", "status:1": 1, "status:2": 4, "status:3": 3, "status:4": 12 },
  { month: "Aug", "status:1": 0, "status:2": 3, "status:3": 2, "status:4": 14 },
  { month: "Sep", "status:1": 1, "status:2": 1, "status:3": 1, "status:4": 16 },
]

/** Made-up round amounts: net pay and the deductions add up to the gross. */
const SALARY_MONTHS: ChartMonth[] = ["Apr", "May", "Jun", "Jul", "Aug", "Sep"].map((month, index) => {
  const net = 800 + index * 20
  return { month, basic: 600, net, pf: 80, tax: 40, average: (600 + net) / 2 }
})

const LEAD_SOURCES: HorizontalBarItem[] = [
  { label: "Partner Agency", value: 18 },
  { label: "Existing Client", value: 12 },
  { label: "Architect", value: 9, tone: "#9AA0DC" },
  { label: "Consultant", value: 6, tone: "amber" },
  { label: "Contractor", value: 0 },
]

const selectSource = fn<(item: HorizontalBarItem) => void>()

const selectMonth = fn<(row: ChartMonth, selection?: CartesianSelection<ChartMonth>) => void>()

/** Clicks a point given in the chart's own pixels. */
const clickAt = async (canvasElement: HTMLElement, x: number, y: number) => {
  const svg = canvasElement.querySelector<SVGSVGElement>("[data-slot=cartesian-chart] svg")!
  const { x: clientX, y: clientY } = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()!)
  await userEvent.pointer({ target: svg, coords: { clientX, clientY }, keys: "[MouseLeft]" })
}

/**
 * Columns, grouped columns, lines and areas from one component: the screen passes the rows, the category field and
 * the series. On a screen it sits in a `ChartCard`, whose title is also the chart's `aria-label`. Horizontal bars are
 * `HorizontalBarChart`, from the same file.
 */
const meta = {
  title: "Components/Charts/Cartesian Chart",
  component: CartesianChart<ChartMonth>,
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
} satisfies Meta<typeof CartesianChart<ChartMonth>>

export default meta
type Story = StoryObj<typeof meta>

/** One series of columns. The tooltip follows the pointer over a column. Tab into the chart, move with the arrow keys, Enter selects the month. */
export const Columns: Story = {
  play: async ({ canvas, canvasElement }) => {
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

    const { left, top, width, height } = canvasElement.querySelector(".ts-chart__bar > *")!.getBoundingClientRect()
    const pointer = { clientX: left + width / 2, clientY: top + height / 2 }
    await userEvent.pointer({ target: chart, coords: pointer })
    await waitFor(() => expect(tip()).toBe("AprReceived41"))
    await waitFor(() => {
      const { bottom } = document.querySelector("[data-slot=tooltip-content]")!.getBoundingClientRect()
      expect(pointer.clientY - bottom).toBeGreaterThanOrEqual(0)
      expect(pointer.clientY - bottom).toBeLessThan(10)
    })

    await userEvent.pointer({ target: chart, coords: { ...pointer, clientY: top - 10 } })
    await waitFor(() => expect(tip()).toBe(""))
    await animationsSettled()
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

/**
 * Monthly Leads Trend: one area per status, piled up, in the colours an admin gave the statuses. A click opens the
 * leads of that month and status. Enter takes the whole month, because the arrow keys move by month.
 */
export const StackedLeadsTrend: Story = {
  args: {
    "aria-label": "Monthly leads trend",
    data: LEAD_STATUS_MONTHS,
    series: [
      { field: "pending", label: "Pending", mark: SeriesMark.AREA, curve: SeriesCurve.SMOOTH, stack: "status", tone: "#EAB308" },
      { field: "notReceived", label: "Not Received", mark: SeriesMark.AREA, curve: SeriesCurve.SMOOTH, stack: "status", tone: "#DC2626" },
      { field: "hold", label: "Hold", mark: SeriesMark.AREA, curve: SeriesCurve.SMOOTH, stack: "status", tone: "#06B6D4" },
      { field: "won", label: "Received", mark: SeriesMark.AREA, curve: SeriesCurve.SMOOTH, stack: "status", tone: "#15803D" },
    ],
  },
  play: async ({ canvas, canvasElement }) => {
    await canvas.findByRole("img", { name: "Monthly leads trend" })
    const lines = [...canvasElement.querySelectorAll<SVGPathElement>(".ts-chart__line path")]
    await expect(lines.map((line) => line.getAttribute("stroke"))).toEqual(["#EAB308", "#DC2626", "#06B6D4", "#15803D"])

    // Just above the Pending line in April: inside the Not Received band, though Pending's own point is nearer.
    const [pending, notReceived] = lines.map((line) => line.getPointAtLength(0))
    await clickAt(canvasElement, pending.x + 2, pending.y + (notReceived.y - pending.y) * 0.25)
    await expect(selectMonth.mock.lastCall?.[0].month).toBe("Apr")
    await expect(selectMonth.mock.lastCall?.[1]).toMatchObject({ series: { field: "notReceived" }, value: 5 })
    await waitFor(() => expect(canvas.getByRole("status").textContent).toBe("AprPending8Not Received5Hold2Received12"))

    await userEvent.keyboard("{Enter}")
    await expect(selectMonth.mock.lastCall?.[0].month).toBe("Apr")
    await expect(selectMonth.mock.lastCall?.[1]).toBeUndefined()
    await animationsSettled()
  },
}

/** Monthly Projects Trend: the same chart, with its series built from the list of statuses. */
export const StackedProjectsTrend: Story = {
  args: {
    "aria-label": "Monthly projects trend",
    data: PROJECT_STATUS_MONTHS,
    series: PROJECT_STATUSES.map((status) => ({
      field: `status:${status.id}` as const,
      label: status.name,
      tone: status.color,
      mark: SeriesMark.AREA,
      curve: SeriesCurve.SMOOTH,
      stack: "status",
    })),
  },
}

/** Lead Reference on a company or contact: one column per month, split by status. A click names the month and the status. */
export const StackedLeadReference: Story = {
  args: {
    "aria-label": "Referred leads",
    data: LEAD_STATUS_MONTHS,
    series: [
      { field: "pending", label: "Pending", mark: SeriesMark.BAR, stack: "status", tone: "#EAB308" },
      { field: "notReceived", label: "Not Received", mark: SeriesMark.BAR, stack: "status", tone: "#DC2626" },
      { field: "won", label: "Received", mark: SeriesMark.BAR, stack: "status", tone: "#15803D" },
    ],
  },
  play: async ({ canvas, canvasElement }) => {
    await canvas.findByRole("img", { name: "Referred leads" })
    const boxes = [...canvasElement.querySelectorAll<SVGGraphicsElement>(".ts-chart__bar > *")].map((bar) => bar.getBBox())
    const months = LEAD_STATUS_MONTHS.length
    await expect(boxes).toHaveLength(months * 3)
    // May: the three statuses share one column, each starting where the one below ends.
    const [pending, notReceived, won] = [boxes[1], boxes[months + 1], boxes[months * 2 + 1]]
    await expect([notReceived.x, won.x]).toEqual([pending.x, pending.x])
    await expect(notReceived.y + notReceived.height).toBeCloseTo(pending.y, 1)
    await expect(won.y + won.height).toBeCloseTo(notReceived.y, 1)

    await clickAt(canvasElement, notReceived.x + notReceived.width / 2, notReceived.y + notReceived.height * 0.9)
    await expect(selectMonth.mock.lastCall?.[0].month).toBe("May")
    await expect(selectMonth.mock.lastCall?.[1]).toMatchObject({ series: { field: "notReceived" }, value: 9 })
    await waitFor(() => expect(canvas.getByRole("status").textContent).toBe("MayPending6Not Received9Received10"))
  },
}

/** Yearly salary: Basic beside a column of net pay plus deductions, with the average as a line that does not stack. */
export const StackedSalary: Story = {
  args: {
    "aria-label": "Monthly salary comparison",
    data: SALARY_MONTHS,
    series: [
      { field: "basic", label: "Basic Salary", mark: SeriesMark.BAR },
      { field: "net", label: "Net Payable", mark: SeriesMark.BAR, stack: "gross", tone: "success" },
      { field: "pf", label: "PF", mark: SeriesMark.BAR, stack: "gross", tone: "amber" },
      { field: "tax", label: "PTax", mark: SeriesMark.BAR, stack: "gross", tone: "danger" },
      { field: "average", label: "Average", mark: SeriesMark.LINE, tone: "purple" },
    ],
  },
  play: async ({ canvas, canvasElement }) => {
    await canvas.findByRole("img", { name: "Monthly salary comparison" })
    const boxes = [...canvasElement.querySelectorAll<SVGGraphicsElement>(".ts-chart__bar > *")].map((bar) => bar.getBBox())
    const months = SALARY_MONTHS.length
    const [basic, net, pf] = [boxes[0], boxes[months], boxes[months * 2]]
    await expect(net.x).toBeGreaterThan(basic.x + basic.width)
    await expect(pf.x).toBe(net.x)
    // The average (700) sits on the axis at its own value: between Basic (600) and Net Payable (800).
    const average = canvasElement.querySelector<SVGPathElement>(".ts-chart__line path")!.getPointAtLength(0)
    await expect(average.y).toBeLessThan(basic.y)
    await expect(average.y).toBeGreaterThan(net.y)
    await userEvent.tab()
    await waitFor(() =>
      expect(canvas.getByRole("status").textContent).toBe("AprBasic Salary600Net Payable800PF80PTax40Average700"),
    )
  },
}

/**
 * `HorizontalBarChart`: names on the left, the amount at the end of each bar. Tab into the chart, move with the arrow
 * keys, Enter opens a row. The tooltip adds the share, and shows on a bar, not on the empty space beside it.
 */
export const HorizontalBars: Story = {
  args: { "aria-label": "Leads by Source" },
  render: (args) => (
    <HorizontalBarChart aria-label={args["aria-label"]} items={LEAD_SOURCES} total={45} onSelect={selectSource} />
  ),
  play: async ({ canvas }) => {
    const chart = await canvas.findByRole("img", { name: "Leads by Source" })
    await userEvent.tab()
    await expect(chart).toHaveFocus()
    const tip = () => canvas.getByRole("status").textContent
    await waitFor(() => expect(tip()).toBe("Partner Agency1840%"))
    await userEvent.keyboard("{ArrowDown}")
    await waitFor(() => expect(tip()).toBe("Existing Client1227%"))
    await userEvent.keyboard("{Enter}")
    await expect(selectSource.mock.lastCall?.[0].label).toBe("Existing Client")

    const { right, top, height } = canvas.getByText("Contractor").getBoundingClientRect()
    const besideTheName = { clientX: right + 10, clientY: top + height / 2 }
    await userEvent.pointer({ target: chart, coords: { ...besideTheName, clientX: right + 200 } })
    await waitFor(() => expect(tip()).toBe(""))
    await userEvent.pointer({ target: chart, coords: besideTheName })
    await waitFor(() => expect(tip()).toBe("Contractor00%"))
    await animationsSettled()
  },
}
