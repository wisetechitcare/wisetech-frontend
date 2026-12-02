import { useRef } from 'react';
import { Lock } from 'lucide-react';
import { securityPinApi } from '@services/securityPin';
import { securityPinBus } from '@utils/securityPinBus';
import { Button, onBrandBarButtonClass } from '@/ds/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ds/ui/tooltip';
import { useSecurityPin } from './useSecurityPin';

/**
 * "Lock" — for stepping away from the desk. Locks the tab you are on (and only that tab).
 * Other unlocked tabs stay open until their own timer or a lock there.
 *
 * During an active support session, Lock ends the support grant (PIN lock alone would leave
 * the gate open via the grant and look broken).
 *
 *   variant="bar"   frosted white on the navy tab bar (MaterialHeaderTab `headerAction`), the same
 *                   quiet cell as `SensitiveDataHeaderToggle` beside it. A solid white pill read as
 *                   the page's main action. Label hidden on phones.
 *   variant="light" an outline button for a light page header (`ListHeader` actions).
 */
export function SecurityPinLockButton({ variant = 'bar' }: { variant?: 'bar' | 'light' }) {
    const { required, activeArea } = useSecurityPin();
    const locking = useRef(false);
    const openHere = securityPinBus.isAreaUnlocked(activeArea);
    if (!openHere || !required) return null;

    const inSupport = !!securityPinBus.getSupportGrant();
    /**
     * Wait for the server before locking here. Locking locally first mounts the lock screen, which
     * asks the server for its status; if the server has not finished locking yet it still answers
     * "unlocked" and the page reopens — which is why a second tap was needed.
     */
    const lock = async () => {
        if (locking.current) return;
        locking.current = true;
        const area = securityPinBus.getSnapshot().activeArea;
        const grant = securityPinBus.getSupportGrant();
        try {
            await Promise.all([
                grant ? securityPinApi.supportRevoke(grant.id).catch(() => undefined) : undefined,
                securityPinApi.lock(area).catch(() => undefined),
            ]);
        } finally {
            if (grant) securityPinBus.clearSupportGrant();
            securityPinBus.markAreaLocked(area);
            locking.current = false;
        }
    };

    const title = inSupport ? 'End support session and lock' : 'Lock this page now';
    const label = inSupport ? 'End support' : 'Lock';

    return (
        <Tooltip>
            <TooltipTrigger
                render={
                    <Button
                        type="button"
                        variant={variant === 'bar' ? 'tinted' : 'outline'}
                        size="sm"
                        className={variant === 'bar' ? onBrandBarButtonClass : 'shrink-0'}
                        onClick={lock}
                        aria-label={title}
                    />
                }
            >
                <Lock />
                <span className={variant === 'bar' ? 'max-sm:sr-only' : undefined}>{label}</span>
            </TooltipTrigger>
            <TooltipContent>{title}</TooltipContent>
        </Tooltip>
    );
}

export default SecurityPinLockButton;
