import dayjs from 'dayjs';
import { fetchAllEmployeeSalaryAllTimeDateRage } from '@services/employee';
import type { PayBasis } from '@modules/payroll/payBasis';
import { createSalaryHistory, updateSalaryHistory, deleteSalaryHistory } from '@services/company';

export interface IncrementRecord {
  id: string;
  effectiveDate: string;
  previousSalary: number;
  newSalary: number;
  incrementAmount: number;
  incrementPercentage: number;
  createdAt: string;
  /** Absent on legacy rows = ANNUAL. `newSalary` stays the MONTHLY equivalent (annualProjection / 12). */
  payBasis?: PayBasis;
  rateAmount?: number;
  annualProjection?: number;
}

/** One month on the yearly chart. `scheduled`: the salary comes from a revision not yet in effect. */
export interface YearlyGraphPoint {
  label: string;
  salary: number;
  scheduled: boolean;
  isCurrentMonth: boolean;
}

/** A revision dated after today: saved, but it has not taken effect yet. */
export function isScheduledRevision(record: Pick<IncrementRecord, 'effectiveDate'>): boolean {
  return dayjs(record.effectiveDate).isAfter(dayjs().endOf('day'));
}

/** Analytics scoped to a single selected fiscal year (Apr–Mar). */
export interface YearlyAnalytics {
  startingSalaryForYear: number;    // salary carried in from before Apr 1 of year
  currentSalaryForYear: number;     // salary at year-end (latest revision in year, or carried forward)
  yearIncrementAmount: number;      // total monetary increment in this year
  yearIncrementPercentage: number;  // % growth vs starting salary
  revisionCount: number;            // number of salary revisions in this year
  highestSingleIncrement: number;   // largest single increment amount this year
  lastRevisionMonth: string | null; // e.g. "May 2026"
  avgMonthlySalary: number;         // average of Apr–Mar monthly salary values
  graphData: YearlyGraphPoint[];    // 12 months Apr–Mar
  scheduledRevisionCount: number;   // revisions in this year that have not taken effect yet
  nextScheduledMonth: string | null; // e.g. "Feb 2027" — the earliest of them
}

/** Analytics covering full career history. */
export interface AllTimeAnalytics {
  joiningSalary: number;                      // first ever salary record
  currentSalary: number;                      // latest active salary
  totalGrowthAmount: number;                  // currentSalary - joiningSalary
  totalGrowthPercentage: number;              // growth % vs joining salary
  totalRevisions: number;                     // total salary revision events
  yearsWithRevisions: number;                 // unique calendar years that had revisions
  highestSingleIncrementAmount: number;       // largest single jump ever
  highestSingleIncrementPercentage: number;   // % of that jump
  lastRevisionDate: string;                   // ISO date of most recent revision
  graphData: { label: string; salary: number; scheduled?: boolean }[]; // year-labeled data points
}

/** Fiscal-year month sequence Apr(year)–Mar(year+1). */
function buildFiscalMonthConfigs(year: string): { label: string; month: string; yr: string }[] {
  const next = String(Number(year) + 1);
  return [
    { label: 'Apr', month: '04', yr: year },
    { label: 'May', month: '05', yr: year },
    { label: 'Jun', month: '06', yr: year },
    { label: 'Jul', month: '07', yr: year },
    { label: 'Aug', month: '08', yr: year },
    { label: 'Sep', month: '09', yr: year },
    { label: 'Oct', month: '10', yr: year },
    { label: 'Nov', month: '11', yr: year },
    { label: 'Dec', month: '12', yr: year },
    { label: 'Jan', month: '01', yr: next },
    { label: 'Feb', month: '02', yr: next },
    { label: 'Mar', month: '03', yr: next },
  ];
}

/** Records within the fiscal year (Apr 1 of `year` to Mar 31 of `year`+1), ascending. */
export function filterFiscalYearRecords(history: IncrementRecord[], year: string): IncrementRecord[] {
  const fiscalStart = dayjs(`${year}-04-01`).startOf('day');
  const fiscalEnd = dayjs(`${Number(year) + 1}-03-31`).endOf('day');
  return [...history]
    .sort((a, b) => dayjs(a.effectiveDate).valueOf() - dayjs(b.effectiveDate).valueOf())
    .filter(r => {
      const d = dayjs(r.effectiveDate);
      return (d.isSame(fiscalStart) || d.isAfter(fiscalStart)) &&
             (d.isSame(fiscalEnd) || d.isBefore(fiscalEnd));
    });
}

/** Derive yearly analytics from preloaded history (any order). Pure. */
export function deriveYearlyAnalytics(history: IncrementRecord[], year: string): YearlyAnalytics | null {
  if (history.length === 0) return null;

  const asc = [...history].sort((a, b) => dayjs(a.effectiveDate).valueOf() - dayjs(b.effectiveDate).valueOf());
  const fiscalStart = dayjs(`${year}-04-01`).startOf('day');

  // Salary at the start of the selected year = latest record before Apr 1
  const priorRecords = asc.filter(r => dayjs(r.effectiveDate).isBefore(fiscalStart));
  const startingSalaryForYear = priorRecords.length > 0
    ? priorRecords[priorRecords.length - 1].newSalary
    : 0;

  const yearRecords = filterFiscalYearRecords(asc, year);

  const currentSalaryForYear = yearRecords.length > 0
    ? yearRecords[yearRecords.length - 1].newSalary
    : startingSalaryForYear;

  const yearIncrementAmount = currentSalaryForYear - startingSalaryForYear;
  const yearIncrementPercentage = startingSalaryForYear > 0
    ? Number(((yearIncrementAmount / startingSalaryForYear) * 100).toFixed(2))
    : 0;

  const highestSingleIncrement = yearRecords.length > 0
    ? Math.max(...yearRecords.map(r => r.incrementAmount))
    : 0;

  const lastRevisionMonth = yearRecords.length > 0
    ? dayjs(yearRecords[yearRecords.length - 1].effectiveDate).format('MMM YYYY')
    : null;

  const scheduledRecords = yearRecords.filter(isScheduledRevision);
  const thisMonth = dayjs().format('YYYY-MM');

  let activeSalary = startingSalaryForYear;
  let activeIsScheduled = false;
  const graphData: YearlyGraphPoint[] = buildFiscalMonthConfigs(year).map((cfg) => {
    const hit = yearRecords.filter(r => {
      const d = dayjs(r.effectiveDate);
      return d.format('MM') === cfg.month && d.format('YYYY') === cfg.yr;
    });
    if (hit.length > 0) {
      const latest = hit[hit.length - 1];
      activeSalary = latest.newSalary;
      activeIsScheduled = isScheduledRevision(latest);
    }
    return {
      label: cfg.label,
      salary: activeSalary,
      scheduled: activeIsScheduled,
      isCurrentMonth: `${cfg.yr}-${cfg.month}` === thisMonth,
    };
  });

  const avgMonthlySalary = graphData.reduce((s, d) => s + d.salary, 0) / 12;

  return {
    startingSalaryForYear,
    currentSalaryForYear,
    yearIncrementAmount,
    yearIncrementPercentage,
    revisionCount: yearRecords.length,
    highestSingleIncrement,
    lastRevisionMonth,
    avgMonthlySalary,
    graphData,
    scheduledRevisionCount: scheduledRecords.length,
    nextScheduledMonth: scheduledRecords.length > 0
      ? dayjs(scheduledRecords[0].effectiveDate).format('MMM YYYY')
      : null,
  };
}

/** Derive all-time analytics from preloaded history (any order). Pure. */
export function deriveAllTimeAnalytics(history: IncrementRecord[]): AllTimeAnalytics | null {
  if (history.length === 0) return null;

  const asc = [...history].sort((a, b) => dayjs(a.effectiveDate).valueOf() - dayjs(b.effectiveDate).valueOf());
  const joiningSalary = asc[0].newSalary;
  const endOfToday = dayjs().endOf('day');
  const inForceToday = asc.filter(r => !dayjs(r.effectiveDate).isAfter(endOfToday));
  const currentSalary = (inForceToday[inForceToday.length - 1] ?? asc[0]).newSalary;

  const totalGrowthAmount = currentSalary - joiningSalary;
  const totalGrowthPercentage = joiningSalary > 0
    ? Number(((totalGrowthAmount / joiningSalary) * 100).toFixed(2))
    : 0;

  const highestSingleIncrementAmount = Math.max(...asc.map(r => r.incrementAmount));
  const highestRecord = asc.find(r => r.incrementAmount === highestSingleIncrementAmount);
  const highestSingleIncrementPercentage = highestRecord?.incrementPercentage || 0;

  const years = Array.from(new Set(asc.map(r => dayjs(r.effectiveDate).format('YYYY'))));
  const yearsWithRevisions = years.length;

  const graphData: AllTimeAnalytics['graphData'] = [];
  if (years.length > 0) {
    graphData.push({ label: years[0], salary: joiningSalary });
  }
  for (const yr of years) {
    const recordsInYear = asc.filter(r => dayjs(r.effectiveDate).format('YYYY') === yr);
    const lastInYear = recordsInYear[recordsInYear.length - 1];
    const endingSalary = lastInYear.newSalary;
    const scheduled = isScheduledRevision(lastInYear);
    if (graphData.length > 0 && graphData[graphData.length - 1].label === yr) {
      graphData[graphData.length - 1].salary = endingSalary;
      graphData[graphData.length - 1].scheduled = scheduled;
    } else {
      graphData.push({ label: yr, salary: endingSalary, scheduled });
    }
  }

  // Ensure at least 2 points for the chart to render a line
  if (graphData.length === 1) {
    const existingYear = Number(graphData[0].label);
    const currentYear = Number(dayjs().format('YYYY'));
    if (currentYear > existingYear) {
      graphData.push({ label: String(currentYear), salary: currentSalary });
    } else {
      graphData.unshift({ label: String(existingYear - 1), salary: joiningSalary });
    }
  }

  return {
    joiningSalary,
    currentSalary,
    totalGrowthAmount,
    totalGrowthPercentage,
    totalRevisions: history.length,
    yearsWithRevisions,
    highestSingleIncrementAmount,
    highestSingleIncrementPercentage,
    lastRevisionDate: asc[asc.length - 1].effectiveDate,
    graphData,
  };
}

/**
 * The salary-history write body. With a `payBasis`, `rateAmount` is the rate in that basis and
 * `ctcInLpa` is sent only where derivable here (ANNUAL = amount, MONTHLY = amount x 12);
 * HOURLY/DAILY omit it and the server computes it. Without a `payBasis` (legacy callers) the
 * payload's `newSalary` is a monthly amount and the body is exactly what it always was.
 */
export function buildSalaryHistoryBody(employeeId: string, payload: Partial<IncrementRecord>) {
  const base = { employeeId, effectiveFrom: dayjs(payload.effectiveDate).format('YYYY-MM-DD') };
  const { payBasis } = payload;
  if (!payBasis) return { ...base, ctcInLpa: (payload.newSalary || 0) * 12 };
  const rateAmount = payload.rateAmount ?? 0;
  if (payBasis === 'ANNUAL') return { ...base, payBasis, rateAmount, ctcInLpa: rateAmount };
  if (payBasis === 'MONTHLY') return { ...base, payBasis, rateAmount, ctcInLpa: rateAmount * 12 };
  return { ...base, payBasis, rateAmount };
}

export const incrementService = {
  /** Full salary-revision history for an employee, newest first. Throws on API failure. */
  fetchIncrementHistory: async (employeeId: string): Promise<IncrementRecord[]> => {
    const response = await fetchAllEmployeeSalaryAllTimeDateRage(employeeId);
    const history = response?.message?.employeeIncrementHistory || [];

    const sortedHistory = [...history].sort((a: any, b: any) =>
      dayjs(a.effectiveFrom).valueOf() - dayjs(b.effectiveFrom).valueOf()
    );

    const records: IncrementRecord[] = [];
    let currentSalary = 0;

    for (const item of sortedHistory) {
      const newSalary = (Number(item.ctcInLpa) || 0) / 12;
      const delta = newSalary - currentSalary;

      // Salary history also carries rows that only re-state the same CTC (professional-fees
      // / TDS splits). They are not revisions — skip them so the history shows real changes
      // only. `currentSalary` is unchanged by definition, so the chain stays correct.
      if (delta === 0 && records.length > 0) continue;

      const incrementAmount = Math.max(0, delta);
      const incrementPercentage = currentSalary > 0
        ? Number(((incrementAmount / currentSalary) * 100).toFixed(2))
        : 0;

      records.push({
        id: item.id,
        effectiveDate: item.effectiveFrom,
        previousSalary: currentSalary,
        newSalary,
        incrementAmount,
        incrementPercentage,
        createdAt: item.createdAt || item.effectiveFrom,
        payBasis: (item.payBasis as PayBasis | undefined) ?? 'ANNUAL',
        rateAmount: item.rateAmount != null ? Number(item.rateAmount) : Number(item.ctcInLpa) || 0,
        annualProjection: item.annualProjection != null ? Number(item.annualProjection) : Number(item.ctcInLpa) || 0,
      });

      currentSalary = newSalary;
    }

    return records.reverse(); // descending: newest first
  },

  createIncrement: async (employeeId: string, payload: Partial<IncrementRecord>): Promise<void> => {
    await createSalaryHistory(buildSalaryHistoryBody(employeeId, payload));
  },

  updateIncrement: async (employeeId: string, id: string, payload: Partial<IncrementRecord>): Promise<void> => {
    await updateSalaryHistory(id, buildSalaryHistoryBody(employeeId, payload));
  },

  deleteIncrement: async (id: string): Promise<void> => {
    await deleteSalaryHistory(id);
  },
};
