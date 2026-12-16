import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test'

import { RejectModal } from './RejectModal'

import { animationsSettled } from '@/ds/lib/motion'

/**
 * The approval queue's reason dialog. One component for a single reject, a bulk reject and
 * "ask for more information", so the copy and the required-reason rule cannot drift apart.
 * Bulk mode (LF-5) opens without a step: no progress tracker, the count in the title, and the
 * same reason saved on every selected request. The server refuses a reject without a reason on
 * both paths.
 */
const meta = {
  title: 'Screens/Approvals/Reject Modal',
  component: RejectModal,
  args: { step: null, bulkCount: 3, onClose: fn(), onConfirm: fn(), submitting: false },
} satisfies Meta<typeof RejectModal>

export default meta
type Story = StoryObj<typeof meta>

/** Bulk reject: the confirm button waits for a reason, then passes it on trimmed. */
export const BulkReasonRequired: Story = {
  play: async ({ args }) => {
    const dialog = await screen.findByRole('dialog', { name: /reject 3 requests/i })
    await waitFor(() => expect(dialog).toBeVisible())
    const confirm = screen.getByRole('button', { name: /confirm rejection/i })
    await expect(confirm).toBeDisabled()
    await userEvent.type(screen.getByLabelText(/reason for rejection/i), '  Outside the policy window  ')
    await expect(confirm).toBeEnabled()
    await userEvent.click(confirm)
    await waitFor(() => expect(args.onConfirm).toHaveBeenCalledWith('Outside the policy window'))
    await animationsSettled()
  },
}

/** One request selected reads in the singular. */
export const BulkSingle: Story = {
  args: { bulkCount: 1 },
  play: async () => {
    const dialog = await screen.findByRole('dialog', { name: /reject 1 request$/i })
    await waitFor(() => expect(dialog).toBeVisible())
    await animationsSettled()
  },
}

/** While the decisions run the reason is locked and the dialog cannot submit twice. */
export const Submitting: Story = {
  args: { submitting: true },
  play: async () => {
    await screen.findByRole('dialog')
    await expect(screen.getByLabelText(/reason for rejection/i)).toBeDisabled()
    await animationsSettled()
  },
}
