import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Laptop } from 'lucide-react'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import Button from '@/components/common/button/Button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ds/ui/table'
import { Modal, ModalCloseReason, ModalSize, type ModalProps } from './modal'

import { ButtonVariant } from '@/components/common/button/button-variants'
import { animationsSettled } from '@/ds/lib/motion'

const OPEN_LABEL = 'Open modal'
const POLICY_POINTS = Array.from({ length: 24 }, (_, index) => `Policy point ${index + 1}`)
const ASSET_CODES = Array.from({ length: 24 }, (_, index) => `WT-${100 + index}`)
const ASSETS_DESCRIPTION = 'Everything this employee has to hand back.'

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
 * **The modal shell for any content:** text, a table, a list, cards or your own layout. The header, close button,
 * scrolling and footer are already there.
 *
 * - Import: `import { Modal, ModalSize } from '@/ds/patterns/modal'`
 * - `title`, `description` and `icon` fill the header (Patterns / Brand Header).
 * - `onClose` gets a `ModalCloseReason`: the ✕, a click outside, or Escape.
 * - `closeDisabled` blocks all three, e.g. while saving.
 * - `footer` is optional and stays in view while the content scrolls. Buttons share the width equally in `SM` and
 *   `MD`, and sit on the right from `LG` up.
 * - Fields work here too, but for a form use Form Dialog: it asks before unsaved changes are lost, this does not.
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

/** A table, an icon, a description and buttons: only the rows scroll. From `LG` up the buttons sit on the right. */
export const WithFooter: Story = {
  args: {
    title: 'Assets to return',
    description: ASSETS_DESCRIPTION,
    icon: <Laptop />,
    size: ModalSize.LG,
    children: (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Asset</TableHead>
            <TableHead>Code</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ASSET_CODES.map((code) => (
            <TableRow key={code}>
              <TableCell>Laptop</TableCell>
              <TableCell>{code}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    ),
    footer: (
      <>
        <Button variant={ButtonVariant.OUTLINE}>Print</Button>
        <Button>Mark returned</Button>
      </>
    ),
  },
  play: async ({ canvas }) => {
    const dialog = await openModal(canvas)
    await expect(dialog).toHaveAccessibleDescription(ASSETS_DESCRIPTION)
    const frame = dialog.getBoundingClientRect()
    const print = within(dialog).getByRole('button', { name: /print/i }).getBoundingClientRect()
    const action = within(dialog).getByRole('button', { name: /mark returned/i }).getBoundingClientRect()
    await expect(action.bottom).toBeLessThan(frame.bottom)
    await expect(print.left).toBeGreaterThan(frame.left + frame.width / 2)
  },
}
