import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BellIcon } from 'lucide-react'
import { expect, screen, userEvent, waitFor } from 'storybook/test'

import { Avatar, AvatarFallback } from './avatar'
import { Button } from './button'
import { HoverCard, HoverCardContent, HoverCardTrigger } from './hover-card'
import { Input } from './input'
import { Label } from './label'
import { Popover, PopoverDescription, PopoverHeader, PopoverTitle } from './popover'

import { animationsSettled } from '@/ds/lib/motion'

const SIDES = ['top', 'right', 'bottom', 'left'] as const

/**
 * Small interactive panel anchored to a control — quick edits, filters, pickers. Not for long forms.
 * `children` is the trigger and `content` is any JSX. Give it a `PopoverTitle`, or an `aria-label`, so it has a name.
 * For a read-only preview on hover or focus (a person behind their name) use `HoverCard` — see Hover Preview.
 */
const meta = {
  title: 'Feedback & Overlays/Popover',
  component: Popover,
  args: {
    children: <Button variant="outline">Set reminder</Button>,
    content: (
      <PopoverHeader>
        <PopoverTitle>Reminder</PopoverTitle>
        <PopoverDescription>We&apos;ll nudge the approver if nothing happens.</PopoverDescription>
      </PopoverHeader>
    ),
  },
  argTypes: { children: { control: false }, content: { control: false }, anchor: { control: false } },
} satisfies Meta<typeof Popover>

export default meta
type Story = StoryObj<typeof meta>

/** Opens on click; Escape closes it and returns focus to the trigger. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole('button', { name: 'Set Reminder' })
    await userEvent.click(trigger)
    await expect(await screen.findByRole('dialog', { name: 'Reminder' })).toBeInTheDocument()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(trigger).toHaveFocus())
  },
}

/** Any one button can be the trigger, and any JSX the content. Focus moves to the first control on open. */
export const CustomTriggerAndContent: Story = {
  args: {
    align: 'start',
    children: (
      <Button variant="ghost" size="icon" aria-label="Set a reminder">
        <BellIcon aria-hidden />
      </Button>
    ),
    content: (
      <>
        <PopoverHeader>
          <PopoverTitle>Reminder</PopoverTitle>
          <PopoverDescription>We&apos;ll nudge the approver if nothing happens.</PopoverDescription>
        </PopoverHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="remind-after">Remind after (days)</Label>
          <Input id="remind-after" defaultValue="2" inputMode="numeric" />
        </div>
      </>
    ),
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Set a reminder' }))
    await waitFor(async () => expect(await screen.findByLabelText('Remind After (Days)')).toHaveFocus())
    await animationsSettled()
  },
}

/** The parent owns `open`, so an action inside can close the popover. */
export const Controlled: Story = {
  render: function ControlledPopover(args) {
    const [open, setOpen] = React.useState<boolean>(false)
    return (
      <Popover
        {...args}
        open={open}
        onOpenChange={setOpen}
        content={
          <>
            {args.content}
            <Button size="sm" onClick={() => setOpen(false)}>
              Save
            </Button>
          </>
        }
      />
    )
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Set Reminder' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Set Reminder' })).toHaveFocus())
  },
}

/** `side`, `align`, `sideOffset` and `alignOffset`. It flips to the other side when there's no room. */
export const Positioning: Story = {
  render: (args) => (
    <div className="flex flex-wrap justify-center gap-3 py-32">
      {SIDES.map((side) => (
        <Popover key={side} {...args} side={side} sideOffset={8}>
          <Button variant="outline">Open {side}</Button>
        </Popover>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Open Top' }))
    await expect(await screen.findByRole('dialog')).toHaveAttribute('data-side', 'top')
    await animationsSettled()
  },
}

/**
 * `HoverCard`: a floating preview on hover or focus — a person's details behind their name in a table or feed.
 * Supplementary only: everything in it must also be reachable by opening the record.
 */
export const HoverPreview: Story = {
  render: () => (
    <HoverCard>
      {/* delay lives on the trigger (Base UI), not the root */}
      <HoverCardTrigger
        href="#employee"
        delay={0}
        className="font-medium text-primary underline-offset-4 hover:underline"
      >
        Meera Joshi
      </HoverCardTrigger>
      <HoverCardContent className="w-72">
        <div className="flex gap-3">
          <Avatar>
            <AvatarFallback>MJ</AvatarFallback>
          </Avatar>
          <div className="space-y-1 text-sm">
            <p className="font-medium">Meera Joshi</p>
            <p className="text-muted-foreground">Senior MEP Engineer · Mumbai</p>
            <p className="text-muted-foreground">Reports to Arjun Rao</p>
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  ),
  play: async ({ canvas }) => {
    await userEvent.hover(canvas.getByRole('link', { name: 'Meera Joshi' }))
    await expect(await screen.findByText('Reports to Arjun Rao')).toBeInTheDocument()
    await animationsSettled()
  },
}
