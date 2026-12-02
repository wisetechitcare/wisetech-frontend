import { describe, test, expect, vi, beforeEach } from 'vitest';

const create = vi.fn().mockResolvedValue({});
const update = vi.fn().mockResolvedValue({});
vi.mock('@services/company', () => ({
  createSalaryHistory: (...a: unknown[]) => create(...a),
  updateSalaryHistory: (...a: unknown[]) => update(...a),
  deleteSalaryHistory: vi.fn(),
}));
vi.mock('@services/employee', () => ({ fetchAllEmployeeSalaryAllTimeDateRage: vi.fn() }));

const { incrementService } = await import('./incrementService');

beforeEach(() => vi.clearAllMocks());

const base = { effectiveDate: '2026-04-01' };

describe('incrementService write payload', () => {
  test('legacy call without payBasis is unchanged (monthly x 12, no new fields)', async () => {
    await incrementService.createIncrement('e1', { ...base, newSalary: 50000 });
    expect(create).toHaveBeenCalledWith({ employeeId: 'e1', effectiveFrom: '2026-04-01', ctcInLpa: 600000 });
    await incrementService.updateIncrement('e1', 'r1', { ...base, newSalary: 50000 });
    expect(update).toHaveBeenCalledWith('r1', { employeeId: 'e1', effectiveFrom: '2026-04-01', ctcInLpa: 600000 });
  });
  test('ANNUAL sends the amount as ctcInLpa', async () => {
    await incrementService.createIncrement('e1', { ...base, payBasis: 'ANNUAL', rateAmount: 600000 });
    expect(create).toHaveBeenCalledWith({ employeeId: 'e1', effectiveFrom: '2026-04-01', payBasis: 'ANNUAL', rateAmount: 600000, ctcInLpa: 600000 });
  });
  test('MONTHLY sends amount x 12', async () => {
    await incrementService.updateIncrement('e1', 'r1', { ...base, payBasis: 'MONTHLY', rateAmount: 30000 });
    expect(update).toHaveBeenCalledWith('r1', { employeeId: 'e1', effectiveFrom: '2026-04-01', payBasis: 'MONTHLY', rateAmount: 30000, ctcInLpa: 360000 });
  });
  test('HOURLY omits ctcInLpa', async () => {
    await incrementService.createIncrement('e1', { ...base, payBasis: 'HOURLY', rateAmount: 150 });
    const body = create.mock.calls[0][0];
    expect(body).toEqual({ employeeId: 'e1', effectiveFrom: '2026-04-01', payBasis: 'HOURLY', rateAmount: 150 });
    expect('ctcInLpa' in body).toBe(false);
  });
});
