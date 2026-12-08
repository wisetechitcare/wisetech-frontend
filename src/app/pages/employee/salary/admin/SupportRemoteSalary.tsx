import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { EmptyState } from '@/ds/patterns/empty-state';
import { Spinner } from '@/ds/ui/spinner';

import { RootState } from '@redux/store';
import { saveSelectedEmployee } from '@redux/slices/employee';
import { fetchCurrentEmployeeByEmpId } from '@services/employee';
import SalaryView from '../personal/SalaryView';

/**
 * Full-page salary view for a support-session target — same layout as their My Salary,
 * not a dialog over the payroll table.
 */
export function SupportRemoteSalary({
    targetEmployeeId,
    targetName,
}: {
    targetEmployeeId: string;
    targetName?: string | null;
}) {
    const dispatch = useDispatch();
    const selected = useSelector((state: RootState) => state.employee.selectedEmployee);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const ready = !!selected?.id && selected.id === targetEmployeeId;

    useEffect(() => {
        if (!targetEmployeeId || ready) return;
        let alive = true;
        setLoading(true);
        setError(null);
        fetchCurrentEmployeeByEmpId(targetEmployeeId)
            .then((res) => {
                if (!alive) return;
                const emp = res?.data?.employee;
                if (!emp) {
                    setError('Could not load that employee’s salary view.');
                    return;
                }
                dispatch(saveSelectedEmployee(emp));
            })
            .catch(() => {
                if (alive) setError('Could not load that employee’s salary view.');
            })
            .finally(() => {
                if (alive) setLoading(false);
            });
        return () => { alive = false; };
    }, [targetEmployeeId, ready, dispatch]);

    if (loading || (!ready && !error)) {
        return (
            <div className="grid min-h-96 place-items-center">
                <Spinner className="size-10 text-primary" aria-label="Loading salary" />
            </div>
        );
    }

    if (error || !ready) {
        return (
            <EmptyState
                variant="error"
                title={error || 'Employee not found.'}
                description={targetName ? `Target: ${targetName}` : undefined}
            />
        );
    }

    return (
        <div className="w-full min-w-0">
            <SalaryView fromAdmin />
        </div>
    );
}

export default SupportRemoteSalary;
