import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Info } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { useEmployeeDirectory } from '@app/modules/common/components/useEmployeeDirectory';
import {
    lockError,
    securityPinApi,
    shortLockTime,
    formatLockTime,
    SECURITY_AREAS,
    SECURITY_AREA_PATHS,
    SUPPORT_REQUESTABLE_AREAS,
    SUPPORT_SELF_TO_EMPLOYEE,
    defaultSupportAreaFromSource,
    supportLandingArea,
    type SecurityArea,
    type SupportSessionGrant,
    type SystemPinSupportStatus,
    type SupportRequestListItem,
} from '@services/securityPin';
import { securityPinBus } from '@utils/securityPinBus';
import { fetchCurrentEmployeeByEmpId } from '@services/employee';
import { saveSelectedEmployee } from '@redux/slices/employee';
import { Alert, AlertDescription, AlertTitle } from '@/ds/ui/alert';
import { Button } from '@/ds/ui/button';
import { Checkbox } from '@/ds/ui/checkbox';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/ds/ui/field';
import { Input } from '@/ds/ui/input';
import { Textarea } from '@/ds/ui/textarea';
import { MfaCodeField } from '@/ds/patterns/mfa-enroll';
import { PersonPicker, type PersonOption } from '@/ds/patterns/person-picker';
import { SearchSelect } from '@/ds/patterns/search-select';

const MFA_SETTINGS_PATH = '/admin/app-settings?area=developer-mfa';
const DURATION_PRESETS = [5, 10, 15, 30, 60, 120] as const;
/** Keep in sync with backend `MIN_REASON_LENGTH`. */
const MIN_REASON_LENGTH = 20;

const AREA_OPTIONS = SUPPORT_REQUESTABLE_AREAS
    .filter((a) => !(a in SUPPORT_SELF_TO_EMPLOYEE))
    .map((a) => ({
        value: a,
        label: SECURITY_AREAS[a],
    }));

/**
 * System PIN Support Access — simple request path; approvers use Inbox.
 * MFA-only policy: one code starts the session. Needs-approval: wait, then Start + MFA.
 */
export function SupportAccessPanel({
    sourceArea,
    onUnlocked,
    onBack,
}: {
    sourceArea?: SecurityArea | null;
    onUnlocked?: () => void;
    onBack: () => void;
}) {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const { data: directory = [] } = useEmployeeDirectory();
    const [status, setStatus] = useState<SystemPinSupportStatus | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [step, setStep] = useState<'hub' | 'request' | 'activate'>('hub');
    const [moreOpen, setMoreOpen] = useState(false);

    const [employeeId, setEmployeeId] = useState('');
    const [reason, setReason] = useState('');
    const [ticketRef, setTicketRef] = useState('');
    const [totp, setTotp] = useState('');
    const [pendingGrantId, setPendingGrantId] = useState<string | null>(null);
    const [requests, setRequests] = useState<SupportRequestListItem[]>([]);
    const [durationMinutes, setDurationMinutes] = useState(10);
    const pageArea = useMemo(() => defaultSupportAreaFromSource(sourceArea), [sourceArea]);
    const [areas, setAreas] = useState<SecurityArea[]>(() => {
        const preferred = defaultSupportAreaFromSource(sourceArea);
        return preferred ? [preferred] : [];
    });

    useEffect(() => {
        setAreas(pageArea ? [pageArea] : []);
    }, [pageArea]);

    const policyMaxMinutes = status?.policy?.durationMinutes ?? 10;
    const needsApproval = !!status?.policy?.requiresApproval;

    const durationOptions = useMemo(() => {
        const allowed = DURATION_PRESETS.filter((m) => m <= policyMaxMinutes);
        const mins = new Set<number>(allowed);
        mins.add(policyMaxMinutes);
        return [...mins]
            .sort((a, b) => a - b)
            .map((m) => ({
                value: String(m),
                label: m === policyMaxMinutes ? `${formatLockTime(m)} (default max)` : formatLockTime(m),
            }));
    }, [policyMaxMinutes]);

    const people: PersonOption[] = directory.map((e) => ({
        id: e.id,
        name: e.name,
        code: e.employeeCode,
        subtitle: e.designation,
        avatarUrl: e.avatar || undefined,
    }));

    const refresh = useCallback(async () => {
        const s = await securityPinApi.supportStatus();
        setStatus(s);
        if (s.policy?.durationMinutes) setDurationMinutes(s.policy.durationMinutes);
        if (s.eligible) {
            setRequests(await securityPinApi.supportListRequests());
        }
        return s;
    }, []);

    useEffect(() => {
        refresh().catch((e) => setError(lockError(e).message));
    }, [refresh]);

    const beginSession = async (grant: SupportSessionGrant, landAreas?: SecurityArea[]) => {
        securityPinBus.setSupportGrant(grant);
        onUnlocked?.();
        const raw =
            landAreas?.[0]
            ?? grant.areas?.[0]
            ?? pageArea
            ?? null;
        if (!raw) return;
        const land = supportLandingArea(raw);
        try {
            const res = await fetchCurrentEmployeeByEmpId(grant.targetEmployeeId);
            const emp = res?.data?.employee;
            if (emp) dispatch(saveSelectedEmployee(emp));
        } catch {
            /* list page still works; focus id remains on the bus */
        }
        const path = SECURITY_AREA_PATHS[land];
        if (path) navigate(path);
    };

    const submitRequest = async () => {
        const selected = areas.length
            ? areas
            : (pageArea ? [pageArea] : []);
        if (!selected.length) {
            setError('Select at least one area to open.');
            return;
        }
        setBusy(true); setError(null);
        try {
            const requested = moreOpen
                ? Math.min(Math.max(1, durationMinutes || policyMaxMinutes), policyMaxMinutes)
                : policyMaxMinutes;
            const r = await securityPinApi.supportCreateRequest({
                targetEmployeeId: employeeId,
                reason,
                ticketRef: moreOpen && ticketRef ? ticketRef : undefined,
                durationMinutes: requested,
                areas: selected,
                sourceArea: sourceArea ?? undefined,
                totpCode: totp,
            });
            setTotp('');
            if (r.activated && r.activeGrant) {
                beginSession(r.activeGrant, r.areas ?? selected);
                return;
            }
            setStep('hub');
            await refresh();
        } catch (e) {
            setError(lockError(e).message);
        } finally {
            setBusy(false);
        }
    };

    const activate = async () => {
        if (!pendingGrantId) return;
        setBusy(true); setError(null);
        try {
            const r = await securityPinApi.supportActivate(pendingGrantId, totp);
            beginSession(r, r.areas);
        } catch (e) {
            setError(lockError(e).message);
        } finally {
            setBusy(false);
        }
    };

    const toggleArea = (area: SecurityArea, on: boolean) => {
        setAreas((prev) => {
            const next = on ? [...prev, area] : prev.filter((a) => a !== area);
            if (!next.length && pageArea) return [pageArea];
            return next;
        });
    };

    if (!status) {
        return <p className="m-0 text-sm text-muted-foreground">Checking support eligibility…</p>;
    }
    if (!status.eligible) {
        return (
            <div className="flex flex-col gap-4">
                <Alert variant="warning">
                    <Info aria-hidden />
                    <AlertDescription>
                        System PIN support access is not enabled for your account. Ask an Admin to grant System PIN MFA under Organization Settings.
                    </AlertDescription>
                </Alert>
                <Button type="button" variant="outline" onClick={onBack}>Back to Security PIN</Button>
            </div>
        );
    }

    const mfaReady = status.mfa.configured && status.mfa.enabled;
    const pendingRequests = requests.filter((r) => r.status === 'pending');
    const readyToStart = requests.filter(
        (r) => r.grantId && r.status === 'approved' && !r.grantActivatedAt && !r.grantRevokedAt,
    );
    const reasonShort = reason.trim().length < MIN_REASON_LENGTH;

    return (
        <div className="flex w-full flex-col gap-4">
            <div>
                <p className="m-0 text-sm font-semibold">System PIN Support Access</p>
                <p className="m-0 text-xs leading-relaxed text-muted-foreground">
                    Read-only help for one employee
                    {status.policy
                        ? ` · ${shortLockTime(status.policy.durationMinutes)} max${needsApproval ? ' · needs Inbox approval' : ' · MFA only'}`
                        : ''}
                </p>
            </div>

            {error && (
                <Alert variant="danger" role="alert">
                    <Info aria-hidden />
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            {status.activeGrant && (
                <Alert variant="warning">
                    <AlertTitle>
                        Support session active — {status.activeGrant.targetName || status.activeGrant.targetEmployeeId}
                    </AlertTitle>
                    <AlertDescription>
                        Read-only · expires {new Date(status.activeGrant.expiresAt).toLocaleString()}
                    </AlertDescription>
                    <Button
                        type="button"
                        size="sm"
                        className="mt-2"
                        onClick={async () => {
                            await securityPinApi.supportRevoke(status.activeGrant!.id);
                            securityPinBus.clearSupportGrant();
                            await securityPinApi.lock().catch(() => undefined);
                            securityPinBus.markLocked();
                            await refresh();
                        }}
                    >
                        End support session
                    </Button>
                </Alert>
            )}

            {step === 'hub' && (
                <div className="flex flex-col gap-3">
                    {!mfaReady && (
                        <>
                            <Alert variant="warning">
                                <Info aria-hidden />
                                <AlertDescription>
                                    {status.mfa.configured
                                        ? 'Enroll your authenticator in App Settings before requesting support.'
                                        : 'MFA is not configured on this server. Ask a platform operator to set TOTP_ENCRYPTION_KEY.'}
                                </AlertDescription>
                            </Alert>
                            {status.mfa.configured && (
                                <Button type="button" onClick={() => navigate(MFA_SETTINGS_PATH)}>
                                    Open System PIN MFA settings
                                </Button>
                            )}
                        </>
                    )}

                    {mfaReady && readyToStart.length > 0 && (
                        <Alert variant="info">
                            <AlertTitle>Ready to start</AlertTitle>
                            <AlertDescription>
                                Your request was approved. Enter a fresh authenticator code to open the session.
                            </AlertDescription>
                            <Button
                                type="button"
                                size="sm"
                                className="mt-2"
                                disabled={busy}
                                onClick={() => {
                                    const g = readyToStart[0];
                                    if (g?.grantId) {
                                        setPendingGrantId(g.grantId);
                                        setTotp('');
                                        setStep('activate');
                                    }
                                }}
                            >
                                Start session
                            </Button>
                        </Alert>
                    )}

                    {mfaReady && pendingRequests.length > 0 && (
                        <Alert variant="warning">
                            <AlertTitle>Waiting for approval ({pendingRequests.length})</AlertTitle>
                            <AlertDescription>
                                Approvers decide in Inbox. One approval finishes the request for everyone.
                            </AlertDescription>
                        </Alert>
                    )}

                    {mfaReady && !status.activeGrant && (
                        <Button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                                setTotp('');
                                setMoreOpen(false);
                                setAreas(pageArea ? [pageArea] : []);
                                setDurationMinutes(policyMaxMinutes);
                                setTicketRef('');
                                setStep('request');
                            }}
                        >
                            {needsApproval ? 'Request support access' : 'Start support session'}
                        </Button>
                    )}

                    <Button type="button" variant="outline" onClick={onBack}>Back to Security PIN</Button>
                </div>
            )}

            {step === 'request' && (
                <div className="flex flex-col gap-3">
                    <Field>
                        <FieldLabel id="support-employee-label">Affected employee</FieldLabel>
                        <PersonPicker
                            people={people}
                            value={employeeId ? [employeeId] : []}
                            aria-labelledby="support-employee-label"
                            onChange={(ids) => setEmployeeId(ids[0] ?? '')}
                        />
                    </Field>
                    <Field data-invalid={reason.length > 0 && reasonShort || undefined}>
                        <FieldLabel htmlFor="support-reason">Support reason</FieldLabel>
                        <Textarea
                            id="support-reason"
                            required
                            value={reason}
                            aria-invalid={reason.length > 0 && reasonShort ? true : undefined}
                            onChange={(e) => setReason(e.target.value)}
                        />
                        {reason.length > 0 && reasonShort ? (
                            <FieldError>{`At least ${MIN_REASON_LENGTH} characters required (${reason.trim().length}/${MIN_REASON_LENGTH})`}</FieldError>
                        ) : (
                            <FieldDescription>{`${reason.trim().length} characters`}</FieldDescription>
                        )}
                    </Field>
                    <MfaCodeField id="support-request-totp" label="Authenticator code" value={totp} onChange={setTotp} />

                    <Field>
                        <FieldLabel>Areas to open</FieldLabel>
                        <div className="space-y-1">
                            {AREA_OPTIONS.map((opt) => {
                                const on = areas.includes(opt.value);
                                return (
                                    <label key={opt.value} className="flex items-center gap-2 text-sm">
                                        <Checkbox
                                            checked={on}
                                            onCheckedChange={(checked) => toggleArea(opt.value, checked === true)}
                                        />
                                        <span>{opt.label}</span>
                                    </label>
                                );
                            })}
                        </div>
                        <FieldDescription>
                            {pageArea
                                ? 'This page is selected automatically. Add other tabs if needed.'
                                : 'Choose which protected tabs this session can open.'}
                        </FieldDescription>
                    </Field>

                    <Button type="button" variant="link" size="sm" className="h-auto self-start px-1" onClick={() => setMoreOpen((o) => !o)}>
                        {moreOpen ? 'Hide options' : 'More options'}
                    </Button>

                    {moreOpen && (
                        <div className="flex flex-col gap-3">
                            <SearchSelect
                                id="support-duration"
                                label="Access duration"
                                value={String(Math.min(durationMinutes, policyMaxMinutes))}
                                onValueChange={(v) => setDurationMinutes(Number(v) || policyMaxMinutes)}
                                options={durationOptions}
                                clearable={false}
                                hint={`Default is ${shortLockTime(policyMaxMinutes)} from your policy.`}
                            />
                            <Field>
                                <FieldLabel htmlFor="support-ticket">Ticket / incident (optional)</FieldLabel>
                                <Input id="support-ticket" value={ticketRef} onChange={(e) => setTicketRef(e.target.value)} />
                            </Field>
                        </div>
                    )}

                    <p className="m-0 text-xs text-muted-foreground">
                        {needsApproval
                            ? 'Approvers get an Inbox item. After approval, come back here to start the session.'
                            : 'One authenticator code starts the session on the first area you selected.'}
                    </p>
                    <Button
                        type="button"
                        disabled={busy || !employeeId || !areas.length || reasonShort || totp.length !== 6}
                        loading={busy}
                        onClick={submitRequest}
                    >
                        {needsApproval ? 'Request access' : 'Start support session'}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => setStep('hub')}>Cancel</Button>
                </div>
            )}

            {step === 'activate' && pendingGrantId && (
                <div className="flex flex-col gap-3">
                    <p className="m-0 text-sm text-muted-foreground">
                        Enter a fresh authenticator code to start the support session.
                    </p>
                    <MfaCodeField id="support-activate-totp" label="Authenticator code" value={totp} onChange={setTotp} autoFocus />
                    <Button type="button" disabled={totp.length !== 6} loading={busy} onClick={activate}>
                        Start session
                    </Button>
                    <Button type="button" variant="outline" onClick={() => setStep('hub')}>Cancel</Button>
                </div>
            )}
        </div>
    );
}

export default SupportAccessPanel;
