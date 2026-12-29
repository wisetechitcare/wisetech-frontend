import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"

import { ChartCard } from "./chart-card"
import { ProgressRing, ProgressRingArc } from "./progress-ring"

/** One value out of a whole. On a screen it sits in a `ChartCard`, whose title is also the ring's `aria-label`. */
const meta = {
  title: "Components/Charts/Progress Ring",
  component: ProgressRing,
  decorators: [
    (Story, { args }) => (
      <div className="max-w-xs">
        <ChartCard title={args["aria-label"]}>
          <div className="flex justify-center">
            <Story />
          </div>
        </ChartCard>
      </div>
    ),
  ],
  args: {
    "aria-label": "Working time",
    value: 62,
    label: "of workday",
  },
} satisfies Meta<typeof ProgressRing>

export default meta
type Story = StoryObj<typeof meta>

/** Today's working time as a share of the workday. Screen readers hear the value and the caption. */
export const WorkingTime: Story = {
  play: async ({ canvas }) => {
    const meter = canvas.getByRole("meter", { name: "Working time" })
    await expect(meter).toHaveAttribute("aria-valuenow", "62")
    await expect(meter).toHaveAttribute("aria-valuetext", "62% of workday")
  },
}

/** A company's rating out of 10, with one decimal. */
export const CompanyRating: Story = {
  args: {
    "aria-label": "Company rating",
    value: 7.4,
    max: 10,
    tone: "amber",
    formatValue: (value) => value.toFixed(1),
    label: "out of 10",
  },
}

/** Pipeline health as a gauge open at the bottom. The screen picks the tone and the caption from the score band. */
export const PipelineHealth: Story = {
  args: {
    "aria-label": "Pipeline health",
    value: 72,
    arc: ProgressRingArc.THREE_QUARTER,
    tone: "success",
    formatValue: String,
    label: "Healthy",
  },
}

/** The month's attendance as a half arc, the value on its baseline. */
export const Attendance: Story = {
  args: {
    "aria-label": "Attendance",
    value: 85,
    arc: ProgressRingArc.HALF,
    tone: "success",
    label: "Present",
  },
  play: async ({ canvas }) => {
    const { width, height } = canvas.getByRole("meter", { name: "Attendance" }).getBoundingClientRect()
    await expect(Math.round(width / height)).toBe(2)
  },
}
