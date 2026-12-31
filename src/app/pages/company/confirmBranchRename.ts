import { showDialog } from '@app/modules/common/components/ui/dialogStore'
import { fetchBranchNameUsage } from '@services/company'

export enum BranchRename {
  /** The branch and its past attendance take the new name. */
  EVERYWHERE = 'everywhere',
  /** Past attendance keeps the name it was saved with. */
  NEW_ONLY = 'new-only',
  CANCELLED = 'cancelled',
}

/**
 * Asks what a rename should do to past attendance, which stores the branch name as text. There is nothing to ask
 * when the name did not change or no past record carries it.
 */
export async function confirmBranchRename(branchId: string, from: string, to: string): Promise<BranchRename> {
  if (from === to) return BranchRename.NEW_ONLY
  const count = await fetchBranchNameUsage(branchId)
  if (!count) return BranchRename.NEW_ONLY

  const records = count === 1 ? '1 past attendance entry shows' : `${count.toLocaleString('en-IN')} past attendance entries show`
  const answer = await showDialog({
    variant: 'confirm',
    title: 'Rename This Branch?',
    message: `“${from}” will become “${to}”. ${records} the old name.`,
    confirmLabel: 'Rename Everywhere',
    denyLabel: 'Branch Only',
    cancelLabel: 'Cancel',
  })
  if (answer.isConfirmed) return BranchRename.EVERYWHERE
  return answer.isDenied ? BranchRename.NEW_ONLY : BranchRename.CANCELLED
}
