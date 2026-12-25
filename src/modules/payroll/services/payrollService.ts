import axios from 'axios';

import type { GeneratePayrollMeta } from '@modules/payroll/types/payroll.types';

const API_URL = `${import.meta.env.VITE_APP_WISE_TECH_BACKEND}/api`;

export interface PayrollComponent {
  id: string;
  companyId: string;
  key: string;
  displayName: string;
  shortCode?: string;
  description?: string;
  isActive: boolean;
  isSystem: boolean;
  sortOrder: number;
  category: string;
  direction: string;
  calculationType: string;
  enableInOnboarding: boolean;
  /** '' = applies to every employee; otherwise the one employee this row is scoped to. */
  employeeId: string;
  applyDuration: string;
  defaultAmount?: number | null;
  defaultPercentage?: number | null;
  effectiveFrom?: string;
  effectiveTo?: string | null;
  createdBy?: string | null;
  updatedBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ComponentAuditEntry {
  id: string;
  componentId: string;
  companyId: string;
  eventType: string;
  changedBy?: string | null;
  changedAt: string;
  oldValue?: Record<string, any> | null;
  newValue?: Record<string, any> | null;
  changeSummary?: string | null;
  reason?: string | null;
  ipAddress?: string | null;
}

export interface ComponentVersion {
  id: string;
  componentKey: string;
  companyId: string;
  masterId: string;
  versionNumber: number;
  effectiveFrom: string;
  effectiveTo?: string | null;
  snapshot: Record<string, any>;
  createdBy?: string | null;
  createdAt: string;
}

export interface ComponentDependency {
  id: string;
  componentId: string;
  dependsOnKey: string;
  companyId: string;
  dependencyType: string;
  createdBy?: string | null;
  updatedBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Map of componentId → dependency, returned from GET /dependencies */
export type DependencyMap = Record<string, ComponentDependency>;

export const deductionMasterService = {
  /**
   * Without a period: the whole catalogue (the Salary Master screen).
   * With one: only what applies to that employee in that month — company-wide rows plus
   * their own, one version per key. An employee's salary screen must pass the period, or
   * it lists components assigned to other people and other months.
   */
  getAll: async (
    scope?: { employeeId?: string; date?: string },
    opts?: { background?: boolean },
  ): Promise<PayrollComponent[]> => {
    const res = await axios.get(`${API_URL}/salary-component-master`, {
      params: scope?.date ? { employeeId: scope.employeeId, date: scope.date } : undefined,
      // `background`: this fetch only resolves display names (useSalaryMaster) and runs from
      // app-wide surfaces (App Settings modal, onboarding). A locked salary PIN must NOT then
      // hijack an unrelated page (attendance, etc.) with the global PIN dialog — the response
      // interceptor honours `skipSecurityPrompt` and lets the 403 reject quietly instead.
      ...(opts?.background ? { skipSecurityPrompt: true } : {}),
    } as any);
    return res.data?.data?.items || [];
  },
  getOne: async (id: string): Promise<{ item: PayrollComponent; versions: ComponentVersion[]; audits: ComponentAuditEntry[] }> => {
    const res = await axios.get(`${API_URL}/salary-component-master/${id}`);
    return res.data?.data;
  },
  seed: async (): Promise<PayrollComponent[]> => {
    const res = await axios.post(`${API_URL}/salary-component-master/seed`);
    return res.data?.data?.items || [];
  },
  /** `employeeIds` assigns the component to those employees (one row each); omit for company-wide. */
  create: async (data: Partial<PayrollComponent> & { employeeIds?: string[] }): Promise<PayrollComponent[]> => {
    const res = await axios.post(`${API_URL}/salary-component-master`, data);
    return res.data?.data?.items || [];
  },
  update: async (id: string, data: Partial<PayrollComponent>): Promise<PayrollComponent> => {
    const res = await axios.put(`${API_URL}/salary-component-master/${id}`, data);
    return res.data?.data?.item;
  },
  delete: async (id: string, reason?: string): Promise<void> => {
    await axios.delete(`${API_URL}/salary-component-master/${id}`, { data: { reason } });
  },
  restore: async (id: string): Promise<PayrollComponent> => {
    const res = await axios.post(`${API_URL}/salary-component-master/${id}/restore`);
    return res.data?.data?.item;
  },
  clone: async (id: string, newKey: string, newDisplayName: string): Promise<PayrollComponent> => {
    const res = await axios.post(`${API_URL}/salary-component-master/${id}/clone`, { newKey, newDisplayName });
    return res.data?.data?.item;
  },
  getAudit: async (id: string): Promise<ComponentAuditEntry[]> => {
    const res = await axios.get(`${API_URL}/salary-component-master/${id}/audit`);
    return res.data?.data?.audits || [];
  },
  getVersions: async (id: string): Promise<ComponentVersion[]> => {
    const res = await axios.get(`${API_URL}/salary-component-master/${id}/versions`);
    return res.data?.data?.versions || [];
  },
  getAllDependencies: async (): Promise<DependencyMap> => {
    const res = await axios.get(`${API_URL}/salary-component-master/dependencies`);
    return res.data?.data?.dependencies || {};
  },
  setDependency: async (
    id: string,
    dependsOnKey: string,
    dependencyType = 'PERCENTAGE_OF',
  ): Promise<ComponentDependency> => {
    const res = await axios.put(`${API_URL}/salary-component-master/${id}/dependency`, {
      dependsOnKey,
      dependencyType,
    });
    return res.data?.data?.dependency;
  },
  removeDependency: async (id: string): Promise<void> => {
    await axios.delete(`${API_URL}/salary-component-master/${id}/dependency`);
  },
};

export interface PayrollLedger {
  id: string;
  month: number;
  year: number;
  status: string;
  totalGross: number;
  totalDeductions: number;
  totalNet: number;
  employeeCount: number;
  generatedAt: string | null;
  lockedAt: string | null;
  lockedBy: string | null;
  /** The company this header belongs to: a month has one header per company in the family. */
  company?: { name: string } | null;
}

export const payrollService = {
  /**
   * Fetch all monthly payroll summaries
   */
  getAllPayrolls: async (): Promise<PayrollLedger[]> => {
    const response = await axios.get(`${API_URL}/payroll`);
    return response.data?.data?.payrolls || [];
  },

  /**
   * Fetch detailed ledger for a specific payroll cycle
   */
  getPayrollById: async (id: string) => {
    const response = await axios.get(`${API_URL}/payroll/${id}`);
    return response.data?.data?.payroll || null;
  },

  /**
   * Generate/Recalculate payroll for all employees for a month
   */
  generatePayroll: async (month: number, year: number) => {
    const response = await axios.post<{ data?: { meta?: GeneratePayrollMeta } }>(`${API_URL}/payroll`, { month, year });
    return response.data;
  },

  /**
   * Lock one company's DRAFT salary records for the month (immutable after this).
   */
  lockPayroll: async (payrollId: string) => {
    const response = await axios.post(`${API_URL}/payroll/${payrollId}/lock`);
    return response.data;
  },

  /**
   * Unlock a locked payroll so records can be regenerated. Requires a reason.
   */
  unlockPayroll: async (payrollId: string, reason: string) => {
    const response = await axios.post(`${API_URL}/payroll/${payrollId}/unlock`, { reason });
    return response.data;
  },

  /**
   * Record a salary payment
   */
  recordPayment: async (paymentData: {
    payrollId?: string;
    employeeId: string;
    amountPaid?: number;
    amount?: number;           // legacy alias
    paymentDate: string;
    paymentMethod: string;
    transactionId?: string;
    referenceNumber?: string;
    remarks?: string;
    paymentType?: string;      // legacy alias for paymentCategory
    paymentCategory?: string;
    month?: number;
    year?: number;
    salaryId?: string;
    netSalary?: number;
    totalPaidBefore?: number;
    skipEmail?: boolean;
    id?: string;
  }) => {
    const response = await axios.post(`${API_URL}/payroll/payment`, paymentData);
    return response.data;
  },

  /**
   * Record a government fee payment
   */
  recordGovtPayment: async (paymentData: {
    payrollId: string;
    paymentType: string;
    amount: number;
    paymentDate: string;
    transactionId?: string;
    remarks?: string;
  }) => {
    const response = await axios.post(`${API_URL}/payroll/govt-payment`, paymentData);
    return response.data;
  },

  /**
   * Delete a salary or government payment by ID
   */
  deletePayment: async (id: string) => {
    const response = await axios.delete(`${API_URL}/payroll/payment/${id}`);
    return response.data;
  },

  /**
   * Delete a government payment by ID
   */
  deleteGovernmentPayment: async (id: string) => {
    const response = await axios.delete(`${API_URL}/payroll/govt-payment/${id}`);
    return response.data;
  },

  /**
   * Download Salary Slip PDF
   */
  downloadSalarySlip: async (salaryId: string) => {
    const response = await axios.get(`${API_URL}/payroll/salary/${salaryId}/download-slip`, {
      responseType: 'blob'
    });
    return response.data;
  },

  /**
   * Download the Salary Slip PDF for a payroll month.
   * Works even when that month has no saved salary record yet (the in-progress
   * current month) — the backend renders the same slip template from live data.
   */
  downloadSalarySlipForPeriod: async (employeeId: string, month: number, year: number) => {
    const response = await axios.get(`${API_URL}/payroll/salary-slip`, {
      params: { employeeId, month, year },
      responseType: 'blob'
    });
    return response.data;
  },

  /**
   * Fetch salary record details
   */
  getSalaryById: async (salaryId: string) => {
    const response = await axios.get(`${API_URL}/payroll/salary/${salaryId}`);
    return response.data?.data?.salary || null;
  },

  /**
   * Download Contract Bill PDF
   */
  downloadContractBill: async (salaryId: string) => {
    const response = await axios.get(`${API_URL}/payroll/salary/${salaryId}/download-contract-bill`, {
      responseType: 'blob'
    });
    return response.data;
  },
};
