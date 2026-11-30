import { useRef } from 'react';
import { KTIcon } from '@metronic/helpers';
import { WtButton, WtTooltip } from '@app/modules/common/components/ui';
import { securityPinApi } from '@services/securityPin';
import { securityPinBus } from '@utils/securityPinBus';
import { useSecurityPin } from './useSecurityPin';
import { Button } from '@/ds/ui/button';

/**
 * "Lock" — for stepping away from the desk. Locks the tab you are on (and only that tab).
 * Other unlocked tabs stay open until their own timer or a lock there.
 *
 * During an active support session, Lock ends the support grant (PIN lock alone would leave
 * the gate open via the grant and look broken).
 *
 *   variant="bar"   white on the navy tab bar (MaterialHeaderTab `headerAction`), same grammar as
 *                   `SensitiveDataHeaderToggle` beside it; label hidden on phones.
 *   variant="light" a quiet inverted button for a light page header (`ListHeader` actions).
 *
 * The `!` utilities: Metronic's unlayered button rules outrank Tailwind's layer (kit README).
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

    if (variant === 'light') {
        return (
            <WtTooltip title={title}>
                <WtButton size="small" inverted onClick={lock} startIcon={<KTIcon iconName="lock-2" className="fs-4" />}>
                    {label}
                </WtButton>
            </WtTooltip>
        );
    }

    // Bar variant: a translucent white-on-navy control, the SAME grammar as the
    // SensitiveDataHeaderToggle (eye) beside it, so the two read as a pair on the navy tab bar.
    // It used the kit's `inverted` variant (a solid WHITE pill), on which the forced-white lock
    // glyph was white-on-white and vanished — leaving a bare "Lock" word that looked broken.
    // Rendered through the kit Button (ADR-001 / audit:buttons) with the navy-bar look applied as
    // overrides; the `ghost` base is transparent, so only bg/ink/shape need setting.
    return (
        <WtTooltip title={title}>
            <Button
                variant="ghost"
                size="sm"
                type="button"
                onClick={lock}
                aria-label={title}
                className="h-[34px]! shrink-0 gap-2 rounded-lg! px-3.5 text-[13px] font-semibold text-white! bg-white/10! shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.28)]! hover:bg-white/20! hover:text-white! active:bg-white/25! focus-visible:outline-white/70! max-sm:size-9! max-sm:px-0! max-sm:rounded-[10px]!"
            >
                <KTIcon iconName="lock-2" className="fs-4 text-white" />
                <span className="max-sm:sr-only">{label}</span>
            </Button>
        </WtTooltip>
    );
}

export default SecurityPinLockButton;
