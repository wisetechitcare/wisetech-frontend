import { Attendance, IPayment } from '@models/employee';
import { Employee } from '@redux/slices/employee';
import { IMonthlyApiResponse, IBreakdownData, IBreakdownItem } from '@redux/slices/salaryData';
import { SalaryCalculations } from '@utils/statistics';

export interface SalaryReportProps {
    stats: Attendance[];
    keyword: string;
    date: string;
    employee: Employee;
    year: string;
    month?: string;
    fromAdmin?: boolean;
    isYearly?: boolean;
    hideSummarySection?: boolean;
    showSensitiveData: boolean;
    monthlyApiData?: IMonthlyApiResponse | null;
    isApiDataLoading?: boolean;
    onRefreshSalaryData?: () => void;
    isRefreshing?: boolean;
}

export type Allowance = {
    name: string;
    value: number;
    type: string;
};

export type SalaryStructure = {
    [key: string]: Allowance;
};

export interface PayrollSummary {
    totalGrossPay: number;
    totalVariableDeduction: number;
    totalFixedDeduction: number;
    totalDeduction: number;
    netSalary: number;
    salaryPaid: number;
    salaryPending: number;
    governmentPaid: number;
    governmentPending: number;
    totalCompanyPayout: number;
    activeGovType: string;
    hasTDS?: boolean;
    hasPTax?: boolean;
    // Retention (fresher bond) is a company-side deduction, tracked separately
    // from the government/statutory bucket.
    hasRetention?: boolean;
    totalGovtDeduction?: number;
    totalRetention?: number;
    retentionPaid?: number;
    retentionPending?: number;
    // Arrear fields — present when pending arrears exist for this payroll month
    totalPendingArrears?: number;
    arrearCount?: number;
}

export interface PayrollArrear {
    id: string;
    employeeId: string;
    triggerType: string;
    affectedMonth: number;
    affectedYear: number;
    originalNetSalary: number;
    revisedNetSalary: number;
    arrearAmount: number;
    arrearDirection: 'POSITIVE' | 'NEGATIVE';
    status: 'PENDING' | 'APPROVED' | 'INCLUDED_IN_PAYROLL' | 'PROCESSED' | 'VOIDED';
    notes?: string;
    employee?: { id: string; companyEmailId: string };
}

// 'PAID' = a salary that has received payment; it is immutable (frozen against payroll
// regeneration) exactly like LOCKED, but was frozen by payment rather than an explicit lock.
export type SalaryStatus = 'DRAFT' | 'APPROVED' | 'LOCKED' | 'PAID';

export interface SalaryLockInfo {
    salaryStatus: SalaryStatus;
    lockedAt?: string;
    lockedBy?: string;
}

export type PayrollTableRow = IMonthlyApiResponse['salaryData'][0] & {
    calculatedGrossPay: number;
    calculatedVariableDeduction: number;
    calculatedFixedDeduction: number;
    calculatedTotalDeduction: number;
    calculatedNetSalary: number;
    calculatedStatus: string;
    calculatedPaidAmount: number;
    salaryPaid: number;
    salaryPending: number;
    governmentPaid: number;
    governmentPending: number;
    item: IMonthlyApiResponse['salaryData'][0];
};

export interface DeductionBreakdownProps {
    deductionBreakdown: IBreakdownData;
    grossPay: number;
    showSensitiveData: boolean;
    dailySalary?: number;
    resolveName?: (name: string) => string;
    resolveComponent?: (name: string) => import('../hooks/useSalaryComponentNames').ResolvedComponent | null;
}

export interface NetAmountPayableProps {
    grossPay: number;
    deductionBreakdown: IBreakdownData;
    fallbackNetAmount: number;
    showSensitiveData: boolean;
    isApiDataLoaded: boolean;
    payrollTotalDeductions?: number;
}

export interface BreakdownTableProps {
    data: IBreakdownData;
    type: 'gross' | 'deduction';
    title: string;
    showSensitiveData: boolean;
    hourlySalary?: number;
    dailySalary?: number;
    resolveName?: (name: string) => string;
    resolveComponent?: (name: string) => import('../hooks/useSalaryComponentNames').ResolvedComponent | null;
}

export interface GrossDistributionData {
    [key: string]: {
        name: string;
        value: number;
        type: string;
        isActive?: boolean;
        _masterCategory?: string;
    };
}

export interface DynamicField {
    id: string;
    name: string;
    value: number;
    type: string;
    isNew?: boolean;
}

/** An employee a payroll run left out, and why. No salary row was written for them. */
export interface PayrollRunExclusion {
  employeeId: string;
  employeeName: string;
  employeeCode: string | null;
  reason: string;
}

/** `meta` of POST /payroll (generate). */
export interface GeneratePayrollMeta {
  lockedCount: number;
  regeneratedCount: number;
  /** Their own set-up is invalid (working time, pay basis, no Professional Tax slab for their gender). */
  configFailures: PayrollRunExclusion[];
  /** An unexpected error; logged on the server. Absent from servers older than this field. */
  failedEmployees?: PayrollRunExclusion[];
}
