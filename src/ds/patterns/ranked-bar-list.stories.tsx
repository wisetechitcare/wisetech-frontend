import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent, waitFor } from "storybook/test"

import { ChartCard } from "./chart-card"
import { RankedBarList } from "./ranked-bar-list"

import type { BreakdownSegment } from "./breakdown-bar"

const selectItem = fn<(item: BreakdownSegment) => void>()

/** How much of its track each row's bar fills, in percent. */
const barShares = (canvasElement: HTMLElement) =>
  [...canvasElement.querySelectorAll("[data-slot=chart-bar]")].map((track) => {
    const bar = track.querySelector(".ts-chart__marks path, .ts-chart__marks rect")
    return bar ? Math.round((bar.getBoundingClientRect().width / track.getBoundingClientRect().width) * 100) : 0
  })

/**
 * Amounts side by side as horizontal bars. On a screen it sits in a `ChartCard`. The screen sorts the rows, and
 * passes `total` when each row should also show its share.
 */
const meta = {
  title: "Components/Charts/Ranked Bar List",
  component: RankedBarList,
  decorators: [
    (Story, { name }) => (
      <div className="max-w-md">
        <ChartCard title={name}>
          <Story />
        </ChartCard>
      </div>
    ),
  ],
  args: {
    items: [
      { label: "Partner Agency", value: 18 },
      { label: "Existing Client", value: 12 },
      { label: "Architect", value: 9 },
      { label: "Consultant", value: 6 },
      { label: "Contractor", value: 0 },
    ],
    total: 45,
    onSelect: selectItem,
  },
} satisfies Meta<typeof RankedBarList>

export default meta
type Story = StoryObj<typeof meta>

/** Leads by referral, largest first, each with its share. A row opens its leads; the empty one has none to open. */
export const LeadReferrals: Story = {
  play: async ({ canvas, canvasElement }) => {
    const names = ["Partner Agency 18 40%", "Existing Client 12 27%", "Architect 9 20%", "Consultant 6 13%", "Contractor 0 0%"]
    const rows = canvas.getAllByRole("button")
    await expect(rows).toHaveLength(names.length)
    for (const [index, name] of names.entries()) await expect(rows[index]).toHaveAccessibleName(name)
    await waitFor(() => expect(barShares(canvasElement)).toEqual([100, 67, 50, 33, 0]), { timeout: 3000 })
    await expect(canvas.getByRole("button", { name: /Contractor/ })).toBeDisabled()

    await userEvent.tab()
    await expect(canvas.getByRole("button", { name: /Partner Agency/ })).toHaveFocus()
    await userEvent.tab()
    await userEvent.keyboard("{Enter}")
    await expect(selectItem.mock.lastCall?.[0].label).toBe("Existing Client")
  },
}

/** A month's check-ins against its 22 working days, in the colours the admin set. Nothing to open. */
export const WorkingPattern: Story = {
  args: {
    items: [
      { label: "Early Check-In", value: 11, tone: "#22c55e" },
      { label: "Late Check-In", value: 4, tone: "#f59e0b" },
      { label: "Early Check-Out", value: 2, tone: "#6366f1" },
      { label: "Late Check-Out", value: 5, tone: "#ef4444" },
      { label: "Missing Check-Out", value: 0, tone: "#9ca3af" },
    ],
    max: 22,
    total: undefined,
    onSelect: undefined,
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole("button")).toBeNull()
    await waitFor(() => expect(barShares(canvasElement)[0]).toBe(50), { timeout: 3000 })
  },
}

/** Time logged on a task, per person: each amount reads as a duration. */
export const TimeShare: Story = {
  args: {
    items: [
      { label: "Ananya Rao", value: 200, display: "3h 20m" },
      { label: "Kabir Mehta", value: 135, display: "2h 15m" },
      { label: "Leela Iyer", value: 45, display: "45m" },
    ],
    total: 380,
    onSelect: undefined,
  },
}
