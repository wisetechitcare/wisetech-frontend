import { Badge } from '@/ds/ui/badge';

import { cn } from '@/ds/lib/utils';
import { toneStyle, type Tone } from '@/ds/lib/tone';
import { formatMoney } from '../utils/reimbursementFormat';
import { BATCH_STATUS_TONE, type BatchSummaryView } from './BatchWorkflowPanel';

/** One person, what they owe, and what it is worth. */
export interface WaitOwner {
  /** What is being waited for, in the same words the request rows use. */
  reason: string;
  who: string;
  /** Where in the chain that person sits, when the reader needs it to place them. */
  detail: string | null;
  tone: Tone;
  count: number;
  amount: number;
}

interface StatusSummaryBarProps {
  summary: BatchSummaryView;
  processingStatus: string;
  /** Every outstanding wait, one row each — see `waits` in BatchDetailModal. */
  waits: WaitOwner[];
  actionableCount: number;
  /** What that decision is worth — the slice of the batch total that is actually yours. */
  actionableAmount: number;
}

interface StateCount {
  count: number;
  label: string;
  amount: number;
  tone: Tone;
}

const requests = (count: number): string => `${count} request${count === 1 ? '' : 's'}`;

/**
 * The submission's header: its status and total, then only what that does not already say.
 *
 * Each fact appears once. The per-state breakdown shows only when the submission is mixed (one
 * state covering every request is the total again), the waits only name people other than you,
 * and "awaiting your decision" drops its money when it is the whole submission.
 */
export function StatusSummaryBar({ summary, processingStatus, waits, actionableCount, actionableAmount }: StatusSummaryBarProps) {
  const status = BATCH_STATUS_TONE[processingStatus] ?? BATCH_STATUS_TONE.PENDING;
  // `pending` counts every undecided line and `inProgress` the ones already past a level, so the
  // part already with the next approver is split out rather than counted twice.
  const awaitingLevel = Math.max(0, summary.pending - summary.inProgress);
  const awaitingAmount = Math.max(0, summary.pendingAmount - summary.inProgressAmount);
  const states: StateCount[] = [
    { count: summary.queried, label: 'query', amount: summary.queriedAmount, tone: 'cyan' as Tone },
    { count: awaitingLevel, label: 'pending', amount: awaitingAmount, tone: 'warning' as Tone },
    { count: summary.inProgress, label: 'with next approver', amount: summary.inProgressAmount, tone: 'neutral' as Tone },
    { count: summary.approved, label: 'approved', amount: summary.approvedAmount, tone: 'success' as Tone },
    { count: summary.rejected, label: 'rejected', amount: summary.rejectedAmount, tone: 'danger' as Tone },
  ].filter((s) => s.count > 0);
  const isMixed = states.length > 1 || (states.length === 1 && states[0].count !== summary.totalRequests);
  const isAllYours = actionableCount > 0 && actionableCount === summary.totalRequests;

  return (
    <section aria-label="Submission status" className="flex min-w-0 flex-col gap-2 border-b border-border pb-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Badge variant={status.tone} dot>{status.label}</Badge>
        <span className="tabular text-sm font-semibold">{requests(summary.totalRequests)} · {formatMoney(summary.totalAmount)}</span>
        {summary.resubmitted > 0 && <Badge variant="purple">{summary.resubmitted} resubmitted</Badge>}
        {actionableCount > 0 && (
          <Badge variant="warning" className="tabular ms-auto">
            {isAllYours ? 'All awaiting your decision' : `${actionableCount} awaiting your decision · ${formatMoney(actionableAmount)}`}
          </Badge>
        )}
      </div>

      {isMixed && (
        <ul data-slot="batch-counts" className="m-0 flex list-none flex-wrap items-center gap-x-3 gap-y-1 p-0 text-sm">
          {states.map((s, i) => (
            <li data-slot="batch-count" key={s.label} style={toneStyle(s.tone)} className={cn('tabular flex items-center gap-1.5', i > 0 && 'border-l border-border pl-3')}>
              <span aria-hidden className="size-2 shrink-0 rounded-full bg-(--tone)" />
              {s.count} {s.label} · {formatMoney(s.amount)}
            </li>
          ))}
        </ul>
      )}

      {/* One line per outstanding wait, read left to right as the sentence it is: what is waited
          for, how much of it, who owes it. Your own decisions are the badge above, not a row here. */}
      {waits.length > 0 && (
        <ul data-slot="batch-waits" className="m-0 flex min-w-0 list-none flex-col gap-1.5 p-0 text-xs">
          {waits.map((w) => (
            <li data-slot="batch-wait" key={`${w.reason}·${w.who}·${w.detail ?? ''}`} className="flex min-w-0 items-center gap-2">
              <Badge variant={w.tone} className="uppercase tracking-wide">{w.reason}</Badge>
              <span className="tabular shrink-0 font-semibold">{w.count} · {formatMoney(w.amount)}</span>
              <span aria-hidden className="shrink-0 text-muted-foreground">→</span>
              <span className="min-w-0 truncate font-semibold">{w.who}</span>
              {w.detail && <span className="shrink-0 text-muted-foreground">{w.detail}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
