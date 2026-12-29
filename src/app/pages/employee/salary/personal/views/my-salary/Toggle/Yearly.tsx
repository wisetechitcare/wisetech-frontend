import { resolveActiveOrgId } from '@utils/activeOrg';
import { RootState } from '@redux/store';
import { Dayjs } from 'dayjs';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { customLeaves, fetchEmpYearlyStatistics } from '@utils/statistics';
import { fetchAllPublicHolidays, fetchCompanyOverview } from '@services/company';
import { fetchEmployeeLeaves, fetchAllSalaryByFiscalYear, fetchAllSalaryDataForDateRangeYearly } from '@services/employee';
import { saveLeaves, savePublicHolidays } from '@redux/slices/attendanceStats';
import { generateFiscalYearFromGivenYear } from '@utils/file';
import { Box, Skeleton } from '@mui/material';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import CheckCircleOutlineOutlinedIcon from '@mui/icons-material/CheckCircleOutlineOutlined';
import HourglassBottomOutlinedIcon from '@mui/icons-material/HourglassBottomOutlined';
import AccountBalanceOutlinedIcon from '@mui/icons-material/AccountBalanceOutlined';
import SavingsOutlinedIcon from '@mui/icons-material/SavingsOutlined';
// Whole rupees only on screen — this view never shows paise.
import { formatCurrencyRounded } from '@utils/currency';
import YearlyKpiCard from './components/salary/YearlyKpiCard';
import KpiCompactList from './components/salary/KpiCompactList';
import YearlyOverViewCard from './YearlyOverViewCard';
import SalaryBreakdownTable, { PayState, YearlyBreakdownRow } from './components/salary/SalaryBreakdownTable';
import MonthlySalaryComparison from './MonthlySalaryComparison';
import { deductionMasterService, PayrollComponent } from '../../../../../../../../modules/payroll/services/payrollService';

type YearOverview = {
    startDate: string;
    endDate: string;
    totalPayableDays: number;
    totalPaidAmount: number;
    totalDueAmount: number;
    totalNetAmount: number;
    totalMonths: number;
    totalWorkingDays: number;
    totalPfContribution: number;
    totalGovtDeduction: number;
    hasProfessionalFees: boolean;
    attendancePercent: number;
    totalFixedDeduction: number;
    totalGrossPay: number;
    totalVariableDeduction: number;
    totalGovernmentPaid: number;
    // Retention (company-side bond) is reported separately from govt. fees
    totalRetention: number;
    totalRetentionPaid: number;
};

const fiscalMonths = [
    'April', 'May', 'June', 'July', 'August', 'September',
    'October', 'November', 'December', 'January', 'February', 'March',
];

const parseCurrencyOrNumber = (value: unknown): number => {
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
    if (typeof value === 'string') {
        const cleaned = value.replace(/[^0-9.-]/g, '');
        const parsed = Number(cleaned);
        return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
};

/**
 * The single paid/unpaid verdict used for salary and for each statutory head.
 * Rupee-driven — the stored status strings disagree with the ledger too often.
 * 1 rupee of slack absorbs rounding between the two sides.
 */
const payState = (due: number, paid: number): PayState => {
    if (due <= 0 && paid <= 0) return 'None';
    if (paid <= 0) return 'Unpaid';
    if (paid - due > 1) return 'Extra Paid';
    if (due - paid > 1) return 'Partial';
    return 'Paid';
};

const getFixedDeductionAmount = (row: any, matcher: (key: string) => boolean): number => {
    const fixed = row?.deductionBreakdown?.fixed;
    if (!fixed || typeof fixed !== 'object') return 0;

    return Object.entries(fixed).reduce((sum, [key, item]: [string, any]) => {
        const earned = Number(item?.earned || 0);
        if (item?.isActive === false || earned <= 0) return sum;
        return matcher(key.toLowerCase()) ? sum + earned : sum;
    }, 0);
};

const isPfKey = (key: string) => key.includes('provident fund') || key.includes('pf');
const isPtaxKey = (key: string) => key.includes('professional tax') || key.includes('ptax');
/** Retention (fresher bond) is a COMPANY-side deduction, never a government fee. */
const isRetentionKey = (key: string) => key.includes('retention');
const isTds2Key = (key: string) => key.includes('tds 2') || key.includes('tds2') || key.includes('tds ii');
// P0-19: exclude TDS2 keys so the yearly view doesn't count them twice (once here, once in tds2).
const isTdsKey = (key: string) => !isTds2Key(key) && (key.includes('tds') || key.includes('tax deducted') || key.includes('professional fees'));

/** Returns the display name of the first active TDS-type deduction found in the data rows, or null if none exist. */
const resolveTdsLabel = (rows: any[]): string | null => {
    for (const row of rows) {
        for (const breakdown of [row?.deductionBreakdown?.fixed, row?.deductionBreakdown?.variable]) {
            if (!breakdown || typeof breakdown !== 'object') continue;
            for (const [key, item] of Object.entries(breakdown) as [string, any][]) {
                const earned = Number(item?.earned || 0);
                if (item?.isActive === false || earned <= 0) continue;
                if (isTdsKey(key.toLowerCase())) {
                    return item?.name || key.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
                }
            }
        }
    }
    return null;
};

const getAllFixedDeductions = (item: any): number => {
    const fixed = item?.deductionBreakdown?.fixed;
    if (!fixed || typeof fixed !== 'object') return 0;
    return Object.entries(fixed).reduce((sum, [key, itm]: [string, any]) => {
        const earned = Number(itm?.earned || 0);
        if (itm?.isActive === false || earned <= 0) return sum;
        return sum + earned;
    }, 0);
};

const getAllVariableDeductions = (item: any): number => {
    const variable = item?.deductionBreakdown?.variable;
    if (!variable || typeof variable !== 'object') return 0;
    return Object.entries(variable).reduce((sum, [key, itm]: [string, any]) => {
        const earned = Number(itm?.earned || 0);
        if (itm?.isActive === false || earned <= 0) return sum;
        return sum + earned;
    }, 0);
};

const getDeductionAmountAny = (row: any, matcher: (key: string) => boolean): number => {
    const sumBreakdown = (breakdown: any): number => {
        if (!breakdown || typeof breakdown !== 'object') return 0;
        return Object.entries(breakdown).reduce((sum, [key, itm]: [string, any]) => {
            const earned = Number(itm?.earned || 0);
            if (itm?.isActive === false || earned <= 0) return sum;
            return matcher(key.toLowerCase()) ? sum + earned : sum;
        }, 0);
    };
    return sumBreakdown(row?.deductionBreakdown?.fixed) + sumBreakdown(row?.deductionBreakdown?.variable);
};

/**
 * What was actually remitted to the government this month, per challan type.
 * RETENTION is company-side money, never a statutory payment — it is dropped here.
 */
const getGovtPaidByType = (row: any): Record<'PF' | 'PT' | 'TDS', number> => {
    const paid = { PF: 0, PT: 0, TDS: 0 };
    for (const payment of (row?.govtPayments || [])) {
        const type = String(payment?.deductionType ?? '').toUpperCase();
        if (type.includes('RETENTION')) continue;
        const bucket = type.includes('PF') ? 'PF' : type.includes('PT') ? 'PT' : 'TDS';
        paid[bucket] += parseCurrencyOrNumber(payment?.paidAmount ?? payment?.amount);
    }
    return paid;
};

/**
 * Retention settlements ride the statutory ledger, so pull them back out of
 * `govtPayments` to tell "still held back" from "returned to the employee".
 */
const getRetentionPaid = (row: any): number =>
    (row?.govtPayments || []).reduce((sum: number, payment: any) => (
        String(payment?.deductionType ?? '').toUpperCase().includes('RETENTION')
            ? sum + parseCurrencyOrNumber(payment?.paidAmount ?? payment?.amount)
            : sum
    ), 0);

const convertHoursToDays = (time: string) => {
    if (!time || time === '-' || time === '') return 0;
    const [hh, mm, ss] = time.split(':').map(Number);
    return (Number(hh || 0) + Number(mm || 0) / 60 + Number(ss || 0) / 3600) / 8;
};

const buildBreakdownRows = (rows: any[]): YearlyBreakdownRow[] => (
    fiscalMonths.map((month) => {
        const row = rows.find((item: any) => String(item?.month || '').toLowerCase() === month.toLowerCase());
        if (!row) {
            return {
                month,
                basicSalary: '-',
                overtime: '-',
                netPayable: '-',
                paid: '-',
                pending: '-',
                pfDeduction: '-',
                ptaxDeduction: '-',
                tdsDeduction: '-',
                tds2Deduction: '-',
                retention: '',
                // A month that has not happened yet is neither paid nor unpaid.
                status: 'None',
                govtStatus: 'None',
                isPlaceholder: true,
            };
        }

        const netPayable = parseCurrencyOrNumber(row.netAmount);
        const paidAmount = parseCurrencyOrNumber(row.amountPaid ?? row.paidAmount);
        const pendingAmount = parseCurrencyOrNumber(row.due);
        const pfDeduction = getFixedDeductionAmount(row, isPfKey);
        const ptax = getFixedDeductionAmount(row, isPtaxKey);
        const tds = getDeductionAmountAny(row, isTdsKey);
        const tds2 = getDeductionAmountAny(row, isTds2Key);
        const retention = getFixedDeductionAmount(row, isRetentionKey);

        // Statutory remittance status: what was deducted vs what reached the government.
        const govtPaid = getGovtPaidByType(row);
        const govtBuckets: [string, number, number][] = [
            ['PF', pfDeduction, govtPaid.PF],
            ['PTax', ptax, govtPaid.PT],
            ['TDS', tds + tds2, govtPaid.TDS],
        ];
        const govtDue = govtBuckets.reduce((sum, [, due]) => sum + due, 0);
        const govtPaidTotal = govtBuckets.reduce((sum, [, , paid]) => sum + paid, 0);
        const govtStatus = payState(govtDue, govtPaidTotal);
        const govtDetail = govtBuckets
            .filter(([, due]) => due > 0)
            .map(([label, due, paid]) => `${label}: ${formatCurrencyRounded(paid)} of ${formatCurrencyRounded(due)}`)
            .join('  ·  ');

        const basicSalary = parseCurrencyOrNumber(row.basicSalary);
        const hourlySalary = parseCurrencyOrNumber(row.hourlySalary);
        const overTimeHours = convertHoursToDays(row.overTime) * 8;
        const overtime = row.overTimeAmount !== undefined ? parseCurrencyOrNumber(row.overTimeAmount) : (overTimeHours * hourlySalary);

        return {
            month,
            basicSalary: formatCurrencyRounded(basicSalary),
            overtime: formatCurrencyRounded(overtime),
            overtimeDisplay: row.overTimeRuleDisplay || formatCurrencyRounded(overtime),
            netPayable: formatCurrencyRounded(netPayable),
            paid: formatCurrencyRounded(paidAmount),
            pending: formatCurrencyRounded(pendingAmount),
            pfDeduction: formatCurrencyRounded(pfDeduction),
            ptaxDeduction: ptax > 0 ? formatCurrencyRounded(ptax) : '',
            tdsDeduction: formatCurrencyRounded(tds),
            tds2Deduction: tds2 > 0 ? formatCurrencyRounded(tds2) : '',
            retention: retention > 0 ? formatCurrencyRounded(retention) : '',
            // Company-side money: "Paid" here means settled back to the employee.
            retentionStatus: payState(retention, getRetentionPaid(row)),
            status: payState(netPayable, paidAmount),
            govtStatus,
            govtDetail,
            pfStatus: payState(pfDeduction, govtPaid.PF),
            ptaxStatus: payState(ptax, govtPaid.PT),
            tdsStatus: payState(tds + tds2, govtPaid.TDS),
            isPlaceholder: false,
        };
    })
);

const initialOverview: YearOverview = {
    startDate: '',
    endDate: '',
    totalPayableDays: 0,
    totalPaidAmount: 0,
    totalDueAmount: 0,
    totalNetAmount: 0,
    totalMonths: 0,
    totalWorkingDays: 0,
    totalPfContribution: 0,
    totalGovtDeduction: 0,
    hasProfessionalFees: false,
    attendancePercent: 0,
    totalFixedDeduction: 0,
    totalGrossPay: 0,
    totalVariableDeduction: 0,
    totalGovernmentPaid: 0,
    totalRetention: 0,
    totalRetentionPaid: 0,
};

const Yearly = ({
    year,
    fromAdmin = false,
    showSensitiveData = false,
}: {
    year: Dayjs;
    fromAdmin?: boolean;
    showSensitiveData?: boolean;
}) => {

    const dispatch = useDispatch();
    const employeeId = useSelector((state: RootState) =>
        fromAdmin ? state.employee?.selectedEmployee?.id : state.employee?.currentEmployee?.id
    );

    const [companyId, setCompanyId] = useState<string>('');
    const [startDate, setStartDate] = useState<string>('');
    const [endDate, setEndDate] = useState<string>('');
    const [startDaySalaryData, setStartDaySalaryData] = useState<any[]>([]);
    const [salaryData, setSalaryData] = useState<any[]>([]);
    const [yearOverview, setYearOverview] = useState<YearOverview>(initialOverview);

    // TDS column label from the Salary Component Master (source of truth)
    const [tdsLabel, setTdsLabel] = useState<string | null>(null);

    useEffect(() => {
        if (!employeeId || !endDate) return;
        let alive = true;
        // Scoped to this employee, as of the end of the year shown. Unscoped, the server judges the
        // request by an admin tab's PIN and My Salary never gets an answer.
        deductionMasterService.getAll({ employeeId, date: endDate }).then((items: PayrollComponent[]) => {
            if (!alive) return;
            const tdsComponent = items.find(
                (item) => item.key === 'professionalFees' && item.isActive !== false
            );
            setTdsLabel(tdsComponent?.displayName ?? null);
        }).catch(() => {
            // If master fetch fails, fall back to breakdown detection
            if (alive) setTdsLabel(null);
        });
        return () => { alive = false; };
    }, [employeeId, endDate]);

    const showTds = tdsLabel !== null;

    const [isLoadingOverview, setIsLoadingOverview] = useState<boolean>(true);
    const [isLoadingSalaryData, setIsLoadingSalaryData] = useState<boolean>(true);

    useEffect(() => {
        if (!year) return;

        setIsLoadingOverview(true);
        setIsLoadingSalaryData(true);
        setStartDaySalaryData([]);
        setSalaryData([]);
        setYearOverview(initialOverview);

        async function getFiscalYear() {
            const dates = await generateFiscalYearFromGivenYear(year);
            setStartDate(dates.startDate);
            setEndDate(dates.endDate);
        }

        getFiscalYear();
    }, [year]);

    useEffect(() => {
        if (!employeeId) return;

        let mounted = true;
        async function fetchStats() {
            try {
                const { data: { companyOverview } = { companyOverview: [] } } = await fetchCompanyOverview();
                if (!mounted) return;

                if (companyOverview?.length > 0) {
                    setCompanyId((resolveActiveOrgId(companyOverview) ?? ''));
                }

                const { data: { leaves } = { leaves: [] } } = await fetchEmployeeLeaves(employeeId);

                let publicHolidays: any[] = [];
                if (companyOverview?.length > 0) {
                    const { data: { publicHolidays: ph = [] } = { publicHolidays: [] } } =
                        await fetchAllPublicHolidays('India', (resolveActiveOrgId(companyOverview) ?? ''));
                    publicHolidays = ph;
                }

                const totalLeaves = await customLeaves(leaves || []);
                dispatch(saveLeaves(totalLeaves));
                dispatch(savePublicHolidays(publicHolidays || []));
                fetchEmpYearlyStatistics(year, fromAdmin);
            } catch (error) {
                console.error('Error fetching stats:', error);
            }
        }

        fetchStats();
        return () => {
            mounted = false;
        };
    }, [year, employeeId, dispatch, fromAdmin]);

    useEffect(() => {
        if (!startDate || !endDate || !employeeId || !companyId) return;

        let mounted = true;
        async function fetchSalaryRows() {
            try {
                const response = await fetchAllSalaryByFiscalYear(employeeId, companyId, startDate, endDate);
                if (!mounted) return;
                if (response?.success && response?.data?.data) {
                    setSalaryData(response.data.data);
                } else {
                    setSalaryData([]);
                }
            } catch (error) {
                console.error('Error fetching salary data:', error);
            }
        }

        fetchSalaryRows();
        return () => {
            mounted = false;
        };
    }, [employeeId, companyId, startDate, endDate]);

    useEffect(() => {
        if (!startDate || !endDate || !employeeId) {
            setIsLoadingSalaryData(false);
            setStartDaySalaryData([]);
            return;
        }

        let mounted = true;

        const loadData = async () => {
            try {
                setIsLoadingSalaryData(true);
                const response = await fetchAllSalaryDataForDateRangeYearly(employeeId, startDate, endDate);
                if (!mounted) return;
                setStartDaySalaryData(response.message.salaryData || []);
                setIsLoadingSalaryData(false);
            } catch (error) {
                console.error('Error in fetchAllSalaryDataForDateRangeYearly:', error);
                if (mounted) {
                    setStartDaySalaryData([]);
                    setIsLoadingSalaryData(false);
                }
            }
        };

        loadData();
        return () => {
            mounted = false;
        };
    }, [employeeId, startDate, endDate]);

    useEffect(() => {
        setIsLoadingOverview(isLoadingSalaryData);

        if (!startDaySalaryData || startDaySalaryData.length === 0) {
            setYearOverview({
                ...initialOverview,
                startDate,
                endDate,
            });
            return;
        }

        const totals = startDaySalaryData.reduce((acc, item) => {
            const payableDays = convertHoursToDays(item.payableHours);
            const workingDays = Number(item.workingdays || item.workingDays || 0);
            const paidAmount = parseCurrencyOrNumber(item.amountPaid ?? item.paidAmount);
            const dueAmount = parseCurrencyOrNumber(item.due);
            const netAmount = parseCurrencyOrNumber(item.netAmount);
            const pf = getFixedDeductionAmount(item, isPfKey);
            const professionalFees = getFixedDeductionAmount(item, isPtaxKey);
            const fixedDeduction = getAllFixedDeductions(item);
            const variableDeduction = getAllVariableDeductions(item);
            const grossPay = parseCurrencyOrNumber(item.totalGrossPayAmount);
            const govPaid = parseCurrencyOrNumber(item.governmentPaid);
            const retention = getFixedDeductionAmount(item, isRetentionKey);
            const retentionPaid = getRetentionPaid(item);

            return {
                payableDays: acc.payableDays + payableDays,
                workingDays: acc.workingDays + workingDays,
                paidAmount: acc.paidAmount + paidAmount,
                dueAmount: acc.dueAmount + dueAmount,
                netAmount: acc.netAmount + netAmount,
                pfAmount: acc.pfAmount + pf,
                govtAmount: acc.govtAmount + professionalFees,
                totalFixedDeduction: acc.totalFixedDeduction + fixedDeduction,
                totalVariableDeduction: acc.totalVariableDeduction + variableDeduction,
                totalGrossPay: acc.totalGrossPay + grossPay,
                governmentPaid: acc.governmentPaid + govPaid,
                retentionAmount: acc.retentionAmount + retention,
                retentionPaid: acc.retentionPaid + retentionPaid,
            };
        }, {
            payableDays: 0,
            workingDays: 0,
            paidAmount: 0,
            dueAmount: 0,
            netAmount: 0,
            pfAmount: 0,
            govtAmount: 0,
            totalFixedDeduction: 0,
            totalVariableDeduction: 0,
            totalGrossPay: 0,
            governmentPaid: 0,
            retentionAmount: 0,
            retentionPaid: 0,
        });

        const attendancePercent = totals.workingDays > 0
            ? Number(((totals.payableDays / totals.workingDays) * 100).toFixed(0))
            : 0;

        setYearOverview({
            startDate,
            endDate,
            totalPayableDays: Number(totals.payableDays.toFixed(2)),
            totalPaidAmount: totals.paidAmount,
            totalDueAmount: totals.dueAmount,
            totalNetAmount: totals.netAmount,
            totalMonths: startDaySalaryData.length,
            totalWorkingDays: totals.workingDays,
            totalPfContribution: totals.pfAmount,
            totalGovtDeduction: totals.govtAmount,
            hasProfessionalFees: totals.govtAmount > 0,
            attendancePercent,
            totalFixedDeduction: totals.totalFixedDeduction,
            totalVariableDeduction: totals.totalVariableDeduction,
            totalGrossPay: totals.totalGrossPay,
            totalGovernmentPaid: totals.governmentPaid,
            totalRetention: totals.retentionAmount,
            totalRetentionPaid: totals.retentionPaid,
        });
    }, [startDaySalaryData, startDate, endDate, isLoadingSalaryData]);

    const startYear = yearOverview.startDate ? new Date(yearOverview.startDate).getFullYear() : '';
    const endYear = yearOverview.endDate ? new Date(yearOverview.endDate).getFullYear() : '';
    const financialYear = startYear && endYear ? `${startYear}-${endYear}` : '-';
    const paidPercent = yearOverview.totalNetAmount > 0
        ? Math.round((yearOverview.totalPaidAmount / yearOverview.totalNetAmount) * 100)
        : 0;
    const yearlySalaryRows = startDaySalaryData.length > 0 ? startDaySalaryData : salaryData;
    const breakdownRows = buildBreakdownRows(yearlySalaryRows);
    const hasPtax = breakdownRows.some(r => !r.isPlaceholder && r.ptaxDeduction !== '' && r.ptaxDeduction !== '-');
    const hasTds2 = breakdownRows.some(r => !r.isPlaceholder && r.tds2Deduction !== '' && r.tds2Deduction !== '-');

    const getPendingFooter = (pendingAmount: number) => {
        if (pendingAmount > 0) {
            return { label: 'Pending', value: formatCurrencyRounded(pendingAmount) };
        } else if (pendingAmount < 0) {
            return { label: 'Extra', value: formatCurrencyRounded(Math.abs(pendingAmount)) };
        }
        return { label: 'Cleared', value: '' };
    };

    const intermediateSalary = yearOverview.totalGrossPay - yearOverview.totalVariableDeduction;

    // Retention (fresher bond) is a company-side deduction — split it out of the
    // government/statutory bucket so each reports its own total and pending.
    const retentionTotal = yearOverview.totalRetention;
    const hasRetention = retentionTotal > 0;
    const govtOnlyDeduction = Math.max(0, yearOverview.totalFixedDeduction - retentionTotal);
    const govtOnlyPaid = Math.max(0, yearOverview.totalGovernmentPaid - yearOverview.totalRetentionPaid);

    const kpis = [
        {
            label:    'TOTAL SALARY AFTER ATTENDANCE ADJUSTMENTS',
            sublabel: 'After variable deductions',
            value:    formatCurrencyRounded(intermediateSalary),
            footer:     financialYear !== '-' ? `FY ${financialYear}` : 'Financial Year',
            footerValue: '',
            tone: 'blue' as const,
            icon: <AccountBalanceWalletOutlinedIcon fontSize="small" />,
        },
        {
            label:    hasPtax ? 'DEDUCTIONS (PTAX)' : 'DEDUCTIONS',
            sublabel: 'Govt. & statutory charges',
            value:    formatCurrencyRounded(govtOnlyDeduction),
            footer:     getPendingFooter(govtOnlyDeduction - govtOnlyPaid).label,
            footerValue: getPendingFooter(govtOnlyDeduction - govtOnlyPaid).value,
            tone: 'purple' as const,
            icon: <AccountBalanceOutlinedIcon fontSize="small" />,
        },
        ...(hasRetention
            ? [{
                label:    'COMPANY DEDUCTION (RETENTION)',
                sublabel: 'Fresher bond held back',
                value:    formatCurrencyRounded(retentionTotal),
                footer:      getPendingFooter(retentionTotal - yearOverview.totalRetentionPaid).label,
                footerValue: getPendingFooter(retentionTotal - yearOverview.totalRetentionPaid).value,
                tone: 'amber' as const,
                icon: <SavingsOutlinedIcon fontSize="small" />,
            }]
            : []),
        {
            label:    'PAYABLE SALARY',
            sublabel: 'Net take-home amount',
            value:    formatCurrencyRounded(Math.abs(yearOverview.totalNetAmount)),
            footer:     getPendingFooter(yearOverview.totalDueAmount).label,
            footerValue: getPendingFooter(yearOverview.totalDueAmount).value,
            tone: (yearOverview.totalNetAmount < 0 ? 'danger' : 'green') as 'danger' | 'green',
            icon: <CheckCircleOutlineOutlinedIcon fontSize="small" />,
        },
    ];

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {/* Phone: the same three figures as one summed column — see KpiCompactList.
                Skipped while loading; the skeleton grid below already stands in. */}
            {!isLoadingOverview && (
                <KpiCompactList
                    cards={kpis}
                    shortLabels={{
                        'TOTAL SALARY AFTER ATTENDANCE ADJUSTMENTS': 'Total salary',
                        'DEDUCTIONS (PTAX)': 'Deductions (PTax)',
                        'DEDUCTIONS': 'Deductions',
                        'COMPANY DEDUCTION (RETENTION)': 'Retention held',
                        'PAYABLE SALARY': 'Payable salary',
                    }}
                    resultIsNegative={yearOverview.totalNetAmount < 0}
                    sx={{ display: { xs: 'block', sm: 'none' } }}
                />
            )}

            <Box
                sx={{
                    display: { xs: 'none', sm: 'grid' },
                    gridTemplateColumns: {
                        sm: 'repeat(2, minmax(0, 1fr))',
                        lg: `repeat(${kpis.length}, minmax(0, 1fr))`,
                    },
                    gap: 1.25,
                }}
            >
                {isLoadingOverview
                    ? Array.from({ length: kpis.length }).map((_, index) => (
                        <Skeleton key={index} variant="rounded" height={140} sx={{ borderRadius: '16px' }} />
                    ))
                    : kpis.map((item) => <YearlyKpiCard key={item.label} {...item} showSensitiveData={showSensitiveData} />)}
            </Box>

            <Box
                sx={{
                    display: 'grid',
                    gridTemplateColumns: {
                        xs: '1fr',
                        md: 'repeat(2, minmax(0, 1fr))',
                        lg: 'minmax(0, 1fr) minmax(0, 1.4fr)',
                    },
                    gap: 1.25,
                    alignItems: 'start',
                }}
            >
                {isLoadingOverview ? (
                    <>
                        <Skeleton variant="rounded" height={276} sx={{ borderRadius: '16px' }} />
                        <Skeleton className="d-none d-md-block" variant="rounded" height={276} sx={{ borderRadius: '16px', display: { xs: 'none', md: 'block' } }} />
                    </>
                ) : (
                    <>
                        <YearlyOverViewCard
                            title="Yearly Overview"
                            fiscalYear={financialYear}
                            fiscalMonth={yearOverview.totalMonths ? `${yearOverview.totalMonths} Months` : '-'}
                            payableDays={yearOverview.totalPayableDays.toFixed(2)}
                            workingDays={yearOverview.totalWorkingDays.toString()}
                            attendance={`${yearOverview.attendancePercent}%`}
                            paymentProgress={`${paidPercent}%`}
                        />
                        <Box className="d-none d-md-block" sx={{ minWidth: 0, display: { xs: 'none', md: 'block' }, '& > .card': { height: '100%', mb: '0 !important' } }}>
                            <MonthlySalaryComparison ComparisonData={yearlySalaryRows} loading={isLoadingSalaryData} compact showSensitiveData={showSensitiveData} />
                        </Box>
                    </>
                )}
            </Box>

            <SalaryBreakdownTable rows={breakdownRows} loading={isLoadingSalaryData} showPtax={hasPtax} showTds={showTds} tdsLabel={tdsLabel ?? 'TDS'} showTds2={hasTds2} showSensitiveData={showSensitiveData} />
        </Box>
    );
};

export default Yearly;
