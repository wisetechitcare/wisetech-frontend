import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent } from 'storybook/test'
import { Briefcase, Building2, CalendarDays, ShieldCheck } from 'lucide-react'
import { Badge } from '@/ds/ui/badge'
import { Button } from '@/ds/ui/button'
import { EntityCard } from './entity-card'

/**
 * The default card for application screens: a record, an entity or a place to go. One component — static
 * or interactive depending on the props:
 *
 * - no `href` / `onOpen` → static, nothing clickable except the `actions` you pass;
 * - `href` → the whole card is one link; `onOpen` → the whole card is one button;
 * - `disabled` → visible, not clickable (say why in `status`).
 *
 * `actions` always stay separately clickable and never trigger the card's own link or button.
 */
const meta = {
  title: 'Components/Cards/Entity Card',
  component: EntityCard,
  args: {
    title: 'Senior MEP Engineer',
    subtitle: 'Engineering · Mumbai — Andheri',
    icon: <Briefcase />,
    tone: 'purple',
  },
  decorators: [(Story) => <div className="w-96"><Story /></div>],
} satisfies Meta<typeof EntityCard>

export default meta
type Story = StoryObj<typeof meta>

/** Static: information only. No link, no button, no hover lift. */
export const Static: Story = {
  args: {
    status: <Badge variant="success" dot>Open</Badge>,
    description: 'Lead HVAC and plumbing design for commercial towers; coordinate with structural and architects on site.',
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole('link')).not.toBeInTheDocument()
    await expect(canvas.queryByRole('button')).not.toBeInTheDocument()
    await expect(canvasElement.querySelector('[data-slot="entity-card"]')).toHaveAttribute('data-variant', 'panel')
  },
}

const onApply = fn()
const onHistory = fn()

/** With actions: content, meta and footer, and only the buttons are clickable. */
export const WithActions: Story = {
  args: {
    title: 'Leave balance',
    subtitle: 'Leave year April 2026 – March 2027',
    icon: <CalendarDays />,
    tone: 'blue',
    status: <Badge variant="success" dot>On track</Badge>,
    meta: <Badge variant="neutral">Policy: Standard</Badge>,
    footer: 'Updated 2 days ago',
    actions: (
      <>
        <Button size="sm" onClick={onApply}>Apply leave</Button>
        <Button size="sm" variant="ghost" onClick={onHistory}>View history</Button>
      </>
    ),
    children: (
      <dl className="grid grid-cols-3 gap-4 text-sm">
        {[['Annual', '12'], ['Sick', '6.5'], ['Comp-off', '1']].map(([label, days]) => (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="tabular text-xl font-semibold">{days}</dd>
          </div>
        ))}
      </dl>
    ),
  },
  beforeEach: () => {
    onApply.mockReset()
    onHistory.mockReset()
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('link')).not.toBeInTheDocument()
    await userEvent.click(canvas.getByText('Updated 2 days ago'))
    await expect(onApply).not.toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: 'Apply Leave' }))
    await expect(onApply).toHaveBeenCalledOnce()
  },
}

const onShare = fn()
const onOpenRecord = fn()
const onViewPeople = fn()

/**
 * Interactive: `href` makes the whole card a link, `onOpen` makes it a button, `disabled` switches both
 * off. Each is one Tab stop with a visible focus ring; the footer buttons are their own Tab stops and
 * never fire the card's action.
 */
export const Interactive: Story = {
  decorators: [(Story) => <div className="w-[min(1100px,calc(100vw-2rem))]"><Story /></div>],
  render: () => (
    <div className="grid gap-4 md:grid-cols-3">
      <EntityCard
        title="Senior MEP Engineer"
        subtitle="href — the whole card is a link"
        icon={<Briefcase />}
        tone="purple"
        href="#role-1"
        status={<Badge variant="success" dot>Open</Badge>}
        actions={<Button size="sm" variant="outline" onClick={onShare}>Share advert</Button>}
      />
      <EntityCard
        title="Pune office"
        subtitle="onOpen — the whole card is a button"
        icon={<Building2 />}
        tone="cyan"
        onOpen={onOpenRecord}
        openLabel="Edit branch Pune office"
        actions={<Button size="sm" variant="outline" onClick={onViewPeople}>12 Employees</Button>}
      />
      <EntityCard
        title="Approvals"
        subtitle="disabled — visible, not clickable"
        icon={<ShieldCheck />}
        tone="purple"
        href="#approvals"
        disabled
        status={<Badge variant="neutral">Not set up</Badge>}
      />
    </div>
  ),
  beforeEach: () => {
    onShare.mockReset()
    onOpenRecord.mockReset()
    onViewPeople.mockReset()
  },
  play: async ({ canvas }) => {
    const link = canvas.getByRole('link', { name: 'Senior MEP Engineer' })
    await expect(link).toHaveAttribute('href', '#role-1')
    // The link's click area is the whole card: it is positioned against the card, not a header inside it.
    await expect((link as HTMLElement).offsetParent).toBe(link.closest('[data-interactive]'))

    await userEvent.click(canvas.getByRole('button', { name: 'Share Advert' }))
    await expect(onShare).toHaveBeenCalledOnce()

    await userEvent.click(canvas.getByRole('button', { name: '12 Employees' }))
    await expect(onViewPeople).toHaveBeenCalledOnce()
    await expect(onOpenRecord).not.toHaveBeenCalled()

    const open = canvas.getByRole('button', { name: 'Edit branch Pune office' })
    open.focus()
    await userEvent.keyboard('{Enter}')
    await expect(onOpenRecord).toHaveBeenCalledOnce()

    await expect(canvas.queryByRole('link', { name: 'Approvals' })).not.toBeInTheDocument()
  },
}
