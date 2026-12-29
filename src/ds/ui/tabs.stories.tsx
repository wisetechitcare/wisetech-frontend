import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  CalendarCheck, CalendarX, CircleQuestionMark, FileText, Flag, Image, LayoutGrid, Notebook, ShieldCheck, Video,
} from 'lucide-react'
import { expect, fn, userEvent, waitFor } from 'storybook/test'

import { Tabs, TabsContent } from './tabs'

import { animationsSettled } from '@/ds/lib/motion'

const ATTENDANCE = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'my-attendance', label: 'My Attendance', icon: CalendarCheck },
  { id: 'my-leaves', label: 'My Leaves', icon: CalendarX },
  { id: 'rules', label: 'Rules', icon: Notebook },
  { id: 'faqs', label: 'FAQs', icon: CircleQuestionMark, disabled: true },
]

/**
 * Switch between related views. `blue` is for a module's bar, which paints the
 * dark background itself; `pill` (the default) is a compact switch. Pass the tabs as a
 * list: each takes an optional `icon`, `count` and `disabled`. They scroll sideways when they do not fit.
 */
const meta = {
  title: 'Navigation/Tabs',
  component: Tabs,
  args: { onTabChange: fn() },
  // Controlled, as on a screen.
  render: function Render(args) {
    const [activeTabId, setActiveTabId] = useState<string | undefined>(args.activeTabId)
    return <Tabs {...args} activeTabId={activeTabId} onTabChange={(id) => (setActiveTabId(id), args.onTabChange?.(id))} />
  },
} satisfies Meta<typeof Tabs>

export default meta
type Story = StoryObj<typeof meta>

export const BlueTextOnly: Story = {
  args: {
    variant: 'blue',
    className: 'bg-brand-500',
    'aria-label': 'Attendance',
    activeTabId: 'overview',
    tabs: ATTENDANCE.map(({ id, label }) => ({ id, label })),
  },
}

/** The last tab is disabled. The panels are `TabsContent` children. */
export const BlueWithIcon: Story = {
  args: {
    variant: 'blue',
    className: 'gap-0 bg-brand-500',
    'aria-label': 'Attendance',
    activeTabId: 'overview',
    tabs: ATTENDANCE,
    children: ATTENDANCE.map(({ id, label }) => <TabsContent key={id} value={id} className="bg-background pt-2">{label} content</TabsContent>),
  },
  play: async ({ args, canvas }) => {
    const leaves = canvas.getByRole('tab', { name: 'My Leaves' })
    await userEvent.click(leaves)
    await expect(args.onTabChange).toHaveBeenCalledWith('my-leaves')
    await expect(leaves).toHaveAttribute('aria-selected', 'true')
    // Animate UI keeps the outgoing panel mounted while it animates out.
    await waitFor(() => expect(canvas.getByRole('tabpanel')).toHaveTextContent('My Leaves content'))
    // The arrow keys move between tabs; Enter selects.
    await userEvent.keyboard('{ArrowRight}')
    await expect(canvas.getByRole('tab', { name: 'Rules' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByRole('tab', { name: 'Rules' })).toHaveAttribute('aria-selected', 'true')
    await expect(canvas.getByRole('tab', { name: 'FAQs' })).toHaveAttribute('aria-disabled', 'true')
    await waitFor(() => expect(canvas.getByRole('tabpanel')).toHaveTextContent('Rules content'))
    // The panel fades in: the contrast check must see it arrived.
    await animationsSettled()
  },
}

export const BlueWithCount: Story = {
  args: {
    variant: 'blue',
    className: 'bg-brand-500',
    'aria-label': 'Attendance',
    activeTabId: 'my-leaves',
    tabs: [
      { id: 'overview', label: 'Overview', icon: LayoutGrid },
      { id: 'my-attendance', label: 'My Attendance', icon: CalendarCheck, count: 2 },
      { id: 'my-leaves', label: 'My Leaves', icon: CalendarX, count: 5 },
    ],
  },
}

export const PillTextOnly: Story = {
  args: {
    variant: 'pill',
    'aria-label': 'Period',
    activeTabId: 'monthly',
    tabs: [
      { id: 'daily', label: 'Daily' },
      { id: 'weekly', label: 'Weekly' },
      { id: 'monthly', label: 'Monthly' },
      { id: 'yearly', label: 'Yearly' },
      { id: 'custom', label: 'Custom' },
    ],
  },
}

/** The last tab is disabled. */
export const PillWithIcon: Story = {
  args: {
    variant: 'pill',
    'aria-label': 'Configuration',
    activeTabId: 'categories',
    tabs: [
      { id: 'categories', label: 'Categories', icon: Flag },
      { id: 'limits', label: 'Employee Limits', icon: ShieldCheck },
      { id: 'topics', label: 'Question Topics', icon: CircleQuestionMark, disabled: true },
    ],
  },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('tab', { name: 'Employee Limits' }))
    await expect(args.onTabChange).toHaveBeenCalledWith('limits')
    await expect(canvas.getByRole('tab', { name: 'Employee Limits' })).toHaveAttribute('aria-selected', 'true')
  },
}

export const PillWithCount: Story = {
  args: {
    variant: 'pill',
    'aria-label': 'Media',
    activeTabId: 'photos',
    tabs: [
      { id: 'photos', label: 'Photos', icon: Image, count: 24 },
      { id: 'videos', label: 'Videos', icon: Video, count: 8 },
      { id: 'documents', label: 'Documents', icon: FileText, count: 3 },
    ],
  },
}
