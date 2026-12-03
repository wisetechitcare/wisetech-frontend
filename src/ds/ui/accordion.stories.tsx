import type { Meta, StoryObj } from '@storybook/react-vite'
import { Pencil } from 'lucide-react'
import { expect, userEvent, waitFor } from 'storybook/test'

import IconButton from '@/components/common/button/IconButton'
import { Accordion, AccordionContent, AccordionHeader, AccordionItem, AccordionTrigger } from './accordion'

import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants'
import { animationsSettled } from '@/ds/lib/motion'

const POLICIES = [
  { id: 'carry', q: 'How much leave carries forward?', a: 'Up to the carry-forward limit set in the leave policy. The rest lapses on 31 March.' },
  { id: 'half', q: 'Can I take half a day?', a: 'Yes. A half day counts as 0.5 against your balance.' },
  { id: 'sandwich', q: 'Do weekends between leave days count?', a: 'Only when your branch has the sandwich rule switched on.' },
]

const LOCKED_POLICY_ID = 'half'

const meta = {
  title: 'Components/Accordion',
  component: Accordion,
  render: (args) => (
    <Accordion className="max-w-lg" {...args}>
      {POLICIES.map((p) => (
        <AccordionItem key={p.id} value={p.id}>
          <AccordionTrigger>{p.q}</AccordionTrigger>
          <AccordionContent>{p.a}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  ),
} satisfies Meta<typeof Accordion>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole('button', { name: 'Can I take half a day?' })
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(trigger)
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'))
    await waitFor(() => expect(canvas.getByText(/counts as 0.5/)).toBeVisible())
    await animationsSettled()
  },
}

export const DefaultOpen: Story = {
  args: { defaultValue: ['carry'] },
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getByText(/carry-forward limit/)).toBeVisible())
    await animationsSettled()
  },
}

export const Multiple: Story = {
  args: { multiple: true, defaultValue: ['carry', 'half'] },
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getByText(/counts as 0.5/)).toBeVisible())
    await animationsSettled()
  },
}

export const Disabled: Story = {
  render: (args) => (
    <Accordion className="max-w-lg" {...args}>
      {POLICIES.map((p) => (
        <AccordionItem key={p.id} value={p.id} disabled={p.id === LOCKED_POLICY_ID}>
          <AccordionTrigger>{p.q}</AccordionTrigger>
          <AccordionContent>{p.a}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  ),
  play: async ({ canvas }) => {
    const [carry, locked, sandwich] = POLICIES.map((p) => canvas.getByRole('button', { name: p.q }))
    await expect(locked).toBeDisabled()
    await expect(getComputedStyle(locked).opacity).toBe('0.5')
    carry.focus()
    await userEvent.tab()
    await expect(sandwich).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(sandwich).toHaveAttribute('aria-expanded', 'true'))
    await userEvent.keyboard(' ')
    await waitFor(() => expect(sandwich).toHaveAttribute('aria-expanded', 'false'))
    await expect(locked).toHaveAttribute('aria-expanded', 'false')
    await animationsSettled()
  },
}

export const HeaderActions: Story = {
  render: (args) => (
    <Accordion className="max-w-lg" {...args}>
      {POLICIES.map((p) => (
        <AccordionItem key={p.id} value={p.id}>
          <AccordionHeader className="pr-2">
            <AccordionTrigger>{p.q}</AccordionTrigger>
            <IconButton
              variant={ButtonVariant.TINTED}
              size={ButtonSize.SM}
              icon={<Pencil aria-hidden />}
              label={`Edit ${p.q}`}
            />
          </AccordionHeader>
          <AccordionContent>{p.a}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  ),
  play: async ({ canvas }) => {
    const [first] = POLICIES
    const trigger = canvas.getByRole('button', { name: first.q })
    const edit = canvas.getByRole('button', { name: `Edit ${first.q}` })
    await expect(trigger).not.toContainElement(edit)
    await userEvent.click(edit)
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(trigger)
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'))
    await animationsSettled()
  },
}
