import type { Meta, StoryObj } from '@storybook/react-vite'
import { CalendarDays, ChevronRight, FileText, Receipt } from 'lucide-react'
import { expect, fn, userEvent } from 'storybook/test'

import Button from '@/components/common/button/Button'
import { Avatar, AvatarFallback } from './avatar'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from './item'

import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants'

const DOCUMENTS = [
  { name: 'Offer letter', meta: 'PDF · signed 12 Oct' },
  { name: 'October payslip', meta: 'PDF · issued 31 Oct' },
]

/**
 * A row in a short list — approvals, reminders, people, settings links. Media, text, actions. For
 * data with columns, sorting or paging use the table instead.
 */
const meta = {
  title: 'Components/Item',
  component: Item,
  decorators: [(Story) => <div className="max-w-lg"><Story /></div>],
} satisfies Meta<typeof Item>

export default meta
type Story = StoryObj<typeof meta>

const approve = fn()
const openDocument = fn()

/** A decision row: who, what, and the two actions inline. */
export const ApprovalRow: Story = {
  render: () => (
    <ItemGroup>
      <Item role="listitem" variant="outline">
        <ItemMedia>
          <Avatar aria-hidden>
            <AvatarFallback name="Tara Menon" />
          </Avatar>
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Tara Menon · Annual leave</ItemTitle>
          <ItemDescription>3–5 November · 3 days · applied yesterday</ItemDescription>
        </ItemContent>
        <ItemActions>
          <Button size={ButtonSize.SM} variant={ButtonVariant.OUTLINE}>Decline</Button>
          <Button size={ButtonSize.SM} onClick={approve}>Approve</Button>
        </ItemActions>
      </Item>
    </ItemGroup>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Approve' }))
    await expect(approve).toHaveBeenCalled()
  },
}

/** Icon rows — a "coming up" list. (ItemSeparator is for item stacks that are not lists.) */
export const IconList: Story = {
  render: () => (
    <ItemGroup>
      <Item role="listitem" size="sm">
        <ItemMedia variant="icon">
          <CalendarDays aria-hidden />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Diwali — office closed</ItemTitle>
        </ItemContent>
        <ItemContent>
          <time dateTime="2026-11-01" className="text-xs text-muted-foreground">1 Nov</time>
        </ItemContent>
      </Item>
      <Item role="listitem" size="sm">
        <ItemMedia variant="icon">
          <Receipt aria-hidden />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>October payroll run</ItemTitle>
        </ItemContent>
        <ItemContent>
          <time dateTime="2026-10-31" className="text-xs text-muted-foreground">31 Oct</time>
        </ItemContent>
      </Item>
    </ItemGroup>
  ),
}

/** A whole row as a link (settings navigation). */
export const LinkRow: Story = {
  render: () => (
    <Item variant="muted" render={<a href="#leave-policy" />}>
      <ItemContent>
        <ItemTitle>Leave policy</ItemTitle>
        <ItemDescription>Types, accrual, carry-forward and sandwich rules</ItemDescription>
      </ItemContent>
      <ItemActions>
        <ChevronRight className="size-4" aria-hidden />
      </ItemActions>
    </Item>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: /Leave Policy/ })).toHaveAttribute('href', '#leave-policy')
  },
}

export const ClickableRow: Story = {
  render: () => (
    <ItemGroup>
      {DOCUMENTS.map((doc) => (
        <div key={doc.name} role="listitem">
          <Item
            variant="outline"
            render={<button type="button" />}
            onClick={() => openDocument(doc.name)}
            className="text-left hover:bg-muted"
          >
            <ItemMedia variant="icon">
              <FileText aria-hidden />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{doc.name}</ItemTitle>
              <ItemDescription>{doc.meta}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <ChevronRight className="size-4" aria-hidden />
            </ItemActions>
          </Item>
        </div>
      ))}
    </ItemGroup>
  ),
  play: async ({ canvas }) => {
    openDocument.mockClear()
    const offerLetter = canvas.getByRole('button', { name: /Offer Letter/ })

    await userEvent.tab()
    await expect(offerLetter).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(openDocument).toHaveBeenLastCalledWith('Offer letter')
    await userEvent.keyboard(' ')
    await expect(openDocument).toHaveBeenCalledTimes(2)

    await userEvent.click(canvas.getByRole('button', { name: /October Payslip/ }))
    await expect(openDocument).toHaveBeenLastCalledWith('October payslip')
    await expect(openDocument).toHaveBeenCalledTimes(3)
  },
}
