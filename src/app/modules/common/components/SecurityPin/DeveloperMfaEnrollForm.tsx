import { useCallback, useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';

import { MfaEnrollScreen, MfaRecoveryCodes } from '@/ds/patterns/mfa-enroll';
import { Alert, AlertDescription } from '@/ds/ui/alert';
import { Button } from '@/ds/ui/button';
import { Spinner } from '@/ds/ui/spinner';
import { lockError, securityPinApi, type MfaEnrollStart } from '@services/securityPin';

type Phase = 'loading' | 'setup' | 'code2' | 'recovery' | 'error';

/**
 * System PIN MFA enrolment. The screen is Patterns/Authenticator Enrolment, shared with platform MFA.
 */
export function DeveloperMfaEnrollForm({
    onComplete,
    onCancel,
}: {
    onComplete: () => void;
    onCancel?: () => void;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [enroll, setEnroll] = useState<MfaEnrollStart | null>(null);
    const [phase, setPhase] = useState<Phase>('loading');
    const [code1, setCode1] = useState('');
    const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
    const submitting = useRef(false);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            setBusy(true); setError(null); setPhase('loading');
            try {
                const started = await securityPinApi.mfaEnrollStart();
                if (!cancelled) {
                    setEnroll(started);
                    setPhase('setup');
                }
            } catch (e) {
                if (!cancelled) {
                    setError(lockError(e).message);
                    setPhase('error');
                }
            } finally {
                if (!cancelled) setBusy(false);
            }
        })();
        return () => { cancelled = true; };
    }, []);

    const submitFirst = useCallback(async (digits: string) => {
        if (submitting.current || digits.length !== 6) return;
        submitting.current = true;
        setBusy(true); setError(null);
        try {
            await securityPinApi.mfaEnrollConfirmFirst(digits);
            setCode1(digits);
            setPhase('code2');
        } catch (e) {
            setError(lockError(e).message);
        } finally {
            setBusy(false);
            submitting.current = false;
        }
    }, []);

    const submitNext = useCallback(async (digits: string) => {
        if (submitting.current || digits.length !== 6) return;
        if (digits === code1) {
            setError('Wait for your authenticator to show a new code, then enter that one.');
            return;
        }
        submitting.current = true;
        setBusy(true); setError(null);
        try {
            const r = await securityPinApi.mfaEnrollConfirmNext(digits);
            setRecoveryCodes(r.recoveryCodes);
            setEnroll(null);
            setPhase('recovery');
        } catch (e) {
            setError(lockError(e).message);
            setCode1('');
            setPhase('setup');
        } finally {
            setBusy(false);
            submitting.current = false;
        }
    }, [code1]);

    if (phase === 'recovery' && recoveryCodes) {
        return (
            <MfaRecoveryCodes
                codes={recoveryCodes}
                documentTitle="WiseTech — System PIN MFA recovery codes"
                fileNamePrefix="wisetech-system-pin-mfa-recovery-codes"
                continueLabel="I have saved them"
                onContinue={onComplete}
            />
        );
    }

    if (phase === 'loading' || phase === 'error' || !enroll) {
        return (
            <div className="mx-auto grid w-full max-w-[440px] gap-3">
                {error ? (
                    <Alert variant="danger" role="alert">
                        <Info aria-hidden />
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                ) : (
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                        {busy ? <Spinner aria-hidden /> : null}
                        {busy ? 'Preparing QR code…' : 'Starting…'}
                    </p>
                )}
                {error && onCancel ? (
                    <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
                ) : null}
            </div>
        );
    }

    return (
        <div className="grid gap-3">
            {error ? (
                <Alert variant="danger" role="alert">
                    <Info aria-hidden />
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            ) : null}
            <MfaEnrollScreen
                stage={phase === 'code2' ? 'next' : 'setup'}
                qrDataUrl={enroll.qrDataUrl}
                manualSecret={enroll.manualSecret}
                busy={busy}
                acceptedCode={phase === 'code2' ? code1 : undefined}
                onVerify={phase === 'code2' ? submitNext : submitFirst}
                onBack={phase === 'code2' ? () => {
                    setCode1('');
                    setError(null);
                    setPhase('setup');
                } : undefined}
                onCancel={onCancel}
            />
        </div>
    );
}

export default DeveloperMfaEnrollForm;
