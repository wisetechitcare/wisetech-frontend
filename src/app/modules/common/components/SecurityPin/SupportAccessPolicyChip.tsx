import { lazy, Suspense, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { shortLockTime } from '@services/securityPin';
import { Button } from '@/ds/ui/button';
import { FormDialog } from '@/ds/patterns/form-dialog';
import { Skeleton } from '@/ds/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ds/ui/tooltip';
import { useSupportAccessPolicy } from './useSupportAccessPolicy';
import type { SecurityPinSubject } from './useSecurityPinPolicy';

const SupportAccessPolicyControl = lazy(() =>
    import('./SupportAccessPolicyControl').then((m) => ({ default: m.SupportAccessPolicyControl })),
);

/**
 * Chip on the System PIN MFA access-tree row — opens duration / approval / approver-role settings.
 */
export function SupportAccessPolicyChip({
    subject,
    compact,
}: {
    subject: SecurityPinSubject;
    compact?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const { data } = useSupportAccessPolicy(subject);

    const policy = !data ? null
        : data.kind === 'role' ? (data.role.policy ?? data.role.default)
        : data.employee.policy;

    const label = !policy ? 'Support'
        : `Support · ${shortLockTime(policy.durationMinutes)}`;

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
                            aria-label={`System PIN Support Access: ${label}`}
                            className="h-7 gap-1 border-info/40 bg-info-soft px-2 text-xs font-semibold text-info-foreground hover:bg-info-soft"
                        />
                    }
                >
                    <ShieldCheck />
                    {!compact && label}
                </TooltipTrigger>
                <TooltipContent>Support session rule</TooltipContent>
            </Tooltip>
            <FormDialog
                open={open}
                onOpenChange={setOpen}
                title="Support Access"
                description="How developer PIN help sessions work."
                icon={<ShieldCheck />}
                size="default"
            >
                {open && (
                    <Suspense fallback={<Skeleton className="h-24 w-full" />}>
                        <SupportAccessPolicyControl subject={subject} />
                    </Suspense>
                )}
            </FormDialog>
        </>
    );
}

export default SupportAccessPolicyChip;
