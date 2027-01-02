import { ArrowRight, TrendingDown, TrendingUp } from 'lucide-react';
import { Badge } from '@/ds/ui/badge';
import { cn } from '@/ds/lib/utils';

/** "₹2,16,000 / year" as a big figure with its unit quieter beside it. */
function Figure({ rate, className }: { rate: string; className?: string }) {
    const at = rate.lastIndexOf(' / ');
    const [amount, unit] = at < 0 ? [rate, ''] : [rate.slice(0, at), rate.slice(at + 3)];
    return (
        <span className={cn('tabular font-semibold', className)}>
            {amount}
            {unit && <span className="ml-1 text-sm font-medium text-muted-foreground">/ {unit}</span>}
        </span>
    );
}

export interface PayComparisonProps {
    /** The pay in force today; null when the employee has no revision yet. */
    current: { rate: string; detail?: string } | null;
    /** The figure being entered; null until it is a valid amount. */
    next: { rate: string } | null;
    /** New minus current, in one unit; null when the two cannot be compared (hourly or daily need working time). */
    delta?: number | null;
    /** The formatted size of the change, without a sign. */
    deltaText?: string;
    percent?: number | null;
    /** Shown under the card, e.g. when the month picked already has a different scheduled pay. */
    note?: string | null;
}

/**
 * Current pay and the pay being entered, side by side in the increment dialog: the answer to "what are they paid
 * now, and what does this change?" in one place that never moves. The right side is a dashed placeholder until a
 * figure is typed, then turns green (increase) or red (reduction) with the difference underneath.
 */
export function PayComparison({ current, next, delta = null, deltaText, percent = null, note }: PayComparisonProps) {
    const up = (delta ?? 0) >= 0;
    const compared = next && delta != null && !!deltaText;
    return (
        <section aria-label="Pay change" className="space-y-2">
            <div className="grid items-stretch gap-2 sm:grid-cols-[1fr_auto_1fr]">
                <div className="rounded-2xl border border-border bg-muted/50 p-3.5">
                    <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Current</p>
                    {current ? (
                        <>
                            <p className="mt-1 leading-tight"><Figure rate={current.rate} className="text-xl" /></p>
                            {current.detail && <p className="mt-0.5 text-xs text-muted-foreground tabular">{current.detail}</p>}
                        </>
                    ) : (
                        <p className="mt-1 text-sm text-muted-foreground">No salary on record yet.</p>
                    )}
                </div>

                <ArrowRight className="hidden size-5 self-center text-muted-foreground sm:block" aria-hidden />

                <div
                    className={cn(
                        'rounded-2xl border p-3.5 transition-colors motion-reduce:transition-none',
                        !next && 'border-dashed border-border',
                        next && compared && up && 'border-transparent bg-success-soft',
                        next && compared && !up && 'border-transparent bg-destructive-soft',
                        next && !compared && 'border-border bg-muted/50',
                    )}
                >
                    <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">New</p>
                    {next ? (
                        <>
                            <p className="mt-1 leading-tight"><Figure rate={next.rate} className="text-xl" /></p>
                            {compared && (
                                <Badge className="mt-1.5" variant={up ? 'success' : 'danger'}>
                                    {up ? <TrendingUp aria-hidden /> : <TrendingDown aria-hidden />}
                                    {up ? 'Increment' : 'Reduction'} {up ? '+' : '-'}{deltaText}
                                    {percent != null && ` (${up ? '+' : ''}${percent}%)`}
                                </Badge>
                            )}
                        </>
                    ) : (
                        <p className="mt-1 text-sm text-muted-foreground">Enter the new pay below.</p>
                    )}
                </div>
            </div>
            {note && <p className="text-xs text-muted-foreground">{note}</p>}
        </section>
    );
}
