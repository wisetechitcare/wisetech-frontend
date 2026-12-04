import { useState } from 'react';
import { Lock } from 'lucide-react';
import { formatLockTime, shortLockTime, SECURITY_AREAS, type PinPolicy, type SecurityArea } from '@services/securityPin';
import { Button } from '@/ds/ui/button';
import { FormDialog } from '@/ds/patterns/form-dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ds/ui/tooltip';
import { cn } from '@/ds/lib/utils';
import { SecurityPinAreaControl } from './SecurityPinAreaControl';
import { policyLock, useSecurityPinPolicy, type SecurityPinSubject } from './useSecurityPinPolicy';

/**
 * Access-tree rows that carry a security PIN, and which protected tabs ("areas") each one covers.
 * The row shows ONE chip; clicking it opens one dialog with every one of its tabs' PIN timings.
 * Salary and Increment list their tabs; Roles & Permissions has just itself.
 */
export const SECURITY_PIN_ROW_AREAS: Record<string, SecurityArea[]> = {
    'finance.salary': ['finance.salary/my-salary', 'finance.salary/employee-payrolls', 'finance.salary/configure'],
    'finance.increment': ['finance.increment/my-increment', 'finance.increment/employee-increment'],
    'app.roles-permissions': ['app.roles-permissions'],
    'settings.developerMfa': ['settings.developerMfa'],
};

const describe = (p: PinPolicy) => (p.mode === 'off' ? 'No PIN' : formatLockTime(p.lockMinutes));

/**
 * "PIN · 15 min" / "No PIN" beside a protected row; clicking opens that row's PIN settings. When a
 * row's tabs differ the chip says "PIN · mixed" and the dialog shows each.
 */
export function SecurityPinRowChip({ subject, label: rowLabel, areas, compact }: { subject: SecurityPinSubject; label: string; areas: SecurityArea[]; compact?: boolean }) {
    const [open, setOpen] = useState(false);
    const { data } = useSecurityPinPolicy(subject);

    const policyOf = (area: SecurityArea): PinPolicy | null => !data ? null
        : data.kind === 'role' ? (data.role.areas[area] ?? data.role.default)
        : data.employee.areas[area]?.policy ?? null;
    const policies = areas.map(policyOf);
    const loaded = policies.every((p): p is PinPolicy => !!p);
    const allOff = loaded && (policies as PinPolicy[]).every((p) => p.mode === 'off');
    const key = (p: PinPolicy) => (p.mode === 'off' ? 'off' : String(p.lockMinutes));
    const uniform = loaded && new Set((policies as PinPolicy[]).map(key)).size === 1;
    const first = loaded ? (policies[0] as PinPolicy) : null;

    // Amber when anything is unprotected, so a No PIN tab is never hidden behind a "mixed" chip.
    const anyOff = loaded && (policies as PinPolicy[]).some((p) => p.mode === 'off');
    const label = !loaded ? 'PIN'
        : allOff ? 'No PIN'
        : uniform ? `PIN · ${shortLockTime(first!.lockMinutes)}`
        : 'PIN · mixed';
    // Why the caller cannot change it (said ONCE in the dialog header, not under every field).
    const lock = !data ? null : policyLock(data.kind === 'role' ? data.role : data.employee);
    const action = lock ? 'Click to view.' : 'Click to change.';
    const tip = !loaded ? `Security PIN for ${rowLabel} — loading. ${action}`
        : `Security PIN for ${rowLabel} — ${areas.map((a, i) => `${SECURITY_AREAS[a]}: ${describe(policies[i] as PinPolicy)}`).join('; ')}. ${action}`;

    return (
        <>
            <Tooltip>
                <TooltipTrigger
                    render={
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={(e) => { e.stopPropagation(); setOpen(true); }}
                            aria-label={`Security PIN: ${rowLabel} — ${label}`}
                            className={cn(
                                'h-7 gap-1 px-2 text-xs font-semibold',
                                anyOff
                                    ? 'border-warning/40 bg-warning-soft text-warning-foreground hover:bg-warning-soft'
                                    : 'border-primary/30 bg-primary/10 text-primary hover:bg-primary/15',
                            )}
                        />
                    }
                >
                    <Lock />
                    {!compact && label}
                </TooltipTrigger>
                <TooltipContent>{tip}</TooltipContent>
            </Tooltip>
            <FormDialog
                open={open}
                onOpenChange={setOpen}
                title={`${rowLabel} PIN`}
                description={lock ?? 'Whether a PIN is asked, and how long it stays unlocked.'}
                icon={<Lock />}
                size="sm"
            >
                <div className="flex flex-col gap-4">
                    {areas.map((area) => (
                        <SecurityPinAreaControl key={area} subject={subject} area={area} label={SECURITY_AREAS[area]} hideLockReason={!!lock} />
                    ))}
                </div>
            </FormDialog>
        </>
    );
}

export default SecurityPinRowChip;
