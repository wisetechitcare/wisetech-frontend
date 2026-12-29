import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import Button from '@/components/common/button/Button'
import { Modal, ModalCloseReason, ModalSize, type ModalProps } from './modal'

import { ButtonVariant } from '@/components/common/button/button-variants'
import { animationsSettled } from '@/ds/lib/motion'

const OPEN_LABEL = 'Open modal'
const POLICY_POINTS = Array.from({ length: 24 }, (_, index) => `Policy point ${index + 1}`)

function ModalTrigger({ onClose, ...props }: ModalProps) {
  const [open, setOpen] = React.useState<boolean>(false)
  return (
    <>
      <Button variant={ButtonVariant.OUTLINE} onClick={() => setOpen(true)}>
        {OPEN_LABEL}
      </Button>
      <Modal
        {...props}
        open={open}
        onClose={(reason) => {
          setOpen(false)
          onClose(reason)
        }}
      />
    </>
  )
}

const openModal = async (canvas: ReturnType<typeof within>) => {
  await userEvent.click(canvas.getByRole('button', { name: new RegExp(OPEN_LABEL, 'i') }))
  const dialog = await screen.findByRole('dialog')
  await waitFor(() => expect(dialog).toBeVisible())
  await animationsSettled()
  return dialog
}

/**
 * **The modal shell for content that is not a form.** The header, close button, scrolling and footer are already there.
 *
 * - Import: `import { Modal, ModalSize } from '@/ds/patterns/modal'`
 * - `onClose` gets a `ModalCloseReason`: the ✕, a click outside, or Escape.
 * - `closeDisabled` blocks all three, e.g. while saving.
 * - `footer` buttons share the width equally and stay in view while the content scrolls.
 * - For a form use Form Dialog: it asks before unsaved changes are lost, this does not.
 * - For a yes / no question or a notice use Confirm Dialog, which is built on this.
 */
const meta = {
  title: 'Feedback & Overlays/Modal/Modal',
  component: Modal,
  args: {
    open: false,
    onClose: fn(),
    title: 'Leave policy',
    size: ModalSize.MD,
    children: (
      <ul className="list-disc space-y-3 ps-5">
        {POLICY_POINTS.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    ),
  },
  render: (args) => <ModalTrigger {...args} />,
} satisfies Meta<typeof Modal>

export default meta
type Story = StoryObj<typeof meta>

/** Any content. Long content scrolls inside the modal; the header stays in view. */
export const Content: Story = {
  play: async ({ canvas, args }) => {
    const dialog = await openModal(canvas)
    await expect(dialog.getBoundingClientRect().height).toBeLessThan(window.innerHeight)
    await expect(within(dialog).getByRole('button', { name: 'Close' })).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(args.onClose).toHaveBeenCalledWith(ModalCloseReason.ESC))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  },
}
