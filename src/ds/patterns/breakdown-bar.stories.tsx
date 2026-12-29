import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, waitFor } from 'storybook/test'
import { BreakdownBar } from './breakdown-bar'

/** How a whole splits into parts — a stacked bar with a legend that carries the facts. */
const meta = {
  title: 'Patterns/Breakdown Bar',
  component: BreakdownBar,
  decorators: [(Story) => <div className="max-w-sm"><Story /></div>],
  args: {
    segments: [
      { label: 'Casual Leave', value: 2, tone: 'blue', display: '2 days' },
      { label: 'Annual Leave', value: 1, tone: 'green', display: '1 day' },
      { label: 'Unpaid (LOP)', value: 2, tone: 'danger', display: '2 days', emphasis: true },
    ],
  },
} satisfies Meta<typeof BreakdownBar>

export default meta
type Story = StoryObj<typeof meta>

/** Leave allocation: paid types first, the unpaid part called out. Widths follow the values. */
export const Allocation: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('Unpaid (LOP)')).toBeInTheDocument()
    const track = canvasElement.querySelector('[data-slot=chart-bar]')!
    const starts = () =>
      [...track.querySelectorAll('.ts-chart__marks path, .ts-chart__marks rect')].map((bar) =>
        Math.round(((bar.getBoundingClientRect().left - track.getBoundingClientRect().left) / track.clientWidth) * 100),
      )
    await waitFor(() => expect(starts()).toEqual([0, 40, 60]), { timeout: 3000 })
  },
}

/** Gift handover: the delivery statuses in the admin's colours, with the inline legend for a card's summary. */
export const GiftHandover: Story = {
  args: {
    legend: 'inline',
    segments: [
      { label: 'Delivered', value: 46, tone: '#16a34a' },
      { label: 'Pending', value: 18, tone: '#f59e0b' },
      { label: 'Skipped', value: 4, tone: '#64748b' },
    ],
  },
}

/** Audit impact: each level's count and its share of all changes, worked out by the screen. */
export const AuditImpact: Story = {
  args: {
    segments: [
      { label: 'Critical', value: 3, tone: 'danger', display: '3 · 10%' },
      { label: 'Major', value: 9, tone: 'warning', display: '9 · 30%' },
      { label: 'Minor', value: 18, tone: 'info', display: '18 · 60%' },
    ],
  },
}

/** Increment year summary: the salary held over each run of months. Months still to come leave the track empty. */
export const IncrementYear: Story = {
  args: {
    total: 12,
    segments: [
      { label: 'Apr – Jun', value: 3, tone: 'neutral', display: '₹ 50,000 × 3' },
      { label: 'Jul – Dec', value: 6, tone: 'brand', display: '₹ 56,000 × 6' },
    ],
  },
}

/** Part of a larger whole: the rest of the track stays empty (e.g. 9 of 12 days used). */
export const PartOfTotal: Story = {
  args: {
    total: 12,
    segments: [
      { label: 'Taken', value: 7, tone: 'brand', display: '7 days' },
      { label: 'Pending Approval', value: 2, tone: 'warning', display: '2 days' },
    ],
  },
}

/** An admin-configured colour (hex) works like any tone. */
export const ConfiguredColours: Story = {
  args: {
    segments: [
      { label: 'Basic', value: 50000, tone: '#0f766e', display: '₹ 50,000' },
      { label: 'HRA', value: 20000, tone: '#7c3aed', display: '₹ 20,000' },
      { label: 'Special Allowance', value: 15000, tone: '#ea580c', display: '₹ 15,000' },
    ],
  },
}
