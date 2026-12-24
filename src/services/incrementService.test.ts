import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';

const create = vi.fn().mockResolvedValue({});
const update = vi.fn().mockResolvedValue({});
vi.mock('@services/company', () => ({
  createSalaryHistory: (...a: unknown[]) => create(...a),
  updateSalaryHistory: (...a: unknown[]) => update(...a),
  deleteSalaryHistory: vi.fn(),
}));
vi.mock('@services/employee', () => ({ fetchAllEmployeeSalaryAllTimeDateRage: vi.fn() }));

const { incrementService, deriveYearlyAnalytics, deriveAllTimeAnalytics } = await import('./incrementService');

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

describe('scheduled (future-dated) revisions', () => {
  const rec = (id: string, effectiveDate: string, newSalary: number) => ({
    id, effectiveDate, newSalary, previousSalary: 0, incrementAmount: 0, incrementPercentage: 0, createdAt: effectiveDate,
  });
  const history = [rec('a', '2026-09-01', 12000), rec('b', '2026-12-01', 15000), rec('c', '2027-02-01', 18000)];

  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-23T10:00:00')); });
  afterEach(() => vi.useRealTimers());

  test('months paid at the future rate are flagged scheduled, earlier ones are not', () => {
    const yearly = deriveYearlyAnalytics(history, '2026')!;
    const scheduled = yearly.graphData.filter(p => p.scheduled).map(p => p.label);
    expect(scheduled).toEqual(['Feb', 'Mar']);
    expect(yearly.graphData.find(p => p.isCurrentMonth)?.label).toBe('Dec');
    expect(yearly.scheduledRevisionCount).toBe(1);
    expect(yearly.nextScheduledMonth).toBe('Feb 2027');
  });

  test('current salary is the one in force today, not the scheduled one', () => {
    expect(deriveAllTimeAnalytics(history)!.currentSalary).toBe(15000);
    const points = deriveAllTimeAnalytics(history)!.graphData;
    expect(points.find(p => p.label === '2027')?.scheduled).toBe(true);
    expect(points.find(p => p.label === '2026')?.scheduled).toBe(false);
  });
});
