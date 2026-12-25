import { useState, useEffect, useCallback } from 'react';
import { payrollService, type PayrollLedger } from '../services/payrollService';

/** PARTLY_LOCKED: some of the month's companies are locked, the rest still draft. */
export type PayrollPhase = 'NOT_GENERATED' | 'DRAFT' | 'PARTLY_LOCKED' | 'LOCKED';

/**
 * The month's payroll across the org family. Generating writes one header per company, so a
 * month can hold several, and each is locked or unlocked on its own.
 */
export function usePayrollStatus(month: number, year: number) {
  const [payrolls, setPayrolls] = useState<PayrollLedger[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const fetchStatus = useCallback(async () => {
    setIsLoading(true);
    try {
      const all = await payrollService.getAllPayrolls();
      setPayrolls(all.filter((p) => p.month === month && p.year === year));
    } catch {
      setPayrolls([]);
    } finally {
      setIsLoading(false);
    }
  }, [month, year]);

  useEffect(() => { fetchStatus(); }, [fetchStatus]);

  const locked = payrolls.filter((p) => p.lockedAt);
  const phase: PayrollPhase = payrolls.length === 0
    ? 'NOT_GENERATED'
    : locked.length === payrolls.length
      ? 'LOCKED'
      : locked.length > 0
        ? 'PARTLY_LOCKED'
        : 'DRAFT';

  /** The most recent lock among the month's companies, for "Locked on …". */
  const lockedAt = locked.map((p) => p.lockedAt as string).sort().at(-1) ?? null;

  return { payrolls, phase, lockedAt, lockedCount: locked.length, isLoading, refetch: fetchStatus };
}
