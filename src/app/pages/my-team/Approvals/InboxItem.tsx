import dayjs from 'dayjs';
import type { SemanticTone } from '@app/theme/tokens';
import { formatDate, formatDateRange, formatTime } from '@utils/dateFormats';
import { getApprovalDomain } from './domains/registry';
import type { ApprovalStep } from './domains/types';
import { getCurrencyLocale, formatCurrency, currencyPrefix } from '@utils/currency';
import type { PunchLocation } from '@/components/common/punch-location/PunchLocationCard';
import type { PunchPurpose } from '@/components/common/punch-purpose/PunchPurposeCard';
import { summariseAttendance } from './summaries/attendance-summary';

export interface Ageing {
    days: number;
    label: string;
    tone: SemanticTone;
}

export interface Outcome {
    label: string;
    tone: SemanticTone;
    /** When this approver acted. Null if the backend never stamped the step. */
    at: string | null;
}

/**
 * What happened to a closed request.
 *
 * The Finished lane had been rendering the same chrome as the open lanes: an ageing clock, an
 * urgency-tinted rail and a "Next: …" line. None of the three can be true there. `ageOf` measures
 * time since SUBMISSION and only ever counts up, so a decided request kept ageing forever and
 * every card older than four days took the danger colour — which is why the whole board read red
 * while nothing on it needed attention. And a finished request has no next approver.
 *
 * The one thing the lane exists to tell you — approved or rejected — was the one thing missing.
 * `instance.status` is the request's final outcome and has always been on the payload.
 */
export const outcomeOf = (step: ApprovalStep): Outcome => {
    const at = step.actedAt ?? null;
    switch ((step.instance.status || '').toLowerCase()) {
        case 'approved': return { label: 'Approved', tone: 'success', at };
        case 'rejected': return { label: 'Rejected', tone: 'danger', at };
        default: return { label: 'Closed', tone: 'neutral', at };
    }
};

export const ageOf = (since?: string | null): Ageing => {
    const days = since ? Math.max(0, dayjs().diff(dayjs(since), 'day')) : 0;
    if (days >= 4) return { days, label: `Waiting ${days} days`, tone: 'danger' };
    if (days >= 2) return { days, label: `Waiting ${days} days`, tone: 'warning' };
    if (days >= 1) return { days, label: 'Waiting 1 day', tone: 'neutral' };
    return { days, label: 'Came in today', tone: 'neutral' };
};

/**
 * One person, and what they owe.
 *
 * A batch is routinely waiting on two people at once — the employee on a queried line, the next
 * approver on one that has already cleared a level. A single "Next: …" line has to pick one of
 * them and silently drop the other, which is how a card came to name the approver while a
 * question sat unanswered with the employee.
 */
export interface WaitOwner {
    /** What is being waited for, in the same words the request rows use. */
    reason: string;
    who: string;
    tone: SemanticTone;
}

export interface ItemSummary {
    title: string;
    facts: string[];
    note?: string | null;
    chips?: Array<{ label: string; tone: SemanticTone }>;
    value?: string | null;
    statusFlow?: string | null;
    /** Every outstanding wait, one row each. Falls back to `step.waitingOn` when absent. */
    waits?: WaitOwner[];
    /**
     * The same facts, labelled, for the detail dialog. `facts` is a one-line summary for a card;
     * in a modal the reader has room to be told WHICH date and WHICH time each value is, instead
     * of decoding a dot-separated run of numbers.
     */
    rows?: Array<{ label: string; value: string }>;
    /**
     * What the note IS. Defaults to "Reason", which is right for a leave or an
     * attendance correction — the requester explaining themselves — and wrong for a
     * requisition, where the same slot holds the job description. Audit L3.
     */
    noteLabel?: string;
    /** Where each punch was made, shown as a map card in the detail dialog. */
    locations?: PunchLocation[];
    /** The project, lead or reason an On-site / Hybrid punch was for. */
    purpose?: PunchPurpose;
    /** One document the approver needs to see before deciding, e.g. an offer letter. */
    link?: { label: string; url: string };
}

const money = (v: unknown) =>
    `${currencyPrefix()}${Number(v ?? 0).toLocaleString(getCurrencyLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const range = (from?: string | null, to?: string | null): string | null => {
    if (!from) return null;
    const start = dayjs(from);
    if (!start.isValid()) return null;
    const end = to && dayjs(to).isValid() ? dayjs(to) : start;
    // `20 Jul, 2026` / `29 - 30 Jul, 2026`.
    return formatDateRange(start, end, true);
};

/**
 * `variant` is the TAB the card is sitting in. A part-decided batch appears in both: the lines
 * still in front of you under "Waiting for you", the ones you have already approved under
 * "With someone else". Each card describes only its own slice, so the two never claim the same
 * expense twice.
 */
export const summarise = (step: ApprovalStep, variant: 'mine' | 'awaiting' | 'done' = 'mine'): ItemSummary => {
    const d = (step.requestDetails ?? {}) as any;
    const type = (step.instance.workflowType || '').toLowerCase();

    if (type === 'leave') {
        /**
         * Leave CONVERSION (encash / transfer) rides the leave workflow so it reuses the employee's
         * leave chain, but it is a LeaveManagement row: it has no dates, and the generic leave card
         * rendered it as a bare "N days" with the payout — the one number the approver is actually
         * deciding on — nowhere on the card.
         */
        if (d.subType === 'Leave Encashment' || d.subType === 'Leave Transfer') {
            const facts = [
                d.totalDays ? `${d.totalDays} day${d.totalDays === 1 ? '' : 's'}` : null,
                // Transfers move days, not money, so they legitimately carry no amount.
                d.amount != null ? money(d.amount) : null,
            ].filter(Boolean) as string[];
            const chips: ItemSummary['chips'] = [];
            if (d.onBehalf) chips.push({ label: 'Raised on their behalf', tone: 'indigo' });
            return {
                title: d.subType,
                facts,
                // Which leave is being cashed out, not just the total: "Sick Leaves 3 · Casual Leaves 4".
                note: (d.segments ?? [])
                    .map((s: any) => `${s.leaveType} ${s.days}`)
                    .join(' · ') || undefined,
                chips,
            };
        }

        const facts = [range(d.dateFrom, d.dateTo), d.totalDays ? `${d.totalDays} day${d.totalDays === 1 ? '' : 's'}` : null]
            .filter(Boolean) as string[];
        const chips: ItemSummary['chips'] = [];
        if (d.isHalfDay) chips.push({ label: `Half day${d.halfDaySession ? ` (${d.halfDaySession})` : ''}`, tone: 'cyan' });
        if (d.unpaidDays) chips.push({ label: `${d.unpaidDays} unpaid day${d.unpaidDays === 1 ? '' : 's'}`, tone: 'warning' });
        if (d.segments?.length > 1) chips.push({ label: `${d.segments.length} parts`, tone: 'indigo' });
        return { title: d.subType || 'Leave', facts, note: d.reason || d.description, chips };
    }

    if (type === 'attendance') return summariseAttendance(d);

    if (type === 'reimbursement') {
        const chips: ItemSummary['chips'] = [];
        const hasResubmitted = d.resubmittedCount && d.resubmittedCount > 0;
        // Only the lines still at an open level in front of THIS approver are "ready" — the ones
        // that cleared a level are with the next approver, and a queried or decided line is not
        // waiting on anyone here. A batch of five used to read "5 ready" until the last decision.
        const inProgressCount = d.inProgressCount ?? 0;
        const readyCount = d.readyCount ?? Math.max(0, (d.pendingCount ?? 0) - inProgressCount);
        const hasPending = readyCount > 0;
        const hasQueried = d.queriedCount && d.queriedCount > 0;
        const hasApproved = d.approvedCount && d.approvedCount > 0;
        const hasRejected = d.rejectedCount && d.rejectedCount > 0;

        // The "Waiting on others" face of the batch: what you have handed on — approved to the next
        // level, or queried back to the employee. What is still in front of you is the other tab's
        // card, and neither card counts the other's expenses.
        // Refused expenses are shown wherever the batch is shown, in red, and counted in nothing:
        // they are out of the workflow, not part of what anyone is still waiting to be paid.
        const rejectedChip = hasRejected
            ? { label: `${d.rejectedCount} rejected · ${money(d.rejectedAmount ?? 0)}`, tone: 'danger' as SemanticTone }
            : null;

        // Your own submission, read out rather than demanded of you. The counts below are written
        // for an approver — "3 items ready for approval" on a claim you filed yourself asks you to
        // do something you cannot do, and names none of what you actually want to know.
        if (step.submittedByMe) {
            const awaitingApproval = (d.pendingCount ?? 0);
            const ownChips: ItemSummary['chips'] = [];
            if (awaitingApproval > 0) {
                ownChips.push({ label: `${awaitingApproval} waiting for approval`, tone: 'warning' });
            }
            if (d.queriedCount > 0) {
                ownChips.push({ label: `${d.queriedCount} question to answer`, tone: 'cyan' });
            }
            if (d.approvedCount > 0) ownChips.push({ label: `${d.approvedCount} approved`, tone: 'success' });
            if (rejectedChip) ownChips.push(rejectedChip);
            return {
                title: d.submissionId ? `Submission ${d.submissionId}` : 'Expense Claim',
                facts: [`${d.totalRequests ?? 0} expense${(d.totalRequests ?? 0) === 1 ? '' : 's'}`],
                chips: ownChips,
                value: d.totalAmount != null ? money(d.totalAmount) : null,
            };
        }

        const withOthersCount = inProgressCount + (d.queriedCount ?? 0);
        if (variant === 'awaiting' && withOthersCount > 0) {
            const withOthersChips: ItemSummary['chips'] = [];
            if (inProgressCount > 0) withOthersChips.push({ label: `${inProgressCount} with the next approver`, tone: 'neutral' });
            if (d.queriedCount > 0) withOthersChips.push({ label: `${d.queriedCount} waiting for the employee to reply`, tone: 'cyan' });
            if (rejectedChip) withOthersChips.push(rejectedChip);

            // Both halves get named. `waitingOn` carries the next approver whenever ANY line is
            // still in the chain, so the employee's name has to come off the instance — otherwise
            // the query row would repeat the approver and the question would have no owner.
            const employeeName = [step.instance.employee?.users?.firstName, step.instance.employee?.users?.lastName]
                .filter(Boolean).join(' ').trim();
            const waits: WaitOwner[] = [];
            if (d.queriedCount > 0) {
                waits.push({ reason: 'Question', who: employeeName || 'the employee', tone: 'cyan' });
            }
            if (inProgressCount > 0) {
                const next = step.waitingOn?.role === 'APPROVER' ? step.waitingOn.name : null;
                waits.push({ reason: 'Approval', who: next || 'the next approver', tone: 'neutral' });
            }
            return {
                waits,
                title: d.submissionId ? `Submission ${d.submissionId}` : 'Expense Claim',
                facts: [
                    `${withOthersCount} of ${d.totalRequests ?? withOthersCount} expense${(d.totalRequests ?? withOthersCount) === 1 ? '' : 's'}`,
                    money((d.inProgressAmount ?? 0) + (d.queriedAmount ?? 0)),
                ],
                chips: withOthersChips,
                statusFlow: inProgressCount > 0
                    ? `✓ You approved it • now with the next approver`
                    : `❓ Waiting for the employee to answer`,
                value: money((d.inProgressAmount ?? 0) + (d.queriedAmount ?? 0)),
            };
        }

        // Determine primary status chips to show (most important first)
        if (hasResubmitted) {
            chips.push({ label: `${d.resubmittedCount} item${d.resubmittedCount === 1 ? '' : 's'} to look at again`, tone: 'indigo' });
        }

        if (hasPending && !hasResubmitted) {
            chips.push({ label: `${readyCount} item${readyCount === 1 ? '' : 's'} for you to decide`, tone: 'warning' });
        } else if (hasPending && hasResubmitted) {
            chips.push({ label: `${readyCount} item${readyCount === 1 ? '' : 's'} also waiting`, tone: 'warning' });
        }

        // Queried, approved and rejected lines are somebody else's business — the query is with the
        // employee, the decisions are done. On "Waiting for you" they are noise; the Finished tab
        // (variant 'done') is where the whole batch is described.
        if (variant === 'done') {
            if (hasQueried) {
                chips.push({ label: `${d.queriedCount} item${d.queriedCount === 1 ? '' : 's'} waiting for the employee to reply`, tone: 'cyan' });
            }
            if (hasApproved) chips.push({ label: `${d.approvedCount} approved`, tone: 'success' });
        }
        // Rejections belong to the tabs that describe a batch, not the one that asks for work:
        // on "Waiting for you" a refused line read as part of what was still waiting on you.
        if (variant !== 'mine' && rejectedChip) chips.push(rejectedChip);

        // The card counts what opening it will show. A card reading "5 expenses · ₹5.00" that opens
        // onto the two rows still awaiting you, worth ₹2.00, is not describing the same thing twice.
        const shownRequests = variant === 'done' ? (d.totalRequests ?? 0) : readyCount;
        const shownAmount = variant === 'done'
            ? Number(d.totalAmount ?? 0)
            : Number(d.readyAmount ?? d.totalAmount ?? 0);

        const facts: string[] = [];
        if (shownRequests) facts.push(`${shownRequests} expense${shownRequests === 1 ? '' : 's'}`);
        if (d.totalAmount != null) {
            // `money()` already returns the symbol. Stripping it to put it back was
            // harmless while the symbol was always a rupee and is not any more.
            facts.push(money(shownAmount));
        }

        let statusFlow: string | null = null;
        // Status flow tells the story of where this approval is right now
        if (hasResubmitted && hasPending) {
            statusFlow = `✓ The employee replied • ${d.resubmittedCount} ${d.resubmittedCount === 1 ? 'expense needs' : 'expenses need'} your review`;
        } else if (hasResubmitted) {
            statusFlow = `✓ The employee replied • Waiting for your decision`;
        } else if (hasQueried && !hasPending && !hasApproved && !hasRejected) {
            statusFlow = `❓ Waiting for the employee to answer your ${d.queriedCount === 1 ? 'question' : 'questions'}`;
        } else if (hasPending && !hasQueried) {
            statusFlow = `→ Waiting for your decision`;
        } else if (inProgressCount > 0) {
            // Nothing here is yours any more, but the batch is not finished either — "Completed"
            // would have been a lie and "pending" a demand for action that does not exist.
            statusFlow = `→ ${inProgressCount} ${inProgressCount === 1 ? 'expense is' : 'expenses are'} with the next approver`;
        } else if (hasApproved || hasRejected) {
            const parts = [];
            if (hasApproved) parts.push(`${d.approvedCount} approved`);
            if (hasRejected) parts.push(`${d.rejectedCount} rejected`);
            statusFlow = `✓ Finished • ${parts.join(', ')}`;
        }

        return {
            title: d.submissionId ? `Submission ${d.submissionId}` : 'Expense Claim',
            facts: facts.filter(Boolean),
            chips,
            statusFlow,
            value: d.totalAmount != null ? money(shownAmount) : null,
        };
    }

    if (type === 'requisition') {
        // The API already returns the band, the target start date and the reference —
        // none of it reached the approver, who was deciding a headcount request from a
        // title and a number. Department/designation/branch come back as IDs, so they
        // are deliberately NOT shown: an id helps nobody, and resolving three lookups
        // per card to render three names is not worth it here. Audit L3.
        const band = d.minCtc != null || d.maxCtc != null
            ? [d.minCtc, d.maxCtc].filter((v: any) => v != null)
                .map((v: any) => formatCurrency(Number(v), d.currency)).join(' – ')
            : null;
        const filled = d.filledCount != null && d.headcount
            ? `${d.filledCount} of ${d.headcount} filled`
            : null;
        return {
            title: d.title || 'Requisition',
            facts: [
                d.headcount ? `${d.headcount} position${d.headcount === 1 ? '' : 's'}` : null,
                d.targetStartDate ? `Target ${formatDate(d.targetStartDate)}` : null,
            ].filter(Boolean) as string[],
            value: band ? `${band} per year` : null,
            rows: [
                d.prefix ? { label: 'Reference', value: String(d.prefix) } : null,
                d.headcount ? { label: 'Headcount', value: String(d.headcount) } : null,
                filled ? { label: 'Progress', value: filled } : null,
                d.targetStartDate ? { label: 'Target start', value: formatDate(d.targetStartDate) } : null,
            ].filter(Boolean) as Array<{ label: string; value: string }>,
            note: d.jobDescription,
            noteLabel: 'Job description',
        };
    }

    if (type === 'offer') {
        return {
            title: d.candidateName ? `Offer - ${d.candidateName}` : 'Offer',
            facts: [d.proposedJoiningDate ? `Joins ${formatDate(d.proposedJoiningDate)}` : null].filter(Boolean) as string[],
            // In the offer's own currency, resolved by the API — the one its letter prints.
            value: d.offeredCtc != null ? `${formatCurrency(Number(d.offeredCtc), d.currency)} per year` : null,
            rows: [
                d.prefix ? { label: 'Reference', value: String(d.prefix) } : null,
                d.applicationRef ? { label: 'Application', value: String(d.applicationRef) } : null,
                d.proposedJoiningDate ? { label: 'Proposed joining', value: formatDate(d.proposedJoiningDate) } : null,
            ].filter(Boolean) as Array<{ label: string; value: string }>,
            // The letter is the document being approved, and it was returned by the API
            // and shown nowhere. Audit L3.
            link: d.offerLetterUrl ? { label: 'Offer Letter', url: String(d.offerLetterUrl) } : undefined,
        };
    }

    return {
        title: d.subType || getApprovalDomain(type)?.label || 'Request',
        facts: [range(d.dateFrom, d.dateTo)].filter(Boolean) as string[],
        note: d.reason || d.description,
    };
};
