import { useState, type ReactNode } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test'
import { Archive } from 'lucide-react'

import Button from '@/components/common/button/Button'
import { ConfirmDialog, ConfirmDialogKind } from './ConfirmDialog'

import { ButtonVariant } from '@/components/common/button/button-variants'
import { animationsSettled } from '@/ds/lib/motion'

const OPEN_DIALOG_LABEL = 'Open modal'
const CANCEL_LABEL = 'Cancel'
const FOOTER_FILL_RATIO = 0.8

interface DialogTriggerProps {
  onClose: () => void
  renderDialog: (open: boolean, close: () => void) => ReactNode
}

function DialogTrigger({ onClose, renderDialog }: DialogTriggerProps) {
  const [open, setOpen] = useState<boolean>(false)
  const close = () => {
    setOpen(false)
    onClose()
  }

  return (
    <>
      <Button variant={ButtonVariant.OUTLINE} onClick={() => setOpen(true)}>
        {OPEN_DIALOG_LABEL}
      </Button>
      {renderDialog(open, close)}
    </>
  )
}

const widthOf = (element: Element) => element.getBoundingClientRect().width

const openDialogAndCompareFooterButtons: Story['play'] = async ({ canvas }) => {
  await userEvent.click(canvas.getByRole('button', { name: new RegExp(OPEN_DIALOG_LABEL, 'i') }))
  const cancel = await screen.findByRole('button', { name: CANCEL_LABEL })
  await animationsSettled()
  const confirm = cancel.nextElementSibling!
  const footerWidth = widthOf(cancel.parentElement!)

  await expect(Math.abs(widthOf(cancel) - widthOf(confirm))).toBeLessThan(1)
  await expect(widthOf(cancel) + widthOf(confirm)).toBeGreaterThan(footerWidth * FOOTER_FILL_RATIO)
}

/**
 * **The one modal for the whole app.** Use it for every confirm, delete, discard, warning
 * and success / error / info notice. Don't build a new modal for these.
 *
 * - Import: `import { ConfirmDialog } from '@/components/common/modal/ConfirmDialog'`
 * - Pick a `variant`. It sets the icon, colour, title and button labels. Override any of them with props.
 * - `showCancel={false}` gives a single acknowledge button (notices).
 * - `secondaryAction` adds a third button, `loading` locks the modal while the action runs.
 * - `requireReason` asks for a reason (up to 250 characters) and passes it to `onConfirm`. It is the only field.
 * - Two buttons always split the footer 50/50.
 * - For a form use Form Dialog. For any other content use Modal, which this is built on.
 */
const meta = {
  title: 'Feedback & Overlays/Modal/Confirm Dialog',
  component: ConfirmDialog,
  render: (args) => (
    <DialogTrigger
      onClose={args.onClose}
      renderDialog={(open, close) => <ConfirmDialog {...args} open={open} onClose={close} />}
    />
  ),
  args: {
    open: false,
    variant: ConfirmDialogKind.CONFIRM,
    title: 'Publish Announcement?',
    message: 'Everyone in the organization will be notified.',
    confirmLabel: 'Publish',
    onClose: fn(),
    onConfirm: fn(),
  },
} satisfies Meta<typeof ConfirmDialog>

export default meta
type Story = StoryObj<typeof meta>

/** Default: ask before an action. Cancel and the action share the footer width equally. */
export const Confirm: Story = {
  play: openDialogAndCompareFooterButtons,
}

/** Destructive action: danger button, named after what it does. `requireReason` asks why first. */
export const Delete: Story = {
  args: {
    variant: ConfirmDialogKind.DELETE,
    title: 'Delete Meera Joshi?',
    message: 'Her attendance, leave and payslips stay in reports. This cannot be undone.',
    confirmLabel: 'Delete employee',
    requireReason: true,
  },
  play: async (context) => {
    await openDialogAndCompareFooterButtons(context)
    const { onConfirm } = context.args
    const reason = screen.getByRole('textbox', { name: 'Reason' })
    const confirm = screen.getByRole('button', { name: /delete employee/i })
    const dialogHeight = screen.getByRole('dialog').offsetHeight

    await userEvent.click(confirm)
    await expect(await screen.findByText('Enter a reason.')).toBeVisible()
    await expect(reason).toHaveFocus()
    await expect(onConfirm).not.toHaveBeenCalled()

    await userEvent.paste('\n'.repeat(300))
    await expect(reason).toHaveValue('\n'.repeat(250))
    await expect(screen.getByRole('dialog').offsetHeight - dialogHeight).toBeLessThanOrEqual(32)

    await userEvent.clear(reason)
    await userEvent.type(reason, ' Left the company ')
    await userEvent.click(confirm)
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('Left the company'))
  },
}

/** Leaving a form with unsaved edits. Cancel keeps the user where they are. */
export const Discard: Story = {
  args: {
    variant: ConfirmDialogKind.DISCARD,
    title: undefined,
    message: "Your changes to this employee haven't been saved.",
    confirmLabel: undefined,
  },
}

/** Risky but allowed: warning icon. */
export const Warning: Story = {
  args: {
    variant: ConfirmDialogKind.WARNING,
    title: 'Run October Payroll?',
    message: '248 payslips will be generated and locked.',
    confirmLabel: 'Run payroll',
  },
}

/** Notice: one acknowledge button (`showCancel={false}`). */
export const SuccessNotice: Story = {
  args: {
    variant: ConfirmDialogKind.SUCCESS,
    title: 'Payslips Sent',
    message: '248 employees received their October payslip.',
    confirmLabel: undefined,
    showCancel: false,
  },
}

/** Notice: something failed. */
export const ErrorNotice: Story = {
  args: {
    variant: ConfirmDialogKind.ERROR,
    title: "Couldn't Send Payslips",
    message: 'The mail server rejected the batch. Nothing was sent.',
    confirmLabel: undefined,
    showCancel: false,
  },
}

/** Notice: information only. */
export const InfoNotice: Story = {
  args: {
    variant: ConfirmDialogKind.INFO,
    title: 'Probation Extended',
    message: 'Ishaan Verma stays on probation until 12 December.',
    confirmLabel: undefined,
    showCancel: false,
  },
}

/** A third choice between Cancel and the action. */
export const WithSecondaryAction: Story = {
  args: {
    variant: ConfirmDialogKind.DISCARD,
    title: undefined,
    message: "Your changes to this employee haven't been saved.",
    confirmLabel: undefined,
    secondaryAction: { label: 'Save as draft', onClick: fn() },
  },
}

/** Any icon: pass a registry icon name or your own node. */
export const CustomIcon: Story = {
  args: {
    variant: ConfirmDialogKind.DELETE,
    title: 'Archive Gift Run',
    message: 'Archive “Diwali Sweets”? You can unarchive it later.',
    confirmLabel: 'Archive',
    icon: <Archive className="size-6" aria-hidden />,
  },
}

/** While the action runs: buttons are disabled and the action shows `loadingLabel`. */
export const Loading: Story = {
  args: {
    loading: true,
    loadingLabel: 'Publishing…',
  },
}
