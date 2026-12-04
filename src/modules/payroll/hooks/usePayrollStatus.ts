import { useState, useEffect, useCallback } from 'react';
import { payrollService, type PayrollLedger } from '../services/payrollService';

export type PayrollPhase = 'NOT_GENERATED' | 'DRAFT' | 'LOCKED';

export function usePayrollStatus(month: number, year: number) {
  const [payroll, setPayroll] = useState<PayrollLedger | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const fetchStatus = useCallback(async () => {
    setIsLoading(true);
    try {
      const payrolls = await payrollService.getAllPayrolls();
      const match = payrolls.find((p) => p.month === month && p.year === year);
      setPayroll(match ?? null);
    } catch {
      setPayroll(null);
    } finally {
      setIsLoading(false);
    }
  }, [month, year]);

  useEffect(() => { fetchStatus(); }, [fetchStatus]);

  const phase: PayrollPhase = !payroll
    ? 'NOT_GENERATED'
    : payroll.lockedAt
      ? 'LOCKED'
      : 'DRAFT';

  return { payroll, phase, isLoading, refetch: fetchStatus };
}
