import { beforeEach, describe, expect, it, vi } from 'vitest'
import { showDialog } from '@app/modules/common/components/ui/dialogStore'
import { fetchBranchNameUsage } from '@services/company'
import { BranchRename, branchSavedMessage, confirmBranchRename } from './confirmBranchRename'

vi.mock('@app/modules/common/components/ui/dialogStore', () => ({ showDialog: vi.fn() }))
vi.mock('@services/company', () => ({ fetchBranchNameUsage: vi.fn() }))

const answer = (isConfirmed: boolean, isDenied: boolean) =>
  vi.mocked(showDialog).mockResolvedValue({ isConfirmed, isDenied, isDismissed: !isConfirmed && !isDenied })

describe('confirmBranchRename', () => {
  beforeEach(() => vi.clearAllMocks())

  it('does not ask, or even count, when the name is unchanged', async () => {
    expect(await confirmBranchRename('b1', 'Pune', 'Pune')).toBe(BranchRename.NEW_ONLY)
    expect(fetchBranchNameUsage).not.toHaveBeenCalled()
  })

  it('does not ask when no past attendance carries the name', async () => {
    vi.mocked(fetchBranchNameUsage).mockResolvedValue(0)
    expect(await confirmBranchRename('b1', 'Pune', 'Pune West')).toBe(BranchRename.NO_PAST_RECORDS)
    expect(showDialog).not.toHaveBeenCalled()
  })

  it('says why nothing was asked when no past attendance carried the old name', () => {
    expect(branchSavedMessage(BranchRename.NO_PAST_RECORDS, 'Pune', 'Pune West')).toContain('No past attendance used “Pune”')
    expect(branchSavedMessage(BranchRename.EVERYWHERE, 'Pune', 'Pune West')).toBe('Branch and past attendance renamed.')
    expect(branchSavedMessage(BranchRename.NEW_ONLY, 'Pune', 'Pune')).toBe('Branch updated.')
  })

  it.each([
    [true, false, BranchRename.EVERYWHERE],
    [false, true, BranchRename.NEW_ONLY],
    [false, false, BranchRename.CANCELLED],
  ])('confirmed %s, other choice %s: %s', async (confirmed, denied, expected) => {
    vi.mocked(fetchBranchNameUsage).mockResolvedValue(1240)
    answer(confirmed, denied)
    expect(await confirmBranchRename('b1', 'Pune', 'Pune West')).toBe(expected)
    expect(vi.mocked(showDialog).mock.calls[0][0].message).toContain('1,240 past attendance entries')
  })
})
