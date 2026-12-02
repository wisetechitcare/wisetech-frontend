import { useEffect, useState } from 'react';
import { securityPinApi, SECURITY_AREAS, type SecurityArea } from '@services/securityPin';
import { securityPinBus } from '@utils/securityPinBus';
import { Alert, AlertDescription, AlertTitle } from '@/ds/ui/alert';
import { Button } from '@/ds/ui/button';
import { useSecurityPin } from './useSecurityPin';

function areasLabel(areas: SecurityArea[] | undefined): string {
    if (!areas?.length) return 'selected areas';
    if (areas.length === 1) return SECURITY_AREAS[areas[0]] ?? areas[0];
    return `${areas.length} areas`;
}

/** Persistent indicator while a developer support grant is active on this session. */
export function SupportSessionBanner() {
    const { supportGrant: grant } = useSecurityPin();
    const [left, setLeft] = useState('');

    useEffect(() => {
        let alive = true;
        const load = () => {
            securityPinApi.supportStatus()
                .then((s) => {
                    if (!alive) return;
                    securityPinBus.setSupportGrant(s.activeGrant);
                })
                .catch(() => {
                    if (alive) securityPinBus.clearSupportGrant();
                });
        };
        load();
        const t = setInterval(load, 30_000);
        return () => { alive = false; clearInterval(t); };
    }, []);

    useEffect(() => {
        if (!grant) return;
        const tick = () => {
            const ms = new Date(grant.expiresAt).getTime() - Date.now();
            if (ms <= 0) {
                setLeft('expired');
                securityPinBus.clearSupportGrant();
                return;
            }
            const m = Math.floor(ms / 60_000);
            const s = Math.floor((ms % 60_000) / 1000);
            setLeft(`${m}:${String(s).padStart(2, '0')}`);
        };
        tick();
        const t = setInterval(tick, 1000);
        return () => clearInterval(t);
    }, [grant]);

    if (!grant) return null;

    return (
        <Alert variant="warning" role="status" className="mx-4 mt-3 sm:mx-6 lg:mx-10">
            <AlertTitle>Support session — {grant.targetName || grant.targetEmployeeId}</AlertTitle>
            <AlertDescription>
                Viewing their screen (read-only) · {areasLabel(grant.areas)} · {left === 'expired' ? 'expired' : `${left} left`}
            </AlertDescription>
            <Button
                type="button"
                size="sm"
                className="mt-2"
                onClick={async () => {
                    await securityPinApi.supportRevoke(grant.id).catch(() => undefined);
                    securityPinBus.clearSupportGrant();
                    await securityPinApi.lock().catch(() => undefined);
                    securityPinBus.markLocked();
                }}
            >
                End session
            </Button>
        </Alert>
    );
}

export default SupportSessionBanner;
