import React, { useMemo, useState } from "react";
import { Dayjs } from "dayjs";
import { useSelector } from "react-redux";
import { RootState } from "@redux/store";
import SalarySummaryCard from "./SalarySummaryCard";
import MaterialTable from "@app/modules/common/components/MaterialTable";
import ExportButton from "@app/modules/common/components/ExportButton";
import { useSalaryFilters, SalaryFilterToolbar, StatusFilter } from "./SalaryTableFilters";
import { useSalaryMaster } from "@modules/payroll/hooks/useSalaryComponentNames";
import { getCurrencyLocale, currencyPrefix } from '@utils/currency';

interface YearlySalaryProps {
  year?: Dayjs;
  fiscalYear?: string;
  employeesData: any;
  isLoading?: boolean;
  title?: string;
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

const YearlySalary: React.FC<YearlySalaryProps> = ({ year, fiscalYear, employeesData, isLoading = false, title, onStatusFilterChange }) => {
  const employeeIdCurrent = useSelector((state: RootState) => state.employee.currentEmployee.id);

  const filters = useSalaryFilters(employeesData);
  const { filteredEmployeeSummaries } = filters;

  // Rows the table currently shows after its own search / column filters (reported by
  // MaterialTable). The KPI cards summarise this, so they track the live filter. Null until
  // the first report — fall back to the full toolbar-filtered set.
  const [visibleRows, setVisibleRows] = useState<any[] | null>(null);

  const { resolveComponent } = useSalaryMaster();
  const tds1Comp = resolveComponent('Professional Fees');
  const tds2Comp = resolveComponent('TDS 2');
  const tds1Name = tds1Comp?.shortCode ? tds1Comp.shortCode.toUpperCase() : tds1Comp?.displayName ? tds1Comp.displayName.toUpperCase() : 'TDS';
  const tds2Name = tds2Comp?.shortCode ? tds2Comp.shortCode.toUpperCase() : tds2Comp?.displayName ? tds2Comp.displayName.toUpperCase() : 'TDS 2';

  // Transform employee data for table
  const tableData = useMemo(() => {
    const rows = filteredEmployeeSummaries.map((summary: any) => {
      const rawTotals = summary.rawTotals || {};

      return {
        id: summary.employeeCode || 'N/A',
        name: summary.fullName || 'N/A',
        subOrganization: summary.subOrganization || 'N/A',
        department: summary.department || 'N/A',
        branch: summary.branch || 'N/A',
        basicSalary: rawTotals.basicSalary ?? '-',
        overTimeAmount: rawTotals?.overTimeAmount ?? '-',
        netAmount: rawTotals.netAmount ?? '-',
        amountPaid: rawTotals.amountPaid ?? '-',
        dueAmount: rawTotals.dueAmount ?? '-',
        // Carried for the KPI cards (not shown as columns): the tiles sum these over the rows the
        // table actually shows, so the cards track the filter. `paidTotal` mirrors the yearly
        // summary's own `paidAmount` field (distinct from the column's `amountPaid`).
        grossAmount: Number(rawTotals.totalGrossPayAmount) || 0,
        deductAmount: Number(rawTotals.totalDeductedAmount) || 0,
        paidTotal: Number(rawTotals.paidAmount) || 0,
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
    return rows;
  }, [filteredEmployeeSummaries]);

  // KPI cards summarise the rows the table actually shows (search + column filters), falling back
  // to the full toolbar-filtered set before the table first reports. Keeps the yearly semantics:
  // `totalEmployeesPaid` counts the visible rows, `totalPaidAmount` sums the raw `paidAmount`.
  const summaryRows = visibleRows ?? tableData;
  const num = (v: any): number => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

  const salarySummary = useMemo<SalarySummary>(() =>
    summaryRows.reduce(
      (acc: SalarySummary, r: any) => {
        acc.totalEmployeesPaid += 1;
        acc.totalPayableAmount += num(r.netAmount) - num(r.paidTotal);
        acc.totalGrossAmount += num(r.grossAmount);
        acc.totalDeductAmount += num(r.deductAmount);
        acc.totalPaidAmount += num(r.paidTotal);
        return acc;
      },
      { totalEmployeesPaid: 0, totalPayableAmount: 0, totalGrossAmount: 0, totalDeductAmount: 0, totalPaidAmount: 0 },
    ),
  [summaryRows]);

  // Footer totals reflect the rows ACTUALLY ON SCREEN, not the whole dataset.
  // MaterialTable runs its own search / per-column filter pass INSIDE the engine, so a
  // total summed from the full `tableData` here ignored it: searching one employee still
  // printed the whole-table sum. Sum the engine's own post-filter, pre-pagination row model
  // instead, so the footer matches what the filter leaves visible (across pages).
  const fmtMoney = (n: number) => `${currencyPrefix()}${Math.round(n).toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
  const sumVisible = (table: any, key: string): number =>
    table.getPrePaginationRowModel().rows.reduce((s: number, r: any) => {
      const n = Number(r.original?.[key]);
      return s + (Number.isFinite(n) ? n : 0);
    }, 0);

  const exportColumns = useMemo(() => [
    { key: 'id',              header: 'ID',                  type: 'text'     as const },
    { key: 'name',            header: 'Name',                type: 'text'     as const },
    { key: 'subOrganization', header: 'Sub Organization',    type: 'text'     as const },
    { key: 'department',      header: 'Department',          type: 'text'     as const },
    { key: 'branch',          header: 'Branch',              type: 'text'     as const },
    { key: 'basicSalary',     header: 'Basic Salary',        type: 'currency' as const, showTotal: true },
    { key: 'overTimeAmount',  header: 'Over Time Amount',    type: 'currency' as const, showTotal: true },
    { key: 'professionalFees',header: tds1Name,              type: 'currency' as const, showTotal: true },
    { key: 'tds2',            header: tds2Name,              type: 'currency' as const, showTotal: true },
    { key: 'professionalTax', header: 'Prof. Tax',           type: 'currency' as const, showTotal: true },
    { key: 'retention',       header: 'Retention',           type: 'currency' as const, showTotal: true },
    { key: 'netAmount',       header: 'Net Payable',         type: 'currency' as const, showTotal: true },
    { key: 'amountPaid',      header: 'Paid',                type: 'currency' as const, showTotal: true, color: '#1d4ed8' },
    {
      key: 'dueAmount', header: 'Due Amount', type: 'currency' as const, showTotal: true,
      color: (val: any) => {
        const n = Number(val);
        if (n < 0) return '#0369a1';
        if (n > 0) return '#dc2626';
        return '#16a34a';
      },
    },
    { key: 'totalWorkingTime',header: 'Total Working Time',  type: 'text'     as const },
    { key: 'workedTime',      header: 'Worked Time',         type: 'text'     as const },
    { key: 'overTime',        header: 'Over Time',           type: 'text'     as const },
    { key: 'totalDays',       header: 'Total Days',          type: 'number'   as const },
    { key: 'present',         header: 'Present',             type: 'number'   as const },
    { key: 'absent',          header: 'Absent',              type: 'number'   as const },
    { key: 'late',            header: 'Late',                type: 'number'   as const },
    { key: 'paidLeave',       header: 'Paid Leave',          type: 'number'   as const },
    { key: 'unpaidLeave',     header: 'Unpaid Leave',        type: 'number'   as const },
    { key: 'extraDay',        header: 'Extra Day',           type: 'number'   as const },
  ], [tds1Name, tds2Name]);

  const exportLabel = title || fiscalYear || (year ? year.format('YYYY') : 'All Time');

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
      />

      {/* Employee Salary Table */}
      {/* No heading: the period tabs right above already say Yearly / All Time. */}
      <div className="mt-4">
        <MaterialTable
          showColumnFooter={true}
          columns={[
            {
              accessorKey: "id",
              header: "ID",
              Cell: ({ renderedCellValue }: any) => renderedCellValue || "N/A",
              Footer: () => <span style={{ fontWeight: 800, color: '#0f172a' }}>TOTAL</span>,
            },
            {
              accessorKey: "name",
              header: "Name",
              Cell: ({ renderedCellValue }: any) => renderedCellValue || "N/A"
            },
            {
              accessorKey: "subOrganization",
              header: "Sub Organization",
              Cell: ({ renderedCellValue }: any) => renderedCellValue || "N/A"
            },
            {
              accessorKey: "department",
              header: "Department",
              Cell: ({ renderedCellValue }: any) => renderedCellValue || "N/A"
            },
            {
              accessorKey: "branch",
              header: "Branch",
              Cell: ({ renderedCellValue }: any) => renderedCellValue || "N/A"
            },
            {
              accessorKey: "basicSalary",
              header: "Basic Salary",
              Cell: ({ renderedCellValue }: any) => {
                if (renderedCellValue === "-" || !renderedCellValue) return "-";
                return `${currencyPrefix()}${Math.round(Number(renderedCellValue))?.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              Footer: ({ table }: any) => fmtMoney(sumVisible(table, 'basicSalary')),
            },
            {
              accessorKey: "overTimeAmount",
              header: "Over Time Amount",
              Cell: ({ renderedCellValue }: any) => {
                if (renderedCellValue === "-" || !renderedCellValue) return "-";
                return `${currencyPrefix()}${Math.round(Number(renderedCellValue))?.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              Footer: ({ table }: any) => fmtMoney(sumVisible(table, 'overTimeAmount')),
            },
            {
              accessorKey: "professionalFees",
              header: tds1Name,
              Cell: ({ renderedCellValue }: any) => {
                const val = Math.round(Number(renderedCellValue));
                if (!val || val === 0) return "-";
                return `${currencyPrefix()}${val.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              Footer: ({ table }: any) => fmtMoney(sumVisible(table, 'professionalFees')),
            },
            {
              accessorKey: "tds2",
              header: tds2Name,
              Cell: ({ renderedCellValue }: any) => {
                const val = Math.round(Number(renderedCellValue));
                if (!val || val === 0) return "-";
                return `${currencyPrefix()}${val.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              Footer: ({ table }: any) => fmtMoney(sumVisible(table, 'tds2')),
            },
            {
              accessorKey: "professionalTax",
              header: "Prof. Tax",
              Cell: ({ renderedCellValue }: any) => {
                const val = Math.round(Number(renderedCellValue));
                if (!val || val === 0) return "-";
                return `${currencyPrefix()}${val.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              Footer: ({ table }: any) => fmtMoney(sumVisible(table, 'professionalTax')),
            },
            {
              accessorKey: "retention",
              header: "Retention",
              Cell: ({ renderedCellValue }: any) => {
                const val = Math.round(Number(renderedCellValue));
                if (!val || val === 0) return "-";
                return `${currencyPrefix()}${val.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              Footer: ({ table }: any) => fmtMoney(sumVisible(table, 'retention')),
            },
            {
              accessorKey: "netAmount",
              header: "Net Payable",
              Cell: ({ renderedCellValue }: any) => {
                if (renderedCellValue === "-" || !renderedCellValue) return "-";
                return `${currencyPrefix()}${Math.round(Number(renderedCellValue))?.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              Footer: ({ table }: any) => fmtMoney(sumVisible(table, 'netAmount')),
            },
            {
              accessorKey: "amountPaid",
              header: "Paid",
              Cell: ({ renderedCellValue }: any) => {
                if (renderedCellValue === "-" || !renderedCellValue) return "-";
                return `${currencyPrefix()}${Math.round(Number(renderedCellValue))?.toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
              },
              Footer: ({ table }: any) => <span style={{ color: '#1d4ed8' }}>{fmtMoney(sumVisible(table, 'amountPaid'))}</span>,
            },
            {
              accessorKey: "dueAmount",
              header: "Due Amount",
              Cell: ({ renderedCellValue }: any) => {
                if (renderedCellValue === "-" || renderedCellValue === null || renderedCellValue === undefined) return "-";
                const amount = Math.round(Number(renderedCellValue));
                if (amount < 0) {
                    return <span className="text-info fw-bold">Paid Extra ({currencyPrefix()}{Math.abs(amount).toLocaleString(getCurrencyLocale())})</span>;
                } else if (amount > 0) {
                    return <span className="text-danger fw-bold">{currencyPrefix()}{amount.toLocaleString(getCurrencyLocale())}</span>;
                } else {
                    return <span className="text-success fw-bold">{currencyPrefix()}0</span>;
                }
              },
              Footer: ({ table }: any) => {
                const t = Math.round(sumVisible(table, 'dueAmount'));
                const color = t > 0 ? '#dc2626' : t < 0 ? '#0369a1' : '#16a34a';
                return <span style={{ color }}>{fmtMoney(t)}</span>;
              },
            },
            {
              accessorKey: "totalWorkingTime",
              header: "Total Working Time",
              Cell: ({ renderedCellValue }: any) => renderedCellValue || "-"
            },
            {
              accessorKey: "workedTime",
              header: "Worked Time",
              Cell: ({ renderedCellValue }: any) => renderedCellValue || "-"
            },
            {
              accessorKey: "overTime",
              header: "Over Time",
              Cell: ({ renderedCellValue }: any) => renderedCellValue || "-"
            },
            {
              accessorKey: "remainingMinutes",
              header: "Remaining Time",
              Cell: ({ renderedCellValue }: any) => renderedCellValue || "-"
            },
            {
              accessorKey: "totalDays",
              header: "Total Days",
              Cell: ({ renderedCellValue }: any) => renderedCellValue ?? "0"
            },
            {
              accessorKey: "present",
              header: "Present",
              Cell: ({ renderedCellValue }: any) => renderedCellValue ?? "0"
            },
            {
              accessorKey: "absent",
              header: "Absent",
              Cell: ({ renderedCellValue }: any) => renderedCellValue ?? "0"
            },
            {
              accessorKey: "late",
              header: "Late",
              Cell: ({ renderedCellValue }: any) => renderedCellValue ?? "0"
            },
            {
              accessorKey: "paidLeave",
              header: "Paid Leave",
              Cell: ({ renderedCellValue }: any) => renderedCellValue ?? "0"
            },
            {
              accessorKey: "unpaidLeave",
              header: "Unpaid Leave",
              Cell: ({ renderedCellValue }: any) => renderedCellValue ?? "0"
            },
            {
              accessorKey: "extraDay",
              header: "Extra day",
              Cell: ({ renderedCellValue }: any) => renderedCellValue ?? "0"
            },
          ]}
          data={tableData}
          tableName="YearlySalaryEmployeeData"
          employeeId={employeeIdCurrent}
          enableColumnSpecificSearch={true}
          // Drives the KPI cards: they summarise exactly the rows the filter leaves visible.
          onVisibleRowsChange={setVisibleRows}
          renderTopToolbarRightActions={() => (
            <SalaryFilterToolbar filters={filters} onStatusChange={onStatusFilterChange} />
          )}
          renderExportActions={() => (
            <ExportButton
              data={tableData}
              columns={exportColumns}
              filename={`salary-${exportLabel.replace(/\s+/g, '-').toLowerCase()}`}
              title={`${title || 'Yearly Salary'} — ${exportLabel}`}
              subtitle="Employee-wise salary, deductions and payment status"
              sheetName={exportLabel.slice(0, 31)}
              showTotals
              totalLabel="TOTAL"
              disabled={tableData.length === 0}
            />
          )}
        />
      </div>
    </>
  );
};

export default YearlySalary;
