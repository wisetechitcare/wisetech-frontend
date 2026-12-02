import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useSelector } from 'react-redux';
import { Info, Lock, LockOpen, Mail } from 'lucide-react';
import { RootState } from '@redux/store';
import { securityPinApi, lockError, shortLockTime, SECURITY_AREAS, type SecurityArea, type SecurityPinStatus } from '@services/securityPin';
import { securityPinBus } from '@utils/securityPinBus';
import { SupportAccessPanel } from './SupportAccessPanel';
import OtpField, { OtpLength } from '@/components/form/otp-field/OtpField';
import { BrandHeader } from '@/ds/patterns/brand-header';
import { Alert, AlertDescription } from '@/ds/ui/alert';
import { Button } from '@/ds/ui/button';
import { Skeleton } from '@/ds/ui/skeleton';

/**
 * Security PIN flow ("Salary Unlock & PIN Reset"):
 *   Unlock Screen       — Lock icon · 6 masked PIN slots · "Unlock <Area>" · "Forgot PIN?"
 *   Request PIN Reset   — Lock icon · masked email chip · "Send Code to Email" · "Back to Unlock"
 *   Then a 3-step reset/setup:
 *     1 / 3  Check Your Email  — Mail icon · green header · unmasked OTP
 *     2 / 3  Choose New PIN    — Lock icon · blue header · masked PIN
 *     3 / 3  Confirm New PIN   — Lock icon · blue header · masked PIN
 */

type View =
    | { kind: 'loading' }
    | { kind: 'unlock' }
    | { kind: 'support' }
    | { kind: 'lockedOut'; until: number }
    | { kind: 'setup'; reset: boolean; step: 'intro' | 'code' | 'pin' | 'confirm' };

export interface SecurityPinPanelProps {
    onUnlocked?: () => void;
    onCancel?: () => void;
    area?: SecurityArea | null;
}

const mmss = (ms: number) => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const boxesFor = (n: number): OtpLength => (n === OtpLength.THREE ? OtpLength.THREE : OtpLength.SIX);

export function SecurityPinPanel({ onUnlocked, onCancel, area }: SecurityPinPanelProps) {
    const firstName = useSelector((s: RootState) => s.auth.currentUser.firstName);

    const [status, setStatus] = useState<SecurityPinStatus | null>(null);
    const [view, setView] = useState<View>({ kind: 'loading' });
    const [pin, setPin] = useState('');
    const [code, setCode] = useState('');
    const [newPin, setNewPin] = useState('');
    const [confirm, setConfirm] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [sentTo, setSentTo] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [shake, setShake] = useState(0);
    const [opening, setOpening] = useState(false);
    const [resendAt, setResendAt] = useState(0);
    const [now, setNow] = useState(Date.now());
    const [supportEligible, setSupportEligible] = useState(false);

    const length = status?.pinLength ?? 6;
    const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const counting = view.kind === 'lockedOut' || resendAt > now;
    useEffect(() => {
        if (!counting) return;
        const t = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(t);
    }, [counting]);

    const finish = useCallback((unlockedUntil: string | null, lockMinutes?: number) => {
        setOpening(true);
        window.setTimeout(() => {
            if (area) securityPinBus.markAreaUnlocked(area, unlockedUntil, lockMinutes);
            else securityPinBus.markUnlocked(unlockedUntil, lockMinutes);
            onUnlocked?.();
        }, reduceMotion ? 0 : 420);
    }, [onUnlocked, reduceMotion, area]);

    const routeFromStatus = useCallback((s: SecurityPinStatus) => {
        setStatus(s);
        const pinOff = s.disabled === true || s.required === false;
        // Only treat the feature as on when the server explicitly says so — never default to on
        // when `required` is missing (that used to force "Set Up Security PIN" under the kill-switch).
        securityPinBus.setPolicy(pinOff ? false : s.required === true, s.ttlMinutes ?? 15, s.areas);
        if (pinOff) {
            onUnlocked?.();
            return;
        }
        const tab = area ? s.areas?.[area] : undefined;
        if (tab && !tab.required) { onUnlocked?.(); return; }
        // Only treat THIS tab as open — another tab's unlock must not skip the PIN here.
        const fresh = tab ? tab.unlocked : false;
        if (fresh) {
            if (area && tab?.unlocked) {
                securityPinBus.markAreaUnlocked(area, tab.unlockedUntil ?? s.unlockedUntil, tab.lockMinutes);
            }
            onUnlocked?.();
            return;
        }
        if (s.lockedUntil) { setView({ kind: 'lockedOut', until: new Date(s.lockedUntil).getTime() }); return; }
        setView(s.hasPin ? { kind: 'unlock' } : { kind: 'setup', reset: false, step: 'intro' });
    }, [onUnlocked, area]);

    useEffect(() => {
        let alive = true;
        securityPinApi.status()
            .then((s) => { if (alive) routeFromStatus(s); })
            .catch((e) => { if (alive) { setError(lockError(e).message); setView({ kind: 'unlock' }); } });
        securityPinApi.supportStatus()
            .then((s) => {
                if (!alive) return;
                setSupportEligible(!!s.eligible);
                securityPinBus.setSupportGrant(s.activeGrant);
                // Already in a support session covering this tab — skip the PIN screen.
                if (s.activeGrant && area && securityPinBus.isAreaUnlocked(area)) {
                    onUnlocked?.();
                }
            })
            .catch(() => { if (alive) setSupportEligible(false); });
        return () => { alive = false; };
    }, [routeFromStatus, area, onUnlocked]);

    useEffect(() => {
        if (view.kind === 'lockedOut' && now >= view.until) { setView({ kind: 'unlock' }); setError(null); }
    }, [view, now]);

    const fail = (message: string) => { setError(message); setShake((n) => n + 1); };

    const submitUnlock = async (value: string) => {
        if (busy || value.length !== length) return;
        if (!area) {
            fail('This screen does not know which tab to unlock. Open it from a protected page.');
            return;
        }
        setBusy(true); setError(null);
        try {
            const r = await securityPinApi.unlock(value, area);
            const lockMinutes = status?.areas?.[area]?.lockMinutes ?? status?.ttlMinutes;
            finish(r.unlockedUntil, lockMinutes);
        } catch (e) {
            const { message, code: c, meta } = lockError(e);
            setPin('');
            if (c === 'PIN_LOCKED_OUT' && typeof meta?.lockedUntil === 'string') {
                setView({ kind: 'lockedOut', until: new Date(meta.lockedUntil).getTime() });
                setError(null);
            } else fail(message);
        } finally { setBusy(false); }
    };

    const startSetup = (reset: boolean) => {
        setError(null); setSentTo(null); setCode(''); setNewPin(''); setConfirm('');
        setView({ kind: 'setup', reset, step: 'intro' });
    };

    const sendCode = async () => {
        if (busy) return;
        setBusy(true); setError(null);
        try {
            const r = await securityPinApi.sendCode();
            setSentTo(r.email);
            setResendAt(Date.now() + 60_000); setNow(Date.now());
            setCode('');
            if (view.kind === 'setup') setView({ ...view, step: 'code' });
        } catch (e) {
            const { message, code: c, meta } = lockError(e);
            // If a code was already sent within the last minute, advance to the OTP screen
            // so the user can enter the existing code from their inbox instead of getting stuck.
            if (c === 'CODE_RECENTLY_SENT' && view.kind === 'setup' && view.step === 'intro') {
                const retryMs = (typeof meta?.retryInSec === 'number' ? meta.retryInSec : 45) * 1000;
                if (typeof meta?.email === 'string') setSentTo(meta.email);
                setResendAt(Date.now() + retryMs); setNow(Date.now());
                setCode('');
                setView({ ...view, step: 'code' });
            } else {
                setError(message);
            }
        } finally { setBusy(false); }
    };

    const goToPinStep = () => {
        setNewPin('');
        setConfirm('');
        setError(null);
        window.setTimeout(() => {
            setView((v) => (v.kind === 'setup' ? { ...v, step: 'pin' } : v));
        }, 50);
    };

    const goToConfirmStep = () => {
        setConfirm('');
        setError(null);
        window.setTimeout(() => {
            setView((v) => (v.kind === 'setup' ? { ...v, step: 'confirm' } : v));
        }, 50);
    };

    const savePin = async (confirmValue: string) => {
        if (view.kind !== 'setup' || busy) return;
        if (confirmValue !== newPin) {
            setConfirm(''); fail("The two PINs don't match. Enter it again.");
            return;
        }
        setBusy(true); setError(null);
        try {
            const r = await securityPinApi.setPin(code, newPin, area);
            const lockMinutes = (area && status?.areas?.[area]?.lockMinutes) || status?.ttlMinutes;
            finish(r.unlockedUntil, lockMinutes);
        } catch (e) {
            const { message, code: c } = lockError(e);
            if (c === 'PIN_WEAK') { setNewPin(''); setConfirm(''); setView({ ...view, step: 'pin' }); fail(message); }
            else if (c === 'CODE_WRONG' || c === 'CODE_EXPIRED') { setCode(''); setNewPin(''); setConfirm(''); setView({ ...view, step: 'code' }); fail(message); }
            else fail(message);
        } finally { setBusy(false); }
    };

    const cancelAfterCode = () => {
        setError(null); setSentTo(null); setCode(''); setNewPin(''); setConfirm('');
        if (status?.hasPin) setView({ kind: 'unlock' });
        else if (onCancel) onCancel();
        else setView({ kind: 'setup', reset: false, step: 'intro' });
    };

    // ── Presentation ────────────────────────────────────────────────────────────
    const email = status?.email;
    const ttl = status?.ttlMinutes ?? 15;
    const areaStatus = area ? status?.areas?.[area] : undefined;
    const areaTitle = area ? SECURITY_AREAS[area] : 'Protected Area';
    const lockShort = shortLockTime(areaStatus?.lockMinutes ?? ttl);
    const slots = boxesFor(length);

    const isMailHeader = view.kind === 'setup' && view.step === 'code';
    let title = `${areaTitle} is Locked`;
    let stepPill: string | null = null;
    let body: ReactNode = null;

    if (view.kind === 'loading') {
        body = (
            <div className="flex w-full flex-col gap-4">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-10 w-full rounded-4xl" />
            </div>
        );
    } else if (view.kind === 'unlock') {
        // Security PIN unlock (not authenticator MFA — that is Support Access below).
        const greet = firstName?.trim() ? `${firstName.trim()}, enter` : 'Enter';
        const isMfaSettings = area === 'settings.developerMfa';
        if (isMfaSettings) title = 'Security PIN Required';
        body = (
            <div className="flex w-full flex-col gap-4">
                <Lead>
                    {isMfaSettings
                        ? `${greet} your ${length}-digit Security PIN to open MFA settings. Authenticator codes are not entered here.`
                        : `${greet} your ${length}-digit security PIN to continue.`}
                </Lead>
                {isMfaSettings && supportEligible && (
                    <Lead>
                        To view another employee&apos;s protected data with your authenticator, use System PIN Support Access below — pick them, then enter your MFA code.
                    </Lead>
                )}
                <InfoCard>
                    <OtpField
                        key={`unlock-${shake}`}
                        id="security-pin"
                        label="Security PIN"
                        length={slots}
                        value={pin}
                        masked
                        autoFocus
                        disabled={busy || opening}
                        error={!!error}
                        onChange={(v) => { setPin(v); setError(null); }}
                        onComplete={submitUnlock}
                    />
                    <Feedback error={error} />
                </InfoCard>
                <PrimaryButton
                    disabled={pin.length !== length || opening}
                    loading={busy}
                    onClick={() => submitUnlock(pin)}
                >
                    {isMfaSettings ? 'Unlock with Security PIN' : `Unlock ${areaTitle}`}
                </PrimaryButton>
                <SecondaryActions>
                    <GhostLink onClick={() => startSetup(true)}>Forgot PIN? Reset with email</GhostLink>
                    {supportEligible && (
                        <GhostLink onClick={() => { setError(null); setView({ kind: 'support' }); }}>
                            System PIN Support Access
                        </GhostLink>
                    )}
                    {onCancel && <GhostLink onClick={onCancel}>Close</GhostLink>}
                </SecondaryActions>
            </div>
        );
    } else if (view.kind === 'support') {
        title = 'System PIN Support Access';
        body = (
            <SupportAccessPanel
                sourceArea={area ?? null}
                onUnlocked={() => {
                    // Grant is already on the bus; close the lock UI without a fake PIN unlock.
                    setOpening(true);
                    window.setTimeout(() => onUnlocked?.(), reduceMotion ? 0 : 420);
                }}
                onBack={() => { setError(null); setView({ kind: 'unlock' }); }}
            />
        );
    } else if (view.kind === 'lockedOut') {
        title = 'Too Many Wrong PINs';
        body = (
            <div className="flex w-full flex-col gap-5">
                <Lead>For your safety, PIN entry is temporarily paused.</Lead>
                <Countdown value={mmss(view.until - now)} caption="until you can try again" />
                <PrimaryButton onClick={() => startSetup(true)}>Reset PIN with Email Code</PrimaryButton>
                {onCancel && (
                    <SecondaryActions>
                        <GhostLink onClick={onCancel}>Close</GhostLink>
                    </SecondaryActions>
                )}
            </div>
        );
    } else {
        const { step, reset } = view;

        if (step === 'intro') {
            title = reset ? 'Reset Security PIN' : 'Set Up Security PIN';
            body = (
                <div className="flex w-full flex-col gap-5">
                    <Lead>
                        {reset
                            ? 'We will send a 6-digit verification code to your email to confirm your identity before you choose a new PIN.'
                            : 'System PIN–protected areas (salary, increment, roles & permissions, and more) use a 6-digit PIN separate from your login password.'}
                    </Lead>
                    {email && <EmailChip email={email} />}
                    <Feedback error={error} />
                    <PrimaryButton disabled={!email} loading={busy} onClick={sendCode}>
                        {email ? 'Send Code to Email' : 'No login email on your account'}
                    </PrimaryButton>
                    <SecondaryActions>
                        {reset && status?.hasPin && (
                            <GhostLink onClick={() => { setError(null); setView({ kind: 'unlock' }); }}>
                                Back to unlock
                            </GhostLink>
                        )}
                        {onCancel && <GhostLink onClick={onCancel}>Close</GhostLink>}
                    </SecondaryActions>
                </div>
            );
        } else if (step === 'code') {
            title = 'Check Your Email';
            stepPill = '1 / 3';
            const targetEmail = sentTo || email || 'your email';
            const waiting = resendAt > now;
            body = (
                <div className="flex w-full flex-col gap-4">
                    <EmailChip email={targetEmail} />
                    <InfoCard>
                        <OtpField
                            key={`code-${shake}`}
                            id="security-pin-email-code"
                            label="Email verification code"
                            hint="Type the code from your inbox. Digits stay visible so you can check them."
                            length={slots}
                            value={code}
                            autoFocus
                            error={!!error}
                            onChange={(v) => { setCode(v); setError(null); }}
                            onComplete={goToPinStep}
                        />
                        <Feedback error={error} />
                    </InfoCard>
                    <SecondaryActions>
                        <GhostLink disabled={waiting || busy} onClick={sendCode}>
                            {waiting ? `Resend code in ${mmss(resendAt - now)}` : 'Resend code'}
                        </GhostLink>
                        <GhostLink onClick={cancelAfterCode}>Cancel reset</GhostLink>
                    </SecondaryActions>
                </div>
            );
        } else if (step === 'pin') {
            title = reset ? 'Choose a New PIN' : 'Choose Security PIN';
            stepPill = '2 / 3';
            body = (
                <div className="flex w-full flex-col gap-4">
                    <Lead>Create a new PIN — avoid repeats or runs like 123456.</Lead>
                    <InfoCard>
                        <OtpField
                            key={`pin-${code}-${shake}`}
                            id="security-pin-new"
                            label="New security PIN"
                            length={slots}
                            value={newPin}
                            masked
                            autoFocus
                            error={!!error}
                            onChange={(v) => { setNewPin(v); setError(null); }}
                            onComplete={goToConfirmStep}
                        />
                        <Feedback error={error} />
                    </InfoCard>
                    <PrimaryButton disabled={newPin.length !== length} onClick={goToConfirmStep}>
                        Continue to Confirm
                    </PrimaryButton>
                    <SecondaryActions>
                        <GhostLink onClick={cancelAfterCode}>Cancel reset</GhostLink>
                    </SecondaryActions>
                </div>
            );
        } else {
            title = 'Confirm New PIN';
            stepPill = '3 / 3';
            body = (
                <div className="flex w-full flex-col gap-4">
                    <Lead>Re-enter the same {length}-digit security PIN to save and unlock.</Lead>
                    <InfoCard>
                        <OtpField
                            key={`confirm-${newPin}-${shake}`}
                            id="security-pin-confirm"
                            label="Confirm security PIN"
                            length={slots}
                            value={confirm}
                            masked
                            autoFocus
                            disabled={busy || opening}
                            error={!!error}
                            onChange={(v) => { setConfirm(v); setError(null); }}
                            onComplete={savePin}
                        />
                        <Feedback error={error} />
                    </InfoCard>
                    <PrimaryButton
                        disabled={confirm.length !== length || opening}
                        loading={busy}
                        onClick={() => savePin(confirm)}
                    >
                        Save PIN & Unlock
                    </PrimaryButton>
                    <SecondaryActions>
                        <GhostLink onClick={() => { setError(null); setConfirm(''); setView({ ...view, step: 'pin' }); }}>
                            Change PIN
                        </GhostLink>
                        <GhostLink onClick={cancelAfterCode}>Cancel reset</GhostLink>
                    </SecondaryActions>
                </div>
            );
        }
    }

    return (
        <div className="mx-auto w-full min-w-0 max-w-md overflow-hidden rounded-xl border border-border bg-card text-left shadow-lg">
            <BrandHeader
                tone={isMailHeader ? 'success' : 'brand'}
                icon={isMailHeader ? <Mail /> : opening ? <LockOpen /> : <Lock />}
                title={title}
                subtitle={`Auto-locks after ${lockShort} idle`}
                action={stepPill ? <StepPill label={stepPill} /> : undefined}
            />
            <div className="min-w-0 px-4 py-5 sm:px-6 sm:py-6">{body}</div>
        </div>
    );
}

function Lead({ children }: { children: ReactNode }) {
    return <p className="m-0 text-sm leading-relaxed text-muted-foreground">{children}</p>;
}

function EmailChip({ email }: { email: string }) {
    return (
        <div className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-muted/40 px-3 py-2.5">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <Mail className="size-4" />
            </span>
            <div className="min-w-0">
                <p className="m-0 text-xs text-muted-foreground">Verification email</p>
                <p className="m-0 truncate text-sm font-semibold text-foreground">{email}</p>
            </div>
        </div>
    );
}

function InfoCard({ children }: { children: ReactNode }) {
    return (
        <div className="w-full min-w-0 rounded-xl border border-border bg-muted/40 px-3.5 py-3.5 sm:px-4">
            {children}
        </div>
    );
}

function SecondaryActions({ children }: { children: ReactNode }) {
    return (
        <div className="flex w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-0.5">
            {children}
        </div>
    );
}

function PrimaryButton({
    children, onClick, disabled, loading,
}: {
    children: ReactNode;
    onClick: () => void;
    disabled?: boolean;
    loading?: boolean;
}) {
    return (
        <Button type="button" className="w-full" disabled={disabled} loading={loading} onClick={onClick}>
            {children}
        </Button>
    );
}

function StepPill({ label }: { label: string }) {
    return (
        <span
            aria-label={`Step ${label}`}
            className="shrink-0 rounded-full border border-white/25 bg-white/15 px-2 py-0.5 text-xs font-semibold text-white tabular-nums"
        >
            {label}
        </span>
    );
}

function Feedback({ error }: { error: string | null }) {
    if (!error) return null;
    return (
        <Alert variant="danger" className="mt-3" role="alert">
            <Info aria-hidden />
            <AlertDescription>{error}</AlertDescription>
        </Alert>
    );
}

function Countdown({ value, caption }: { value: string; caption: string }) {
    return (
        <div aria-live="polite" className="flex flex-col items-center gap-1 rounded-xl border border-border bg-muted/40 py-4">
            <p className="m-0 text-3xl leading-none font-bold tabular-nums">{value}</p>
            <p className="m-0 text-xs text-muted-foreground">{caption}</p>
        </div>
    );
}

function GhostLink({
    children, onClick, disabled,
}: {
    children: ReactNode;
    onClick: () => void;
    disabled?: boolean;
}) {
    return (
        <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto px-1 text-muted-foreground"
            disabled={disabled}
            onClick={onClick}
        >
            {children}
        </Button>
    );
}

export default SecurityPinPanel;
