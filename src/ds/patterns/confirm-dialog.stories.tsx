import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test'

import Button from '@/components/common/button/Button'
import { Field, FieldDescription, FieldLabel } from '@/ds/ui/field'
import { Textarea } from '@/ds/ui/textarea'
import { ConfirmDialog } from './confirm-dialog'

import { ButtonVariant } from '@/components/common/button/button-variants'
import { animationsSettled } from '@/ds/lib/motion'

const onRevoke = fn()

/**
 * The recipe for a destructive action that needs a reason: Admin → All Leave Requests → Revoke.
 * The reason goes in `children` as a kit Field + Textarea; the confirm button stays disabled until it is
 * filled. `onConfirm` returns a promise: it closes on success and stays open on failure, so the typed
 * reason is not lost (the caller shows the error as a toast).
 */
function RevokeLeave({ fail = false }: { fail?: boolean }) {
  const [open, setOpen] = React.useState(false)
  const [reason, setReason] = React.useState('')
  return (
    <>
      <Button variant={ButtonVariant.DESTRUCTIVE} onClick={() => setOpen(true)}>
        Revoke
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o)
          if (!o) setReason('')
        }}
        variant="delete"
        title="Revoke this leave?"
        description="The days go back to the employee's balance and they are notified with your reason."
        confirmLabel="Revoke leave"
        confirmDisabled={!reason.trim()}
        onConfirm={async () => {
          onRevoke(reason.trim())
          if (fail) throw new Error('Network error')
        }}
      >
        <Field>
          <FieldLabel htmlFor="story-revoke-reason">Reason</FieldLabel>
          <Textarea
            id="story-revoke-reason"
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <FieldDescription>Shown to the employee and kept in the audit trail.</FieldDescription>
        </Field>
      </ConfirmDialog>
    </>
  )
}

const meta = {
  title: 'Feedback & Overlays/Modal/Confirm Dialog With Reason',
  component: ConfirmDialog,
  args: { open: false, onOpenChange: fn(), title: '' },
  render: () => <RevokeLeave />,
  beforeEach: () => {
    onRevoke.mockReset()
  },
} satisfies Meta<typeof ConfirmDialog>

export default meta
type Story = StoryObj<typeof meta>

/** The confirm button waits for a reason; confirming passes it on and closes. */
export const ReasonRequired: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: /revoke/i }))
    const dialog = await screen.findByRole('alertdialog')
    await waitFor(() => expect(dialog).toBeVisible())
    const confirm = screen.getByRole('button', { name: /revoke leave/i })
    await expect(confirm).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Reason'), 'Approved by mistake')
    await expect(confirm).toBeEnabled()
    await userEvent.click(confirm)
    await waitFor(() => expect(onRevoke).toHaveBeenCalledWith('Approved by mistake'))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    await animationsSettled()
  },
}

/** A failed request keeps the dialog open with the reason intact, so the user can retry. */
export const FailureKeepsReason: Story = {
  render: () => <RevokeLeave fail />,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: /revoke/i }))
    await screen.findByRole('alertdialog')
    await userEvent.type(screen.getByLabelText('Reason'), 'Duplicate request')
    await userEvent.click(screen.getByRole('button', { name: /revoke leave/i }))
    await waitFor(() => expect(onRevoke).toHaveBeenCalledTimes(1))
    await expect(screen.getByRole('alertdialog')).toBeVisible()
    await expect(screen.getByLabelText('Reason')).toHaveValue('Duplicate request')
    await animationsSettled()
  },
}
