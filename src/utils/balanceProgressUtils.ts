import { ANNUAL_LEAVES, CASUAL_LEAVES, FLOATER_LEAVES, MATERNAL_LEAVES, SICK_LEAVES, UNPAID_LEAVES } from "@constants/statistics";
import dayjs from "dayjs";
import { generateFiscalYearFromGivenYear } from "@utils/file";
import { calculateFiscalMonth } from "@utils/fiscalYearHelper";
import { useState } from "react";

/**
 * How much of a fiscal year's paid entitlement has unlocked as of now.
 *
 * Frontend mirror of wisetech-backend/src/utils/leaveAccrual.accruedTillNow — keep the two in
 * lockstep, they are what make the Apply-Leave preview agree with server enforcement. The window
 * they are measured over comes FROM the server (see {@link accrualWindowAsOf}); this function is
 * only the arithmetic.
 *
 * Paces the entitlement across the employee's OWN months on the books (elapsed / eligible), not a
 * flat Apr–Mar. The entitlement itself is NOT pro-rated by the backend — a part-year employee is
 * granted the same figure and simply unlocks it across the months they are actually employed, so
 * the year still ends with every granted day spendable.
 *
 * Floor keeps it conservative and strictly monotone; the fully-elapsed short-circuit makes sure the
 * last month releases the entitlement exactly rather than leaving a floored remainder (a fractional
 * total like 19.5, left by a half-day encashment, would otherwise lose its half).
 *
 * @param entitlement    - Paid allocation for the fiscal year (from the balance API)
 * @param elapsedMonths  - Eligible accrual months begun as of the day in question
 * @param eligibleMonths - Accrual months on the books this fiscal year (12 = full-year employee)
 */
export function accruedTillNow(entitlement: number, elapsedMonths: number, eligibleMonths: number): number {
    const total = Number(entitlement) || 0;
    if (eligibleMonths <= 0 || total <= 0 || elapsedMonths <= 0) return 0;
    if (elapsedMonths >= eligibleMonths) return total;
    return Math.floor((total * elapsedMonths) / eligibleMonths);
}

export const FISCAL_MONTHS_IN_YEAR = 12;

/**
 * The accrual window as the SERVER resolved it, delivered in the leave-balance response
 * (`data.accrualWindow`). Mirror of wisetech-backend/src/utils/leaveAccrual.AccrualWindowDTO.
 */
export interface ServerAccrualWindow {
    fiscalYear?: string;
    fiscalStartYear: number;
    /** Fiscal months (1=Apr … 12=Mar) the employee is on the books for. */
    months: number[];
    eligibleMonths: number;
    /** Elapsed as of the server's "today" — recomputed here for a picked date. */
    elapsedMonths: number;
    asOf?: string;
}

/** Fiscal month index (1=Apr … 12=Mar) of a 'YYYY-MM-DD' day. */
export const fiscalMonthOfDay = (day: string): number => {
    const m = Number(day.slice(5, 7));
    return m >= 4 ? m - 3 : m + 9;
};

const toDay = (v: unknown): string | null =>
    v == null || v === '' ? null : dayjs(v as any).isValid() ? dayjs(v as any).format('YYYY-MM-DD') : null;

/**
 * Re-measure the server's accrual window as of a chosen day.
 *
 * WHICH months count is decided ONCE, on the server (utils/leaveAccrual): it owns the employment
 * timeline — joining and exit dates, and crucially the REJOIN history, which the browser has never
 * been given. This function only asks how many of those months have begun by the date the employee
 * is picking, which is pure indexing and so cannot drift from policy. Deriving the window here from
 * dateOfJoining/dateOfExit is exactly what used to break: a re-hired employee's primary exit date
 * is the end of an OLD stint, which read as "left years ago" → zero eligible months → the modal
 * quoted a 0 allowance and booked every paid day as unpaid LOP while the server was granting it.
 *
 * FALLBACK — a full fiscal year, never zero. When the server sent no window (older backend), or
 * sent one for a different fiscal year than the date being asked about, the employee is paced across
 * Apr–Mar, which is the behaviour that predates windows entirely. Guessing a NARROWER window from
 * incomplete data is what costs someone their paid leave; guessing a wider one costs nothing, because
 * the per-type balance and the annual cap still bound every request.
 */
export function accrualWindowAsOf(
    window: ServerAccrualWindow | null | undefined,
    fiscalStartYear: number,
    asOf: Date | string = new Date(),
): PacingMonths {
    const asOfDay = toDay(asOf) ?? `${fiscalStartYear + 1}-03-31`;
    const fyFirst = `${fiscalStartYear}-04-01`;
    const fyLast = `${fiscalStartYear + 1}-03-31`;
    const fiscalMonthIndex = asOfDay < fyFirst ? 0 : asOfDay > fyLast ? FISCAL_MONTHS_IN_YEAR : fiscalMonthOfDay(asOfDay);

    const usable =
        window &&
        Array.isArray(window.months) &&
        window.months.length > 0 &&
        Number(window.fiscalStartYear) === fiscalStartYear;
    if (!usable) {
        return { eligibleMonths: FISCAL_MONTHS_IN_YEAR, elapsedMonths: fiscalMonthIndex, fiscalMonthIndex };
    }

    const months = window!.months;
    return {
        eligibleMonths: months.length,
        elapsedMonths:
            asOfDay < fyFirst ? 0 : asOfDay > fyLast ? months.length : months.filter((m) => m <= fiscalMonthIndex).length,
        fiscalMonthIndex,
    };
}

/** The two month-counts a pacing decision needs. Mirror of leaveAccrual.PacingMonths. */
export interface PacingMonths {
    elapsedMonths: number;
    eligibleMonths: number;
    /** Fiscal month (1=Apr … 12=Mar) of the day in question — position in the CALENDAR year. */
    fiscalMonthIndex: number;
}

/**
 * Paid days unlocked so far — mirror of wisetech-backend/src/utils/leaveAccrual.unlockedTillNow,
 * and the ONE figure both the chip and the preview engine compare against.
 *
 * `entitlement × elapsed / eligible`, paced across the employee's own months on the books.
 *
 * DIVIDE BY eligibleMonths, NEVER BY 12. The entitlement the balance API returns has already been
 * cut to the employee's window by the server; pacing it over a flat twelve months as well would
 * pro-rate the same window twice and strand days the employee had genuinely earned.
 *
 * Never looser than a flat fiscal-year pace: substituting the pro-rated entitlement gives
 * `annual × elapsed / 12` — the original rule with the absent months struck out. A full-year
 * employee's elapsed IS the fiscal month index and eligible is 12, so nothing moves for them.
 */
export function unlockedTillNow(entitlement: number, pacing: PacingMonths): number {
    return accruedTillNow(entitlement, pacing.elapsedMonths, pacing.eligibleMonths);
}

/** The cumulative pool as the server reports it (`cumulativeSummary`). */
export interface PaidPool {
    /** Spendable paid pool: base + carried forward, encashed days removed. */
    totalPaidAllocated: number;
    /** Carried-forward part of the pool. Absent (older backend) reads as 0. */
    carriedForwardPaid?: number;
}

/**
 * Paid days the pool allows by this point — mirror of
 * wisetech-backend/src/utils/leaveCumulativePool.poolAllowanceTillNow (LE-2).
 *
 * Carried-forward days were earned last year, so they are open from the first day; only this
 * year's base is paced. Never more than the spendable total.
 */
export function poolAllowanceTillNow(pool: PaidPool, pacing: PacingMonths): number {
    const total = Math.max(0, Number(pool.totalPaidAllocated) || 0);
    const carried = Math.min(total, Math.max(0, Number(pool.carriedForwardPaid) || 0));
    return Math.round(Math.min(total, carried + unlockedTillNow(total - carried, pacing)) * 100) / 100;
}

/** Fiscal year (April start) a 'YYYY-MM-DD' day belongs to — Jan–Mar belong to the FY that began last April. */
export const fiscalStartYearOfDay = (day: string): number => {
    const [y, m] = day.split('-').map(Number);
    return m >= 4 ? y : y - 1;
};

/**
 * Returns the fiscal month index for today's date.
 * @param fiscalStartMonth - Calendar month the fiscal year starts on (1=Jan … 12=Dec).
 *                           Defaults to 4 (April) for backwards compatibility.
 */
export function getCurrentFiscalMonthIndex(fiscalStartMonth: number = 4): number {
    const month = new Date().getMonth() + 1; // 1-based
    return calculateFiscalMonth(month, fiscalStartMonth);
}

/**
 * Returns the leave type name as stored in the DB.
 * No display-level renaming — "Floater Leaves" is shown as "Floater Leaves" everywhere.
 */
export const getLeaveTypeDisplayName = (leaveType: string): string => {
    return leaveType;
};

/**
 * Calculate total weekends between two dates based on branch working days
 */
export const getTotalWeekendsBetweenDates = (
    branchWorkingDays: any,
    startDate: string,
    endDate: string
): number => {
    if (!startDate || !endDate || !branchWorkingDays) return 0;

    const weekendDays = Object.keys(branchWorkingDays).filter(
        day => branchWorkingDays[day] === "0"
    );

    let weekendCount = 0;

    const dayNameMap: { [key: number]: string } = {
        0: 'sunday',
        1: 'monday',
        2: 'tuesday',
        3: 'wednesday',
        4: 'thursday',
        5: 'friday',
        6: 'saturday',
    };

    const start = new Date(startDate);
    const end = new Date(endDate);
    const current = new Date(start);

    while (current <= end) {
        const dayName = dayNameMap[current.getDay()];
        if (weekendDays.includes(dayName)) {
            weekendCount++;
        }
        current.setDate(current.getDate() + 1);
    }

    return weekendCount;
};

/** One row of the leave-balance API's `leavesSummary` / `unpaidSummary`, as this file reads it. */
export interface ServerLeaveSummaryRow {
    leaveType: string;
    leaveTaken?: number | string | null;
}

/**
 * Days TAKEN per leave type, exactly as the server computed them (LF-2).
 *
 * The balance card used to re-count approved leave rows in the browser, for five hardcoded type
 * names, bucketed by start date, with its own holiday and weekend rules. It drifted from the
 * server (sandwich days, branch holidays, leaves that straddle the year end) and never showed a
 * tenant's own leave types. `leaveTaken` is `leave_balance.usedDays`, maintained by
 * recalculateBalance — the same figure every booking gate uses.
 */
export const takenByTypeFromSummary = (
    leavesSummary: readonly ServerLeaveSummaryRow[] = [],
    unpaidSummary: readonly ServerLeaveSummaryRow[] = [],
): Record<string, number> => {
    const taken: Record<string, number> = {};
    for (const row of [...leavesSummary, ...unpaidSummary]) {
        const days = Number(row.leaveTaken);
        taken[row.leaveType] = (taken[row.leaveType] || 0) + (Number.isFinite(days) ? days : 0);
    }
    return taken;
};

/**
 * Calculate transferred leaves from approved transfer requests
 */
export const calculateTransferredLeaves = async (
    transferRequests: any[],
    startDateNew: string,
    endDateNew: string
): Promise<Record<string, number>> => {
    const transferredLeaves: Record<string, number> = {};

    // Calculate previous fiscal year end date
    const currentFiscalStart = dayjs(startDateNew);
    const previousFiscalEnd = currentFiscalStart.subtract(1, 'day').format('YYYY-MM-DD');
    const previousFiscalStart = currentFiscalStart.subtract(1, 'year').format('YYYY-MM-DD');

    // Get approved TRANSFER requests (status = 1, NOT ENCASH) from previous fiscal year only
    const approvedTransfers = transferRequests.filter(
        (req: any) => {
            const isApprovedTransfer = req.status === 1 && req.managementType === 'TRANSFER';
            const createdDate = req.createdAt ? dayjs(req.createdAt).format('YYYY-MM-DD') : '';
            const isFromPreviousFiscalYear = createdDate >= previousFiscalStart && createdDate <= previousFiscalEnd;

            return isApprovedTransfer && isFromPreviousFiscalYear;
        }
    );

    // Calculate transferred leave counts by type
    approvedTransfers.forEach((transfer: any) => {
        if (transfer.leaveTypeIds && Array.isArray(transfer.leaveTypeIds)) {
            transfer.leaveTypeIds.forEach((leaveTypeItem: any) => {
                const leaveType = leaveTypeItem.leaveType;
                const count = leaveTypeItem.count || 0;
                transferredLeaves[leaveType] = (transferredLeaves[leaveType] || 0) + count;
            });
        }
    });

    return transferredLeaves;
};

/**
 * Days ENCASHED per leave type, straight from the balance summary the server sends.
 *
 * The card and the pacing pool are both drawn from the ENTITLEMENT, not from availableBalance, so an
 * encashed day stayed visible on them long after the server had taken it out of what can be booked.
 *
 * Read, never re-derived: the rule for what counts (CASH, not rejected, not revoked, this fiscal
 * year) lives in the backend's encashedDaysForType, and a second copy of it here is exactly how the
 * screens and the enforcement drift apart.
 */
export const encashedByType = (leavesSummary: any[] = []): Record<string, number> => {
    const encashed: Record<string, number> = {};
    (leavesSummary || []).forEach((summary: any) => {
        const days = Number(summary?.encashedDays) || 0;
        if (summary?.leaveType && days > 0) encashed[summary.leaveType] = days;
    });
    return encashed;
};

/**
 * Check if there's a pending or approved encash/transfer request
 */
export const hasPendingOrApprovedEncashTransfer = async (
    transferRequests: any[],
    startDateNew: string,
    endDateNew: string
): Promise<boolean> => {
    // Get the actual current fiscal year (where today's date falls)
    const todayDate = dayjs().format('YYYY-MM-DD');
    const { startDate: actualCurrentFiscalStart, endDate: actualCurrentFiscalEnd } = await generateFiscalYearFromGivenYear(dayjs());

    // Check if there's a PENDING/APPROVED ENCASH/TRANSFER in the actual current fiscal year (where today is)
    const hasRequestInActualCurrentFiscal = transferRequests.some((req: any) => {
        if (req.managementType !== 'TRANSFER' && req.managementType !== 'CASH') return false;
        if (req.status !== 0 && req.status !== 1) return false;

        const createdDate = req.createdAt ? dayjs(req.createdAt).format('YYYY-MM-DD') : '';
        return createdDate >= actualCurrentFiscalStart && createdDate <= actualCurrentFiscalEnd;
    });

    // Check if the viewing fiscal year is current or previous compared to today
    const isViewingCurrentOrPreviousFiscal = endDateNew <= actualCurrentFiscalEnd;

    // Check if there's a request in the fiscal year being viewed
    const hasRequestInViewingFiscal = transferRequests.some((req: any) => {
        if (req.managementType !== 'TRANSFER' && req.managementType !== 'CASH') return false;
        if (req.status !== 0 && req.status !== 1) return false;

        const createdDate = req.createdAt ? dayjs(req.createdAt).format('YYYY-MM-DD') : '';
        return createdDate >= startDateNew && createdDate <= endDateNew;
    });

    return (hasRequestInActualCurrentFiscal && isViewingCurrentOrPreviousFiscal) || hasRequestInViewingFiscal;
};

/**
 * Calculate leave balances with pro-rating and transferred leaves
 *
 * @param branchLeaveBalances - Leave balances by type from branch configuration
 * @param transferredLeaves - Leaves transferred from previous fiscal year
 * @param addonLeaveAllowanceCount - Additional leave allowance based on experience
 * @param proRatedMonths - Number of months to use for pro-rating (1-12)
 *                         For mid-year joiners, this is remaining months from join date to FY end
 *                         For employees present since FY start, this is elapsed months
 * @param hasPendingOrApprovedTransfer - Whether there's a pending/approved transfer request
 * @param tenureMonths - Number of months since employee joined the company (for Annual Leaves)
 */
export const calculateLeaveBalances = (
    branchLeaveBalances: Record<string, number>,
    transferredLeaves: Record<string, number>,
    addonLeaveAllowanceCount: number,
    _proRatedMonths: number,
    hasPendingOrApprovedTransfer: boolean,
    _tenureMonths: number = 1
): { balances: Record<string, number>; proRated: Record<string, number> } => {
    const balances: Record<string, number> = {};
    const proRated: Record<string, number> = {};

    // PRO-RATING IS NOT DONE HERE ANY MORE — and must never come back.
    //
    // This function used to re-derive a pro-rated total for Annual and Casual from
    // `proRatedMonths` (months from DOJ to FY end). That was DISPLAY-ONLY: the server stored
    // and enforced the full-year figure, so the card promised a mid-year joiner 9 days while
    // the allocation engine would happily grant 12. The card and the engine disagreed by
    // construction.
    //
    // `leave_balance.totalAllocated` IS the employee's earned entitlement: recalculateBalance cuts
    // the branch annual (plus the Annual addon tier) to the fiscal months they are actually on the
    // books, rejoin history included — wisetech-backend/src/utils/leaveAccrual.prorateAllocation.
    // `numberOfDays` on the balance API carries that figure verbatim, so applying a month fraction
    // on top would pro-rate a second time: a July joiner's real 15 days would render as 11.
    //
    // `proRated` is still populated (identical to `balances`) because callers index it first
    // and fall back to `balances`; keeping both keys filled leaves every call site working
    // without a coordinated edit. The two parameters that drove the old math are retained and
    // underscore-prefixed so the signature stays stable for existing callers.
    Object.keys(branchLeaveBalances).forEach((leaveType: string) => {
        const totalYearlyDays = branchLeaveBalances[leaveType];
        const transferred = transferredLeaves[leaveType] || 0;
        const total = totalYearlyDays + transferred;
        balances[leaveType] = total;
        proRated[leaveType] = total;
    });

    return { balances, proRated };
};

/**
 * Build leave data for UI display - split into paid and unpaid
 */
export const buildLeaveData = (
    leavesTakenCount: Record<string, number>,
    proRatedBalances: Record<string, number>,
    leaveBalances: Record<string, number>,
    /** Days cashed out this fiscal year, per type — no longer part of the entitlement. */
    encashedLeaves: Record<string, number> = {}
) => {
    // An encashed day has left the balance: the employee was paid for it and can no longer take it.
    // Netting it out of the row's total keeps the card's arithmetic identical to the server's
    // availableBalance (allocated − used − encashed), which is what ApplyLeave books against.
    const entitlement = (type: string, allocated: number) =>
        Math.max(0, allocated - (encashedLeaves[type] || 0));

    // One row per PAID type the server returned (leaveBalances is built from leavesSummary), so a
    // tenant's own types appear and a type the branch does not offer does not.
    const allPaidLeaves = Object.keys(leaveBalances).map((label) => ({
        label,
        used: leavesTakenCount[label] || 0,
        total: entitlement(label, proRatedBalances[label] || leaveBalances[label] || 0),
        color: '#1E3A8A',
    }));

    const paidLeaves = [...allPaidLeaves].sort((a, b) => a.label.localeCompare(b.label));

    // Calculate paid totals
    const totalPaidUsed = paidLeaves.reduce((sum, leave) => sum + leave.used, 0);
    const totalPaidAssigned = paidLeaves.reduce((sum, leave) => sum + leave.total, 0);

    // Unpaid leave total is ALWAYS derived — never read from leaveBalances.
    // leaveBalances is now built from leavesSummary (paid types only from the backend),
    // so leaveBalances[UNPAID_LEAVES] will always be 0/undefined. The correct unpaid
    // total is computed below as: 365 − totalPaidAssigned.
    const TOTAL_YEAR_DAYS = 365;
    const derivedUnpaidAssigned = Math.max(0, TOTAL_YEAR_DAYS - totalPaidAssigned);

    // Always show the Unpaid Leaves row — its total is patched to derivedUnpaidAssigned.
    // Do NOT filter by total > 0 before patching (the row starts at 0 since it's not in
    // leavesSummary, but must always be visible as the derived remainder of the year).
    const unpaidLeaves = [
        {
            label: UNPAID_LEAVES,
            used: leavesTakenCount[UNPAID_LEAVES] || 0,
            total: derivedUnpaidAssigned,   // always derived: 365 − totalPaidAssigned
            color: '#1E3A8A',
        },
    ];

    // Calculate unpaid totals
    const totalUnpaidUsed = unpaidLeaves.reduce((sum, leave) => sum + leave.used, 0);

    // cappedUnpaidLeaves kept for API compat — total is already correct
    const cappedUnpaidLeaves = unpaidLeaves;

    return {
        paidLeaves,
        unpaidLeaves: cappedUnpaidLeaves,
        totalPaidUsed,
        totalPaidAssigned,
        totalUnpaidUsed,
        totalUnpaidAssigned: derivedUnpaidAssigned,
        grandTotalUsed: totalPaidUsed + totalUnpaidUsed,
        grandTotalAssigned: TOTAL_YEAR_DAYS,  // Always 365 — never paid+unpaid sum
    };
};

/**
 * Shape returned by buildCumulativeInputs — the single, authoritative input set for
 * the Cumulative Leave Allowance calculation.
 */
export interface CumulativeInputs {
    /** Sum of full annual allocation for the cumulative-paced paid types (Annual + Casual + Sick + Floater). Excludes Maternal & Unpaid. */
    totalNonMaternalPaidAllocated: number;
    /** Per-type used+pending days (leaveTaken + pendingDays), keyed by leave type. Authoritative, from leave_balance. */
    takenIncludingPendingByType: Record<string, number>;
}

/**
 * Build the canonical inputs for the Cumulative Leave Allowance from the backend
 * `leavesSummary` (the per-employee LeaveBalance DTO — the single source of truth that
 * `recalculateBalance` maintains). Both the dashboard (BalanceProgress) and the Apply-Leave
 * modal (LeaveRequestForm) MUST derive cumulative numbers from this one helper so they can
 * never drift apart.
 *
 * Uses authoritative `numberOfDays` (= totalAllocated, addon already merged for Annual),
 * `leaveTaken` (= usedDays) and `pendingDays` straight from the balance API — matching what
 * the backend cumulative gate enforces (`usedDays + pendingDays`). Only the four
 * cumulative-paced types are counted; Maternal (full allocation from day 1) and Unpaid are
 * intentionally excluded, mirroring calculateCumulativeSummary.
 *
 * @param leavesSummary - The `leavesSummary` array from fetchEmployeeLeaveBalance.
 */
export const buildCumulativeInputs = (leavesSummary: any[] = []): CumulativeInputs => {
    // Match the BACKEND cumulative pool exactly (leaveAllocationService.resolveLeaveContext): EVERY
    // paid type (isPaid !== false, by name not "unpaid") that is NOT Maternal — NOT a hardcoded
    // 4-type whitelist. The old whitelist silently dropped any other paid type (e.g. "Privilege" /
    // "Earned Leaves"), making the FE preview cap looser than the server actually enforces.
    let totalNonMaternalPaidAllocated = 0;
    const takenIncludingPendingByType: Record<string, number> = {};

    (leavesSummary || []).forEach((summary: any) => {
        const leaveType = summary?.leaveType;
        const t = String(leaveType || '').toLowerCase();
        const isPaidType = summary?.isPaid !== false && !t.includes('unpaid');
        if (!isPaidType || t.includes('matern')) return;

        // Encashed days have been paid out — they are not spendable, so they leave the paced pool.
        // Server-reported (leavesSummary.encashedDays) rather than re-derived here, so this can never
        // disagree with the balance the allocation engine enforces against.
        totalNonMaternalPaidAllocated += Math.max(
            0,
            (Number(summary.numberOfDays) || 0) - (Number(summary.encashedDays) || 0),
        );
        takenIncludingPendingByType[leaveType] =
            (Number(summary.leaveTaken) || 0) + (Number(summary.pendingDays) || 0);
    });

    return { totalNonMaternalPaidAllocated, takenIncludingPendingByType };
};

/**
 * Centrally calculates the Cumulative Leave Allowance summary.
 * Used by both BalanceProgress (Dashboard) and LeaveRequestForm (Modal).
 *
 * @param totalPaidAllocated     - Full annual allocation for pro-ratable paid leave types
 *                                 (Annual + Casual + Sick + Floater). Must NOT include
 *                                 Maternal or Unpaid leaves.
 * @param leavesTakenIncludingPending - Days taken (approved + pending) keyed by leave type.
 * @param fiscalStartMonth        - Calendar month the fiscal year starts (1–12). Defaults to 4 (April).
 */
export const calculateCumulativeSummary = (
    totalPaidAllocated: number,
    leavesTakenIncludingPending: Record<string, number>,
    fiscalStartMonth: number = 4,
    accrual?: PacingMonths
) => {
    // Pace across the SERVER-resolved accrual window when we have it. Without one, fall back to the
    // calendar fiscal month over a full 12 — the behaviour that predates windows entirely, and never
    // a narrower guess. This whole branch is itself a fallback: the backend sends `cumulativeSummary`
    // and BalanceProgress prefers it.
    const window: PacingMonths = accrual ?? {
        elapsedMonths: getCurrentFiscalMonthIndex(fiscalStartMonth),
        eligibleMonths: FISCAL_MONTHS_IN_YEAR,
        fiscalMonthIndex: getCurrentFiscalMonthIndex(fiscalStartMonth),
    };
    const allowedTillNow = unlockedTillNow(totalPaidAllocated, window);

    // Sum EVERY paid non-Maternal type that buildCumulativeInputs already collected (name-agnostic) —
    // NOT a hardcoded {Casual, Annual, Sick, Floater} whitelist. The whitelist silently dropped the
    // *usage* of any type whose name didn't exactly match (renamed/re-cased type, or an extra paid
    // type like "Privilege Leaves") while its *allocation* still counted toward allowedTillNow — so
    // `used` came out too low and "Remaining Allowed" showed phantom capacity even after all paid
    // leaves were used. Maternal/Unpaid are already excluded upstream in buildCumulativeInputs, and
    // this now matches the backend pool (leaveAllocationService.resolveLeaveContext) exactly.
    const paidUsed = Object.values(leavesTakenIncludingPending).reduce(
        (sum: number, v) => sum + (Number(v) || 0),
        0,
    );

    const used = Math.round(paidUsed);
    const remaining = Math.max(0, allowedTillNow - used);

    return {
        total: totalPaidAllocated,
        used,
        allowedTillNow,
        remaining
    };
};

/**
 * Calculate summary counters for paid/unpaid leaves
 */
// export const calculateSummaryCounters = (
//     leaves: any[],
//     holidays: number,
//     weekendCount: number
// ) => {
//     const paidLeaveTypes = [
//         "Sick Leaves",
//         "Casual Leaves",
//         // "Annual Leaves",
//         "Maternal Leaves",
//         "Floater Leaves",
//     ];
//     const unpaidLeaveTypes = ["Unpaid Leaves", "Unpaid"];

//     const approvedLeaves = leaves.filter(leave => leave.status === Status.Approved);

//     const paidCount = approvedLeaves.filter(leave =>
//         paidLeaveTypes.includes(leave.leaveOptions?.leaveType || '')
//     ).length;

//     const unpaidCount = approvedLeaves.filter(leave =>
//         unpaidLeaveTypes.includes(leave.leaveOptions?.leaveType || '')
//     ).length;

//     return [
//         { label: "Paid Leaves", value: paidCount },
//         { label: "Unpaid Leaves", value: unpaidCount },
//         { label: "Holidays", value: holidays },
//         { label: "Weekends", value: weekendCount },
//     ];
// };

/**
 * Calculate total available leaves for modals
 */
export const calculateTotalAvailableLeaves = (
    proRatedBalances: Record<string, number>,
    leaveBalances: Record<string, number>,
    leavesTakenCount: Record<string, number>,
    transferredLeavesInCurrentFiscal: Record<string, number> = {},
) => {
    // Calculate available = Total - Taken - BeingTransferred
    const annualAvailable = Math.max(0, (proRatedBalances[ANNUAL_LEAVES] || leaveBalances[ANNUAL_LEAVES] || 0) - (leavesTakenCount[ANNUAL_LEAVES] || 0) - (transferredLeavesInCurrentFiscal[ANNUAL_LEAVES] || 0));
    const casualAvailable = Math.max(0, (proRatedBalances[CASUAL_LEAVES] || leaveBalances[CASUAL_LEAVES] || 0) - (leavesTakenCount[CASUAL_LEAVES] || 0) - (transferredLeavesInCurrentFiscal[CASUAL_LEAVES] || 0));
    const sickAvailable = Math.max(0, (leaveBalances[SICK_LEAVES] || 0) - (leavesTakenCount[SICK_LEAVES] || 0) - (transferredLeavesInCurrentFiscal[SICK_LEAVES] || 0));
    const floaterAvailable = Math.max(0, (leaveBalances[FLOATER_LEAVES] || 0) - (leavesTakenCount[FLOATER_LEAVES] || 0) - (transferredLeavesInCurrentFiscal[FLOATER_LEAVES] || 0));
    const maternalAvailable = Math.max(0, (proRatedBalances[MATERNAL_LEAVES] || leaveBalances[MATERNAL_LEAVES] || 0) - (leavesTakenCount[MATERNAL_LEAVES] || 0) - (transferredLeavesInCurrentFiscal[MATERNAL_LEAVES] || 0));

    return {
        totalLeaves: annualAvailable + casualAvailable + sickAvailable + floaterAvailable + maternalAvailable,
        annualLeaves: annualAvailable,
        casualLeaves: casualAvailable,
        sickLeaves: sickAvailable,
        floaterLeaves: floaterAvailable,
        maternalLeaves: maternalAvailable,
    };
};
