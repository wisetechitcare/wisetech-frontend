import React, { useMemo, useState, useCallback } from "react";
import { Dayjs } from "dayjs";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@redux/store";
import SalarySummaryCard from "./SalarySummaryCard";
import { DataTable } from '@/ds/patterns/data-table';

import ExportButton from "@app/modules/common/components/ExportButton";
import { useSalaryFilters, SalaryFilterToolbar, StatusFilter } from "./SalaryTableFilters";
import { useSalaryMaster } from "@modules/payroll/hooks/useSalaryComponentNames";
import QuickPayModal from "@modules/payroll/components/modals/QuickPayModal";
import PayrollRunExclusionsDialog from "./PayrollRunExclusionsDialog";
import { saveSelectedEmployee } from "@redux/slices/employee";
import { saveToggleChange } from "@redux/slices/attendanceStats";
import { Dialog, DialogTitle, DialogContent, Box, CircularProgress } from "@mui/material";
import { Button } from "@/ds/ui/button";
import { Badge } from "@/ds/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip";
import { WtCloseButton } from "@app/modules/common/components/ui/tw/WtCloseButton";
import SalaryView from "../personal/SalaryView";
import { fetchCurrentEmployeeByEmpId } from "@services/employee";
import { getCurrencyLocale, currencyPrefix } from '@utils/currency';
import { formatDate } from '@utils/dateFormats';
import { payrollService } from "@modules/payroll/services/payrollService";
import { usePayrollStatus, type PayrollPhase } from "@modules/payroll/hooks/usePayrollStatus";
import { toast, confirmDialog } from "@app/modules/common/components/ui/feedback";
import { showDialog } from "@app/modules/common/components/ui/dialogStore";
import { Calculator, Lock, Unlock, Info } from "lucide-react";
import { apiErrorMessage } from '@utils/apiError';
import { canSection } from '@utils/can';
import type { PayrollRunExclusion } from '@modules/payroll/types/payroll.types';

interface MonthlySalaryProps {
  month: Dayjs;
  employeesData: any;
  isLoading?: boolean;
  // Notifies the parent so it can refetch — the API returns active employees
  // only by default, so inactive ones must be requested from the server.
  onStatusFilterChange?: (status: StatusFilter) => void;
}

interface SalarySummary {
  totalEmployeesPaid: number;
  totalPayableAmount: number;
  totalGrossAmount: number;
  totalDeductAmount: number;
  totalPaidAmount: number;
}

/**
 * Sort order for the Action column: most outstanding first.
 *
 *   0 Pay        — salary still owed (govt may be owed too)
 *   1 Pay Govt   — salary settled, statutory dues left
 *   2 Paid ✓     — nothing left to pay
 *   3 Not generated — no payroll row for the month yet, so nothing can be paid against it
 *   4 —          — no employee on the row, so no action at all
 *
 * Must stay in step with the button the cell renders; both read the same two
 * fields, so a row can never sort into a bucket its label disagrees with.
 */
const payActionRank = (row: any): number => {
  if (!row?.employeeId) return 4;
  if (!row.payrollGenerated) return 3;
  const salaryDue = Math.round(Number(row.dueAmount) || 0);
  const govtDue = Math.round(Number(row.govtPending) || 0);
  if (salaryDue > 0) return 0;
  if (govtDue > 0) return 1;
  return 2;
};

/** Cell value for the Action column — the words on the button, so the column's own
 *  search box matches what the reader sees rather than a rank number. */
const PAY_ACTION_LABEL = ['Pay', 'Pay Govt', 'Paid ✓', 'Not generated', '-'];

const PHASE_BADGE: Record<PayrollPhase, { label: string; variant: 'neutral' | 'warning' | 'success' }> = {
  NOT_GENERATED: { label: 'Not Generated', variant: 'neutral' },
  DRAFT: { label: 'Draft', variant: 'warning' },
  LOCKED: { label: 'Locked', variant: 'success' },
};

const MonthlySalary: React.FC<MonthlySalaryProps> = ({ month, employeesData, isLoading = false, onStatusFilterChange }) => {
  const canWriteSalary = canSection("finance.salary", "write");

  const dispatch = useDispatch();
  const employeeIdCurrent = useSelector((state: RootState) => state.employee.currentEmployee.id);
  const toggleChange = useSelector((state: RootState) => state.attendanceStats.toggleChange);

  // Employee selected via the Pay button — opens the payout dialog on this page
  const [payTarget, setPayTarget] = useState<{ employeeId: string; name: string; category?: 'SALARY' | 'GOVERNMENT' } | null>(null);
  // Employee details modal state
  const [selectedEmpForDetail, setSelectedEmpForDetail] = useState<any | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  // Employees the last payroll run left out, with the reason; opens the list after a run.
  const [runExclusions, setRunExclusions] = useState<{ configFailures: PayrollRunExclusion[]; failedEmployees: PayrollRunExclusion[] } | null>(null);

  const { payroll, phase, refetch: refetchPayrollStatus } = usePayrollStatus(month.month() + 1, month.year());

  const triggerSalaryRefetch = useCallback(() => {
    dispatch(saveToggleChange(!toggleChange));
  }, [dispatch, toggleChange]);

  const handleGenerate = useCallback(async () => {
    const confirmed = await confirmDialog({
      icon: 'info',
      title: phase === 'NOT_GENERATED' ? 'Generate Payroll' : 'Regenerate Payroll',
      text: phase === 'NOT_GENERATED'
        ? `Generate salary records for ${month.format('MMMM YYYY')}? This snapshots the current calculations into draft records.`
        : `Regenerate salary for ${month.format('MMMM YYYY')}? This recalculates all unlocked salary records.`,
      confirmText: phase === 'NOT_GENERATED' ? 'Generate' : 'Regenerate',
    });
    if (!confirmed) return;

    setActionLoading(true);
    try {
      const result = await payrollService.generatePayroll(month.month() + 1, month.year());
      const meta = result?.data?.meta;
      const configFailures = meta?.configFailures ?? [];
      const failedEmployees = meta?.failedEmployees ?? [];
      const excluded = configFailures.length + failedEmployees.length;
      await refetchPayrollStatus();
      triggerSalaryRefetch();
      toast({
        icon: excluded ? 'warning' : 'success',
        title: excluded ? 'Payroll Generated, Some Employees Not Paid' : 'Payroll Generated',
        text: meta
          ? `${meta.regeneratedCount} records calculated${meta.lockedCount ? `, ${meta.lockedCount} locked (unchanged)` : ''}${excluded ? `, ${excluded} not paid (see the list)` : ''}`
          : 'Salary records saved as draft.',
      });
      if (excluded) setRunExclusions({ configFailures, failedEmployees });
    } catch (err: any) {
      toast({ icon: 'error', title: 'Generation Failed', text: apiErrorMessage(err, 'An error occurred.') });
    } finally {
      setActionLoading(false);
    }
  }, [phase, month, refetchPayrollStatus, triggerSalaryRefetch]);

  const handleLock = useCallback(async () => {
    if (!payroll) return;
    const confirmed = await confirmDialog({
      icon: 'warning',
      title: 'Lock Payroll',
      text: `Lock ${month.format('MMMM YYYY')} payroll? Salary records become immutable — config changes will not affect this month. You can unlock later with a reason.`,
      confirmText: 'Lock',
    });
    if (!confirmed) return;

    setActionLoading(true);
    try {
      const result = await payrollService.lockPayroll(payroll.id);
      await refetchPayrollStatus();
      triggerSalaryRefetch();
      toast({
        icon: 'success',
        title: 'Payroll Locked',
        text: `${result?.data?.lockedCount ?? ''} salary records locked for ${month.format('MMMM YYYY')}.`,
      });
    } catch (err: any) {
      toast({ icon: 'error', title: 'Lock Failed', text: apiErrorMessage(err, 'An error occurred.') });
    } finally {
      setActionLoading(false);
    }
  }, [payroll, month, refetchPayrollStatus, triggerSalaryRefetch]);

  const handleUnlock = useCallback(async () => {
    if (!payroll) return;
    const result = await showDialog({
      variant: 'warning',
      title: 'Unlock Payroll',
      message: `Why are you unlocking ${month.format('MMMM YYYY')} payroll? Unlocked records can be regenerated and will reflect current config.`,
      confirmLabel: 'Unlock',
      cancelLabel: 'Cancel',
      input: { placeholder: 'Reason for unlocking…', label: 'Reason', required: true },
    });
    if (!result.isConfirmed || !result.value) return;

    setActionLoading(true);
    try {
      const res = await payrollService.unlockPayroll(payroll.id, result.value);
      await refetchPayrollStatus();
      triggerSalaryRefetch();
      toast({
        icon: 'success',
        title: 'Payroll Unlocked',
        text: `${res?.data?.unlockedCount ?? ''} salary records unlocked. You can now regenerate.`,
      });
    } catch (err: any) {
      toast({ icon: 'error', title: 'Unlock Failed', text: apiErrorMessage(err, 'An error occurred.') });
    } finally {
      setActionLoading(false);
    }
  }, [payroll, month, refetchPayrollStatus, triggerSalaryRefetch]);

  const filters = useSalaryFilters(employeesData);
  const { filteredEmployeeSummaries, statusFilter } = filters;

  // Fetch full employee data when a row is clicked
  const handleRowClick = async (employeeId: string, rowName?: string, rowId?: string) => {
    if (!employeeId) return;
    setLoadingDetail(true);
    try {
      const response = await fetchCurrentEmployeeByEmpId(employeeId);
      const fullEmployee = response?.data?.employee;

      if (!fullEmployee) {
        console.warn('Employee data not found in response');
        setSelectedEmpForDetail(null);
        return;
      }

      // Preserve the display name from the table row if available
      if (rowName && !fullEmployee.users?.firstName) {
        fullEmployee._displayName = rowName;
        fullEmployee._displayId = rowId;
      }

      console.log('📋 Loaded employee:', fullEmployee);
      dispatch(saveSelectedEmployee(fullEmployee));
      setSelectedEmpForDetail(fullEmployee);
    } catch (error) {
      console.error('Error fetching employee details:', error);
      setSelectedEmpForDetail(null);
    } finally {
      setLoadingDetail(false);
    }
  };

  const { resolveComponent } = useSalaryMaster();
  const tds1Comp = resolveComponent('Professional Fees');
  const tds2Comp = resolveComponent('TDS 2');
  const tds1Name = tds1Comp?.shortCode ? tds1Comp.shortCode.toUpperCase() : tds1Comp?.displayName ? tds1Comp.displayName.toUpperCase() : 'TDS';
  const tds2Name = tds2Comp?.shortCode ? tds2Comp.shortCode.toUpperCase() : tds2Comp?.displayName ? tds2Comp.displayName.toUpperCase() : 'TDS 2';

  // Memoized calculation for optimal performance
  const salarySummary = useMemo<SalarySummary>(() => {
    if (!employeesData?.message) {
      return {
        totalEmployeesPaid: 0,
        totalPayableAmount: 0,
        totalGrossAmount: 0,
        totalDeductAmount: 0,
        totalPaidAmount: 0,
      };
    }

    const employeeSummaries = filteredEmployeeSummaries;

    // Use reduce for better performance
    const totals = employeeSummaries.reduce(
      (acc: any, summary: any) => {
        if (summary?.rawTotals) {
          const { netAmount = 0, amountPaid = 0, totalGrossPayAmount = 0, totalDeductedAmount = 0 } = summary.rawTotals;

          if (amountPaid > 0) {
            acc.totalEmployeesPaid += 1;
          }
          acc.totalPayableAmount += (netAmount - amountPaid);
          acc.totalGrossAmount += totalGrossPayAmount;
          acc.totalDeductAmount += totalDeductedAmount;
          acc.totalPaidAmount += amountPaid;
        }
        return acc;
      },
      {
        totalEmployeesPaid: 0,
        totalPayableAmount: 0,
        totalGrossAmount: 0,
        totalDeductAmount: 0,
        totalPaidAmount: 0,
      }
    );

    return {
      ...totals,
    };
  }, [filteredEmployeeSummaries]);

  const totalPayableAmountTillDate = useMemo(() => {
    return filteredEmployeeSummaries.reduce((sum: number, summary: any) => {
      const rawTotals = summary.rawTotals || {};
      const netAmount = Number(rawTotals.netAmount ?? 0);
      const amountPaid = Number(rawTotals.amountPaid ?? 0);
      return sum + Math.max(0, netAmount - amountPaid);
    }, 0);
  }, [filteredEmployeeSummaries]);

  // Transform employee data for table
  const tableData = useMemo(() => {
    const rows = filteredEmployeeSummaries.map((summary: any) => {
      const rawTotals = summary.rawTotals || {};

      return {
        id: summary.employeeCode || 'N/A',
        employeeId: summary.employeeId || null,
        // Absent on an older API response: keep the Pay button rather than hide it by mistake.
        payrollGenerated: summary.payrollGenerated ?? true,
        name: summary.fullName || 'N/A',
        subOrganization: summary.subOrganization || 'N/A',
        department: summary.department || 'N/A',
        branch: summary.branch || 'N/A',
        basicSalary: rawTotals.basicSalary ?? '-',
        overTimeAmount: rawTotals?.overTimeAmount ?? '-',
        totalSalaryAfterAttendance: rawTotals.totalSalaryAfterAttendance ?? '-',
        netAmount: rawTotals.netAmount ?? '-',
        amountPaid: rawTotals.amountPaid ?? '-',
        dueAmount: rawTotals.dueAmount ?? '-',
        // Statutory (govt) dues still unpaid — TDS/PT/TDS2 owed minus non-retention
        // challans paid. Falls back to governmentPaid for stale API responses.
        govtOwed: (Number(rawTotals.professionalFeesDeducted) || 0)
          + (Number(rawTotals.tds2Deducted) || 0)
          + (Number(rawTotals.professionalTaxDeducted) || 0),
        govtPending: Math.max(0,
          (Number(rawTotals.professionalFeesDeducted) || 0)
          + (Number(rawTotals.tds2Deducted) || 0)
          + (Number(rawTotals.professionalTaxDeducted) || 0)
          - (Number(rawTotals.statutoryPaid ?? rawTotals.governmentPaid) || 0)
        ),
        professionalFees: rawTotals.professionalFeesDeducted ?? 0,
        tds2: rawTotals.tds2Deducted ?? 0,
        professionalTax: rawTotals.professionalTaxDeducted ?? 0,
        retention: rawTotals.retentionDeducted ?? 0,
        totalWorkingTime: rawTotals?.workingDays ? `${((rawTotals?.workingDays ?? 0) * 8).toFixed(2)} hrs` : '-',
        workedTime: rawTotals?.payableHours != null ? `${Number(rawTotals.payableHours).toFixed(2)} hrs` : '-',
        remainingMinutes: rawTotals?.remainingMinutes ? `${rawTotals?.remainingMinutes?.toFixed(2)} hrs` : '-',
        overTime: rawTotals?.overTime ? `${rawTotals?.overTime?.toFixed(2)} hrs` : '-',
        totalDays: rawTotals.workingDays ?? 0,
        present: rawTotals.presentDays ?? 0,
        absent: (rawTotals?.absentDays < 0 ? 0 : rawTotals?.absentDays) ?? 0,
        late: rawTotals.lateCheckinDays ?? 0,
        paidLeave: rawTotals.leavesDays ?? 0,
        unpaidLeave: rawTotals.unpaidLeaveDays ?? 0,
        extraDay: rawTotals.extraDaysWorked ?? 0,
      };
    });

    const dataScore = (r: any) => {
      const numFields = ['basicSalary', 'overTimeAmount', 'totalSalaryAfterAttendance', 'netAmount', 'amountPaid',
        'professionalFees', 'tds2', 'professionalTax', 'retention', 'totalDays', 'present'];
      return numFields.reduce((s, k) => {
        const v = Number(r[k]);
        return s + (Number.isFinite(v) && v > 0 ? 1 : 0);
      }, 0);
    };

    const byName = (a: any, b: any) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

    if (statusFilter === 'Deactive') {
      // Inactive view: most-data rows first, then A-Z by name within same score
      return rows.sort((a, b) => {
        const scoreDiff = dataScore(b) - dataScore(a);
        return scoreDiff !== 0 ? scoreDiff : byName(a, b);
      });
    }

    // Active / All: ascending by name (case-insensitive)
    return rows.sort(byName);
  }, [filteredEmployeeSummaries, statusFilter]);

  // Column totals across ALL filtered rows (matches the export totals).
  const fmtMoney = (n: number) => `${currencyPrefix()}${Math.round(n).toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
  const columnTotals = useMemo(() => {
    const num = (v: any) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
    return tableData.reduce(
      (acc: any, r: any) => {
        acc.basicSalary += num(r.basicSalary);
        acc.overTimeAmount += num(r.overTimeAmount);
        acc.totalSalaryAfterAttendance += num(r.totalSalaryAfterAttendance);
        acc.professionalFees += num(r.professionalFees);
        acc.tds2 += num(r.tds2);
        acc.professionalTax += num(r.professionalTax);
        acc.retention += num(r.retention);
        acc.netAmount += num(r.netAmount);
        acc.amountPaid += num(r.amountPaid);
        acc.dueAmount += num(r.dueAmount);
        return acc;
      },
      { basicSalary: 0, overTimeAmount: 0, totalSalaryAfterAttendance: 0, professionalFees: 0, tds2: 0, professionalTax: 0, retention: 0, netAmount: 0, amountPaid: 0, dueAmount: 0 }
    );
  }, [tableData]);

  const exportColumns = useMemo(() => [
    { key: 'id', header: 'ID', type: 'text' as const },
    { key: 'name', header: 'Name', type: 'text' as const },
    { key: 'subOrganization', header: 'Sub Organization', type: 'text' as const },
    { key: 'department', header: 'Department', type: 'text' as const },
    { key: 'branch', header: 'Branch', type: 'text' as const },
    { key: 'basicSalary', header: 'Basic Salary', type: 'currency' as const, showTotal: true },
    { key: 'overTimeAmount', header: 'Over Time Amount', type: 'currency' as const, showTotal: true },
    { key: 'totalSalaryAfterAttendance', header: 'Total Salary After Attendance Adjustments', type: 'currency' as const, showTotal: true },
    { key: 'retention', header: 'Retention', type: 'currency' as const, showTotal: true },
    { key: 'professionalFees', header: tds1Name, type: 'currency' as const, showTotal: true },
    { key: 'tds2', header: tds2Name, type: 'currency' as const, showTotal: true },
    { key: 'professionalTax', header: 'Prof. Tax', type: 'currency' as const, showTotal: true },
    { key: 'netAmount', header: 'Net Payable', type: 'currency' as const, showTotal: true },
    { key: 'amountPaid', header: 'Paid', type: 'currency' as const, showTotal: true, color: '#1d4ed8' },
    {
      key: 'dueAmount', header: 'Due Amount', type: 'currency' as const, showTotal: true,
      color: (val: any) => {
        const n = Number(val);
        if (n < 0) return '#0369a1';
        if (n > 0) return '#dc2626';
        return '#16a34a';
      },
    },
    { key: 'totalWorkingTime', header: 'Total Working Time', type: 'text' as const },
    { key: 'workedTime', header: 'Worked Time', type: 'text' as const },
    { key: 'overTime', header: 'Over Time', type: 'text' as const },
    { key: 'totalDays', header: 'Total Days', type: 'number' as const },
    { key: 'present', header: 'Present', type: 'number' as const },
    { key: 'absent', header: 'Absent', type: 'number' as const },
    { key: 'late', header: 'Late', type: 'number' as const },
    { key: 'paidLeave', header: 'Paid Leave', type: 'number' as const },
    { key: 'unpaidLeave', header: 'Unpaid Leave', type: 'number' as const },
    { key: 'extraDay', header: 'Extra Day', type: 'number' as const },
  ], [tds1Name, tds2Name]);

  return (
    <>
      {/* Salary Summary Card */}
      <SalarySummaryCard
        totalEmployeesPaid={salarySummary.totalEmployeesPaid}
        totalPayableAmount={salarySummary.totalPayableAmount}
        totalGrossAmount={salarySummary.totalGrossAmount}
        totalDeductAmount={salarySummary.totalDeductAmount}
        totalPaidAmount={salarySummary.totalPaidAmount}
        isLoading={isLoading}
        totalPayableAmountTillDate={totalPayableAmountTillDate}
        isLoadingTillDate={isLoading}
      />

      {/* Payroll Action Bar */}
      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-4 py-3">
        <div className="flex items-center gap-2">
          <Badge variant={PHASE_BADGE[phase].variant} dot>{PHASE_BADGE[phase].label}</Badge>
          {phase === 'LOCKED' && payroll?.lockedAt && (
            <span className="text-xs text-muted-foreground">
              Locked on {formatDate(payroll.lockedAt)}
            </span>
          )}
        </div>

        <div className="ml-auto flex items-center gap-2">
          {canWriteSalary && phase !== 'LOCKED' && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={handleGenerate}
                disabled={actionLoading || isLoading}
              >
                <Calculator className="size-4" />
                {phase === 'NOT_GENERATED' ? 'Generate Payroll' : 'Regenerate'}
              </Button>
              {phase === 'DRAFT' && (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        variant="default"
                        size="sm"
                        onClick={handleLock}
                        disabled={actionLoading || isLoading}
                      />
                    }
                  >
                    <Lock className="size-4" />
                    Lock Payroll
                  </TooltipTrigger>
                  <TooltipContent>Freeze salary records — config changes won't affect this month</TooltipContent>
                </Tooltip>
              )}
            </>
          )}
          {canWriteSalary && phase === 'LOCKED' && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleUnlock}
                    disabled={actionLoading || isLoading}
                  />
                }
              >
                <Unlock className="size-4" />
                Unlock
              </TooltipTrigger>
              <TooltipContent>Reopen so records can be regenerated</TooltipContent>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex cursor-help" />}>
              <Info className="size-4 text-muted-foreground" />
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              <strong>Generate</strong> snapshots salary calculations into draft records.{' '}
              <strong>Lock</strong> freezes them so config changes cannot affect this month.{' '}
              <strong>Unlock</strong> reopens for recalculation.
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* Employee Salary Table */}
      {/* No heading: the period tabs right above already say Monthly. */}
      <div className="mt-4">
        <DataTable
          caption="Monthly Salary"
          filters={<SalaryFilterToolbar filters={filters} onStatusChange={onStatusFilterChange} />}
          toolbar={(ctx) => (
            <ExportButton
              // What the table shows: rows after search and filters, columns not hidden, both in order.
              data={ctx.rows}
              columns={ctx.visibleColumnIds.flatMap((id) => exportColumns.filter((c) => c.key === id))}
              filename={`monthly-salary-${month.format('MMM-YYYY').toLowerCase()}`}
              title={`Monthly Salary — ${month.format('MMMM YYYY')}`}
              subtitle="Employee-wise salary, deductions and payment status"
              sheetName="Monthly Salary"
              showTotals
              totalLabel="TOTAL"
              disabled={ctx.rows.length === 0}
            />
          )}
          columns={[
            {
              accessorKey: "id",
              header: "ID",
              cell: ({ cell }: any) => cell.getValue() || "N/A",
              footer: () => <span style={{ fontWeight: 900, color: '#1E3A8A', fontSize: '1.05rem', letterSpacing: '0.08em' }}>TOTAL</span>,
            },
            {
              accessorKey: "name",
              header: "Name",
              // Plain text, like every other cell. It used to be link-blue, which
              // promised a target of its own; the whole row opens the payroll dialog.
              cell: ({ cell }: any) => cell.getValue() || "N/A",
            },
            {
              accessorKey: "subOrganization",
              header: "Sub Organization",
              cell: ({ cell }: any) => cell.getValue() || "N/A"
            },
            {
              accessorKey: "department",
              header: "Department",
              cell: ({ cell }: any) => cell.getValue() || "N/A"
            },
            {
              accessorKey: "branch",
              header: "Branch",
              cell: ({ cell }: any) => cell.getValue() || "N/A"
            },
            {
              accessorKey: "basicSalary",
              header: "Basic Salary",
              cell: ({ cell }: any) => {
                if (cell.getValue() === "-" || !cell.getValue()) return "-";
                return `${currencyPrefix()}${Math.round(Number(cell.getValue()))?.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              footer: () => fmtMoney(columnTotals.basicSalary),
            },
            {
              accessorKey: "overTimeAmount",
              header: "Over Time Amount",
              cell: ({ cell }: any) => {
                if (cell.getValue() === "-" || !cell.getValue()) return "-";
                return `${currencyPrefix()}${Math.round(Number(cell.getValue()))?.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              footer: () => fmtMoney(columnTotals.overTimeAmount),
            },
            {
              accessorKey: "totalSalaryAfterAttendance",
              header: "Total Salary After Attendance Adjustments",
              cell: ({ cell }: any) => {
                if (cell.getValue() === "-" || !cell.getValue()) return "-";
                return `${currencyPrefix()}${Math.round(Number(cell.getValue()))?.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              footer: () => fmtMoney(columnTotals.totalSalaryAfterAttendance),
            },
            {
              accessorKey: "retention",
              header: "Retention",
              cell: ({ cell }: any) => {
                const val = Math.round(Number(cell.getValue()));
                if (!val || val === 0) return "-";
                return `${currencyPrefix()}${val.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              footer: () => fmtMoney(columnTotals.retention),
            },
            {
              accessorKey: "professionalFees",
              header: tds1Name,
              cell: ({ cell }: any) => {
                const val = Math.round(Number(cell.getValue()));
                if (!val || val === 0) return "-";
                return `${currencyPrefix()}${val.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              footer: () => fmtMoney(columnTotals.professionalFees),
            },
            {
              accessorKey: "tds2",
              header: tds2Name,
              cell: ({ cell }: any) => {
                const val = Math.round(Number(cell.getValue()));
                if (!val || val === 0) return "-";
                return `${currencyPrefix()}${val.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              footer: () => fmtMoney(columnTotals.tds2),
            },
            {
              accessorKey: "professionalTax",
              header: "Prof. Tax",
              cell: ({ cell }: any) => {
                const val = Math.round(Number(cell.getValue()));
                if (!val || val === 0) return "-";
                return `${currencyPrefix()}${val.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              footer: () => fmtMoney(columnTotals.professionalTax),
            },
            {
              accessorKey: "netAmount",
              header: "Net Payable",
              cell: ({ cell }: any) => {
                if (cell.getValue() === "-" || !cell.getValue()) return "-";
                return `${currencyPrefix()}${Math.round(Number(cell.getValue()))?.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              footer: () => fmtMoney(columnTotals.netAmount),
            },
            {
              accessorKey: "amountPaid",
              header: "Paid",
              cell: ({ cell }: any) => {
                if (cell.getValue() === "-" || !cell.getValue()) return "-";
                return `${currencyPrefix()}${Math.round(Number(cell.getValue()))?.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              footer: () => <span style={{ color: '#1d4ed8', fontWeight: 800 }}>{fmtMoney(columnTotals.amountPaid)}</span>,
            },
            {
              accessorKey: "dueAmount",
              header: "Due Amount",
              cell: ({ cell }: any) => {
                if (cell.getValue() === "-" || cell.getValue() === null || cell.getValue() === undefined) return "-";
                const amount = Math.round(Number(cell.getValue()));
                if (amount < 0) {
                  return <span className="text-info fw-bold">Paid Extra ({currencyPrefix()}{Math.abs(amount).toLocaleString(getCurrencyLocale())})</span>;
                } else if (amount > 0) {
                  return <span className="text-danger fw-bold">{currencyPrefix()}{amount.toLocaleString(getCurrencyLocale())}</span>;
                } else {
                  return <span className="text-success fw-bold">{currencyPrefix()}0</span>;
                }
              },
              footer: () => {
                const t = Math.round(columnTotals.dueAmount);
                const color = t > 0 ? '#dc2626' : t < 0 ? '#0369a1' : '#16a34a';
                return <span style={{ color, fontWeight: 800 }}>{fmtMoney(t)}</span>;
              },
            },
            {
              accessorKey: "totalWorkingTime",
              header: "Total Working Time",
              cell: ({ cell }: any) => cell.getValue() || "-"
            },
            {
              accessorKey: "workedTime",
              header: "Worked Time",
              cell: ({ cell }: any) => cell.getValue() || "-"
            },
            {
              accessorKey: "overTime",
              header: "Over Time",
              cell: ({ cell }: any) => cell.getValue() || "-"
            },
            {
              accessorKey: "remainingMinutes",
              header: "Remaining Time",
              cell: ({ cell }: any) => cell.getValue() || "-"
            },

            {
              accessorKey: "totalDays",
              header: "Total Days",
              cell: ({ cell }: any) => cell.getValue() ?? "0"
            },
            {
              accessorKey: "present",
              header: "Present",
              cell: ({ cell }: any) => cell.getValue() ?? "0"
            },
            {
              accessorKey: "absent",
              header: "Absent",
              cell: ({ cell }: any) => cell.getValue() ?? "0"
            },
            {
              accessorKey: "late",
              header: "Late",
              cell: ({ cell }: any) => cell.getValue() ?? "0"
            },
            {
              accessorKey: "paidLeave",
              header: "Paid Leave",
              cell: ({ cell }: any) => cell.getValue() ?? "0"
            },
            {
              accessorKey: "unpaidLeave",
              header: "Unpaid Leave",
              cell: ({ cell }: any) => cell.getValue() ?? "0"
            },
            {
              accessorKey: "extraDay",
              header: "Extra day",
              cell: ({ cell }: any) => cell.getValue() ?? "0"
            },
            {
              // No row carries a `payAction` field, so an accessorKey sorted every
              // row on `undefined` — the header's sort arrow moved and nothing else
              // did. The state is derived from the dues, so derive the sort value
              // the same way the Cell derives the label.
              id: "payAction",
              accessorFn: (row: any) => PAY_ACTION_LABEL[payActionRank(row)],
              // Sort by how much is still owed, not alphabetically — "Paid ✓" would
              // otherwise land between "Pay" and "Pay Govt".
              sortFn: (a: any, b: any) => payActionRank(a.original) - payActionRank(b.original),
              header: "Action",
              cell: ({ row }: any) => {
                if (!row.original.employeeId) return "-";
                const salaryDue = Math.round(Number(row.original.dueAmount) || 0);
                const govtDue = Math.round(Number(row.original.govtPending) || 0);
                const openPay = (e: React.MouseEvent, category?: 'SALARY' | 'GOVERNMENT') => {
                  e.stopPropagation();
                  setPayTarget({ employeeId: row.original.employeeId, name: row.original.name, category });
                };

                // Two payment tracks, color-coded like the payout dialog:
                // the filled CTA = salary to employee, rose (danger-tinted) = statutory to
                // government. One fixed width so "Pay" and "Pay Govt" line up down the column.
                const govtTint = { '--tint': 'var(--cta-danger)' } as React.CSSProperties;
                // Salary and govt dues are paid separately — keep an action available
                // until BOTH are settled (salary paid alone must not hide it).
                // The label alone carries the state: "Pay Govt" = salary settled,
                // only the statutory dues remain. Tooltip has the detail.
                // A payment must land on a generated payroll row; the backend refuses it otherwise.
                if (!row.original.payrollGenerated) {
                  return (
                    <Badge variant="neutral" title="Generate payroll for this month before recording a payment">
                      Not generated
                    </Badge>
                  );
                }
                if (!canWriteSalary) {
                  return (
                    <Badge variant={salaryDue > 0 || govtDue > 0 ? 'warning' : 'success'}>
                      {salaryDue > 0 || govtDue > 0 ? 'Pending' : 'Paid'}
                    </Badge>
                  );
                }
                if (salaryDue > 0 || govtDue > 0) {
                  const salarySettled = salaryDue <= 0;
                  const govtSettled = Math.round(Number(row.original.govtOwed) || 0) > 0 && govtDue <= 0;
                  return (
                    <Button
                      variant={salarySettled ? 'tinted' : 'default'}
                      size="sm"
                      className="w-[92px]"
                      style={salarySettled ? govtTint : undefined}
                      title={salarySettled ? 'Salary paid ✓ — govt. deduction pending' : govtDue > 0 ? 'Salary & govt. deduction pending' : govtSettled ? 'Govt. paid ✓ — salary pending' : 'Salary pending'}
                      onClick={(e) => openPay(e, salarySettled ? 'GOVERNMENT' : undefined)}
                    >
                      {salarySettled ? 'Pay Govt' : 'Pay'}
                    </Button>
                  );
                }
                return (
                  <div className="d-flex align-items-center justify-content-center" style={{ gap: 6 }}>
                    <span style={{
                      fontSize: 12, fontWeight: 700, color: '#0F8A5F', backgroundColor: '#E8FFF3',
                      borderRadius: 999, padding: '5px 12px', lineHeight: '14px', whiteSpace: 'nowrap',
                    }}>
                      Paid ✓
                    </span>
                    <Button
                      variant="outline"
                      size="icon-sm"
                      title="Edit payouts"
                      aria-label="Edit payouts"
                      onClick={openPay}
                    >
                      <i className="bi bi-pencil" style={{ fontSize: 12 }} />
                    </Button>
                  </div>
                );
              }
            },
          ]}
          data={tableData}
          // Bound the table's own height so rows scroll *inside* the table (not the page),
          // which lets the already-enabled sticky header stay pinned while scrolling.
          onRowClick={(r: any) => {
            if (r.employeeId) handleRowClick(r.employeeId, r.name, r.id);
          }}
          rowLabel={(r: any) => r.name || "Open salary"}
          stateKey="salary.monthly"
          groupableColumns={false}
          virtualized
          virtualMaxHeight="60vh"
          getRowId={(r: any) => String(r.employeeId ?? r.id)}
          searchPlaceholder="Search…"
          />
      </div>

      {/* Record Payroll Payout — opened in place by the Pay button */}
      {payTarget && (
        <QuickPayModal
          employeeId={payTarget.employeeId}
          employeeName={payTarget.name}
          month={month}
          initialCategory={payTarget.category}
          onClose={() => setPayTarget(null)}
        />
      )}

      <PayrollRunExclusionsDialog
        open={!!runExclusions}
        onOpenChange={(open) => { if (!open) setRunExclusions(null); }}
        periodLabel={month.format('MMMM YYYY')}
        configFailures={runExclusions?.configFailures ?? []}
        failedEmployees={runExclusions?.failedEmployees ?? []}
      />

      {/* Employee Salary Details Modal */}
      <Dialog
        open={!!selectedEmpForDetail}
        onClose={() => setSelectedEmpForDetail(null)}
        maxWidth="lg"
        fullWidth
        // Below react-bootstrap's modal layer (backdrop 1050 / modal 1055) so the
        // nested PaymentModal etc. inside SalaryReport stack above this dialog.
        // disableEnforceFocus: MUI's focus trap would steal focus back from them.
        sx={{ zIndex: 1040 }}
        disableEnforceFocus
        PaperProps={{
          sx: { maxHeight: '90vh', overflowY: 'auto' }
        }}
      >
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box>
            {selectedEmpForDetail?.users?.firstName || selectedEmpForDetail?._displayName} {selectedEmpForDetail?.users?.lastName && selectedEmpForDetail.users.lastName} {selectedEmpForDetail?.employeeCode && `(${selectedEmpForDetail.employeeCode})`}
          </Box>
          <WtCloseButton
            onClick={() => setSelectedEmpForDetail(null)}
            className="ml-4"
          />
        </DialogTitle>
        <DialogContent dividers>
          {loadingDetail ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 5 }}>
              <CircularProgress />
            </Box>
          ) : selectedEmpForDetail ? (
            <Box
              sx={{
                '& > *': { mb: 2 },
                '& .fw-bold': { fontWeight: 600 },
                '& .fs-1': { fontSize: '1.5rem' },
                '& .mt-5': { marginTop: '1rem' },
                '& .mt-8': { marginTop: '2rem' }
              }}
            >
              <SalaryView fromAdmin={true} />
            </Box>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default MonthlySalary;
