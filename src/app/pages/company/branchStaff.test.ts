import { describe, expect, it } from 'vitest'
import { describeBranchStaff } from './branchStaff'

describe('describeBranchStaff', () => {
  it.each([
    [10, 29, '10 active and 19 former employees'],
    [4, 4, '4 active employees'],
    [1, 1, '1 active employee'],
    [0, 0, ''],
  ])('%i active of %i', (active, total, expected) => {
    expect(describeBranchStaff({ activeEmployeeCount: active, _count: { Employees: total } })).toBe(expected)
  })

  // Deleting a branch deletes the records in it, so a branch with only former staff must not read as empty.
  it('still reports a branch that holds only former staff', () => {
    expect(describeBranchStaff({ activeEmployeeCount: 0, _count: { Employees: 3 } })).toBe('3 former employees')
  })
})
