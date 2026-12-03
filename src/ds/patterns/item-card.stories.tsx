import type { Meta, StoryObj } from '@storybook/react-vite'
import { CalendarDays, ChevronRight, FileText } from 'lucide-react'
import { expect, fn, userEvent } from 'storybook/test'

import Button from '@/components/common/button/Button'
import { Avatar, AvatarFallback } from '@/ds/ui/avatar'
import { ItemGroup } from '@/ds/ui/item'
import { ItemCard } from './item-card'

import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants'

const TARA_AVATAR = (
  <Avatar aria-hidden>
    <AvatarFallback name="Tara Menon" />
  </Avatar>
)

const approve = fn()
const openDocument = fn()

const meta = {
  title: 'Components/Cards/Item Card',
  component: ItemCard,
  args: { title: 'Tara Menon' },
  decorators: [(Story) => <div className="max-w-lg"><Story /></div>],
} satisfies Meta<typeof ItemCard>

export default meta
type Story = StoryObj<typeof meta>

export const AvatarTitleDescription: Story = {
  args: { avatar: TARA_AVATAR, description: 'Product designer · Design' },
}

export const AvatarWithActions: Story = {
  args: {
    avatar: TARA_AVATAR,
    title: 'Tara Menon · Annual leave',
    description: '3–5 November · 3 days · applied yesterday',
    actions: (
      <>
        <Button size={ButtonSize.SM} variant={ButtonVariant.OUTLINE}>Decline</Button>
        <Button size={ButtonSize.SM} onClick={approve}>Approve</Button>
      </>
    ),
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Approve' }))
    await expect(approve).toHaveBeenCalled()
  },
}

export const IconTitleDescription: Story = {
  args: { icon: <CalendarDays aria-hidden />, title: 'Diwali — office closed', description: 'Company holiday' },
}

export const TrailingMetadata: Story = {
  args: {
    title: 'October payroll run',
    description: '248 employees · ready to review',
    trailing: <time dateTime="2026-10-31">31 Oct</time>,
  },
}

export const Clickable: Story = {
  render: () => (
    <ItemGroup>
      <div role="listitem">
        <ItemCard
          title="Leave policy"
          description="Types, accrual, carry-forward and sandwich rules"
          href="#leave-policy"
          trailing={<ChevronRight className="size-4" aria-hidden />}
        />
      </div>
      <div role="listitem">
        <ItemCard
          icon={<FileText aria-hidden />}
          title="Offer letter"
          description="PDF · signed 12 Oct"
          onClick={openDocument}
          trailing={<ChevronRight className="size-4" aria-hidden />}
        />
      </div>
    </ItemGroup>
  ),
  play: async ({ canvas }) => {
    openDocument.mockClear()
    const leavePolicy = canvas.getByRole('link', { name: 'Leave Policy' })
    const offerLetter = canvas.getByRole('button', { name: 'Offer Letter' })
    await expect(leavePolicy).toHaveAttribute('href', '#leave-policy')

    await userEvent.tab()
    await expect(leavePolicy).toHaveFocus()
    await userEvent.tab()
    await expect(offerLetter).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(openDocument).toHaveBeenCalledTimes(1)

    await userEvent.click(offerLetter)
    await expect(openDocument).toHaveBeenCalledTimes(2)
  },
}
