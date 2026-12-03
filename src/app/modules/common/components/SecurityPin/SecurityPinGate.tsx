import { useEffect, useState, type ReactNode } from 'react';
import { securityPinBus, supportCoversArea } from '@utils/securityPinBus';
import type { SecurityArea } from '@services/securityPin';
import { useSecurityPin } from './useSecurityPin';
import { SecurityPinPanel } from './SecurityPinPanel';

/**
 * Wraps one protected TAB's body: renders it only while that tab is open for this person,
 * otherwise the lock screen in its place. Put it around each tab's BODY, not the page, so the tab
 * bar stays and the person can see where they are.
 *
 * `area` is the tab (e.g. 'finance.salary/employee-payrolls'). Its own setting (Roles & Permissions
 * → Advanced → PIN, per role / employee) decides: No PIN → always open; otherwise open only while
 * THIS tab is unlocked and not idle past its own auto-lock time. Unlocking another tab does not
 * open this one.
 *
 * Active System PIN Support Access also opens employee-scoped tabs (not My Salary / My Increment)
 * for the grant duration — without a PIN unlock cookie.
 */
export function SecurityPinGate({ area, children }: { area: SecurityArea; children: ReactNode }) {
    const snap = useSecurityPin();
    const [, setTick] = useState(0);

    useEffect(() => {
        const unregister = securityPinBus.registerGate(area);
        securityPinBus.setActiveArea(area);
        return () => {
            unregister();
            if (securityPinBus.getSnapshot().activeArea === area) securityPinBus.setActiveArea(null);
        };
    }, [area]);

    const policy = snap.areas[area];
    const supportOpen = !!securityPinBus.getSupportGrant() && supportCoversArea(area);
    const pinOpen = !!snap.unlockedAreas[area];
    const areaOpen = securityPinBus.isAreaUnlocked(area);
    useEffect(() => {
        if (!policy?.required || !areaOpen) return;
        const t = window.setInterval(() => setTick((n) => n + 1), 10_000);
        return () => window.clearInterval(t);
    }, [policy?.required, areaOpen, snap.supportGrant?.expiresAt]);

    // Kill-switch / all tabs No PIN — never show unlock or "Set Up Security PIN".
    if (!snap.required) return <>{children}</>;

    const activityAt = snap.lastActivityByArea[area] ?? snap.unlockedAreas[area]?.unlockedAt ?? 0;
    const idleMs = Date.now() - activityAt;
    const pinStillFresh = pinOpen && idleMs <= (policy?.lockMinutes ?? 15) * 60_000;
    const open = !!policy && (
        !policy.required
        || supportOpen
        || pinStillFresh
    );
    if (open) return <>{children}</>;

    return (
        <div className="box-border grid w-full min-w-0 max-w-full place-items-center overflow-x-hidden px-3 py-4 content-center min-h-[52vh] sm:px-4 md:min-h-[64vh] md:py-10">
            <div className="w-full min-w-0 max-w-md">
                <SecurityPinPanel area={area} />
            </div>
        </div>
    );
}

export default SecurityPinGate;
