import type { IBreakdownData } from '@redux/slices/salaryData';

export interface DeductionLine {
    name?: string;
    type?: string;
    value?: number | string;
    earned?: number;
    isActive?: boolean;
    calculatedAmount?: number;
    extraAmount?: number;
    pfWage?: number | null;
    pfWageBase?: number;
    pfWageCeilingApplied?: boolean;
    _fromMaster?: boolean;
}

const num = (value: unknown): number => Number(value) || 0;
const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;
const isPercentage = (line: DeductionLine): boolean => String(line.type ?? '').toLowerCase() === 'percentage';

/**
 * A component switched off in Salary Master stays visible while payroll still charges it: hiding it
 * left "Total Salary After Attendance Adjustments" higher than the amount TDS was charged on.
 */
export const isAttendanceLineShown = (line: DeductionLine | undefined, isMasterActive: boolean): boolean =>
    line?.isActive !== false && (isMasterActive || num(line?.earned) !== 0);

/** What a percentage line is charged on: PF has its own wage, everything else the salary after attendance. */
export const percentageBase = (line: DeductionLine, salaryAfterAttendance: number): number =>
    line.pfWage != null && line.pfWageBase != null ? line.pfWageBase : salaryAfterAttendance;

interface PreviewInput {
    breakdown: IBreakdownData | undefined;
    grossPay: number;
    /** The amount typed for every attendance row, by its key. A removed row is left out. */
    attendanceAdjustments: Record<string, number>;
    /** What payroll charges for a row before any adjustment. */
    autoAmount: (key: string) => number;
}

/** The automatic amounts that move while attendance adjustments are being typed, by breakdown key. */
export const previewPercentageDeductions = ({
    breakdown, grossPay, attendanceAdjustments, autoAmount,
}: PreviewInput): Record<string, number> => {
    const variable = (breakdown?.variable ?? {}) as Record<string, DeductionLine>;
    const savedTotal = Object.values(variable)
        .reduce((sum, line) => (line.isActive === false ? sum : sum + num(line.earned)), 0);
    const keys = new Set([...Object.keys(variable), ...Object.keys(attendanceAdjustments)]);
    const typedTotal = [...keys].reduce((sum, key) => {
        if (variable[key]?.isActive === false) return sum;
        const amount = autoAmount(key) + num(attendanceAdjustments[key]);
        return sum + (variable[key]?._fromMaster ? amount : Math.max(0, amount));
    }, 0);
    if (round2(typedTotal) === round2(savedTotal)) return {};

    const salaryAfterAttendance = Math.max(0, grossPay - typedTotal);
    const fixed = Object.entries((breakdown?.fixed ?? {}) as Record<string, DeductionLine>);
    return Object.fromEntries(
        fixed
            .filter(([, line]) => line.isActive !== false && isPercentage(line))
            .map(([key, line]) => {
                let base = salaryAfterAttendance;
                if (line.pfWage != null && line.pfWageBase != null) {
                    const wage = Math.max(0, line.pfWage + Math.max(0, savedTotal) - Math.max(0, typedTotal));
                    base = line.pfWageCeilingApplied ? Math.min(wage, line.pfWageBase) : wage;
                }
                return [key, round2(base * (num(line.value) / 100))];
            }),
    );
};
