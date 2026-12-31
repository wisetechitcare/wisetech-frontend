interface BranchHeadCounts {
  /** Current staff: what the card shows and the employee list holds. */
  activeEmployeeCount?: number
  /** Every employee record in the branch, former staff included. */
  _count?: { Employees?: number }
}

/** Who a branch holds, in words: "10 active and 19 former employees". Empty when it holds nobody. */
export function describeBranchStaff(branch: BranchHeadCounts): string {
  const total = branch._count?.Employees ?? 0
  const active = Math.min(branch.activeEmployeeCount ?? total, total)
  const former = total - active
  if (!total) return ''
  const noun = total === 1 ? 'employee' : 'employees'
  if (!former) return `${active} active ${noun}`
  if (!active) return `${former} former ${noun}`
  return `${active} active and ${former} former ${noun}`
}
