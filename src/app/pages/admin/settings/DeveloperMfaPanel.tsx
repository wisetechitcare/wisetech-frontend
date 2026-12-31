import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Info, KeyRound, Lock, RefreshCw, ShieldCheck, ShieldOff, Users } from 'lucide-react';
import type { RootState } from '@redux/store';

import { ConfirmDialog, ConfirmDialogKind } from '@/components/common/modal/ConfirmDialog';
import { MfaCodeField } from '@/ds/patterns/mfa-enroll';
import { DataTable, SortableHeader, type ColumnDef } from '@/ds/patterns/data-table';
import { EmptyState } from '@/ds/patterns/empty-state';
import { FormDialog } from '@/ds/patterns/form-dialog';
import { SettingsRow, SettingsSection } from '@/ds/patterns/settings-section';
import { StatCard } from '@/ds/patterns/stat-card';
import { Alert, AlertDescription } from '@/ds/ui/alert';
import { Badge, type badgeVariants } from '@/ds/ui/badge';
import { Button } from '@/ds/ui/button';
import { Field, FieldLabel } from '@/ds/ui/field';
import { SecretField } from '@/ds/patterns/secret-field';
import { toast } from '@/ds/ui/sonner';
import type { VariantProps } from 'class-variance-authority';

import { DeveloperMfaEnrollForm } from '@app/modules/common/components/SecurityPin/DeveloperMfaEnrollForm';
import { SecurityPinGate, SecurityPinLockButton } from '@app/modules/common/components/SecurityPin';
import { canSection } from '@utils/can';
import { formatDate } from '@utils/dateFormats';
import {
    lockError,
    securityPinApi,
    type MfaRosterRow,
    type MfaRosterStatus,
    type SystemPinSupportStatus,
} from '@services/securityPin';

const STATUS_LABEL: Record<MfaRosterStatus, string> = {
    enrolled: 'Enrolled',
    pending: 'Pending setup',
    not_enrolled: 'Not enrolled',
    disabled: 'Disabled',
    locked: 'Locked out',
};

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>['variant']>;

function statusBadge(status: MfaRosterStatus): { variant: BadgeVariant; label: string } {
    switch (status) {
        case 'enrolled':
            return { variant: 'success', label: STATUS_LABEL[status] };
        case 'pending':
            return { variant: 'warning', label: STATUS_LABEL[status] };
        case 'not_enrolled':
            return { variant: 'neutral', label: STATUS_LABEL[status] };
        case 'disabled':
            return { variant: 'slate', label: STATUS_LABEL[status] };
        case 'locked':
            return { variant: 'danger', label: STATUS_LABEL[status] };
        default: {
            const exhaustive: never = status;
            return exhaustive;
        }
    }
}

type SelfMode = 'idle' | 'enroll' | 'disable' | 'recovery';

/** Lock control beside “All Settings” while this area is open. */
export function DeveloperMfaHeaderActions() {
    return <SecurityPinLockButton variant="light" />;
}

/**
 * One place for System PIN MFA (behind Security PIN, like Salary / Roles):
 * - Super Admin: org roster + manage others + set up your own in the same card
 * - Everyone else: just their own enroll / disable / recovery
 */
export function DeveloperMfaPanel() {
    return (
        <SecurityPinGate area="settings.developerMfa">
            <DeveloperMfaPanelBody />
        </SecurityPinGate>
    );
}

function DeveloperMfaPanelBody() {
    const allowed = canSection('settings.developerMfa', 'read');
    const myUserId = useSelector((s: RootState) =>
        (s.employee?.currentEmployee?.userId as string | undefined)
        || (s.auth?.currentUser?.id as string | undefined)
    );

    const [status, setStatus] = useState<SystemPinSupportStatus | null>(null);
    const [roster, setRoster] = useState<MfaRosterRow[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [mode, setMode] = useState<SelfMode>('idle');
    const [code, setCode] = useState('');
    const [removeTarget, setRemoveTarget] = useState<MfaRosterRow | null>(null);

    const canManage = !!status?.canManageMfa;

    const refreshStatus = useCallback(async () => {
        const s = await securityPinApi.supportStatus();
        setStatus(s);
        return s;
    }, []);

    const refreshRoster = useCallback(async () => {
        if (!status?.canManageMfa && !canManage) return;
        try {
            setRoster(await securityPinApi.mfaRoster());
        } catch (e) {
            setError(lockError(e).message);
            setRoster([]);
        }
    }, [status?.canManageMfa, canManage]);

    useEffect(() => {
        if (!allowed) return;
        refreshStatus().catch((e) => setError(lockError(e).message));
    }, [allowed, refreshStatus]);

    useEffect(() => {
        if (!status?.canManageMfa) return;
        void refreshRoster();
    }, [status?.canManageMfa, refreshRoster]);

    const refreshAll = useCallback(async () => {
        await refreshStatus();
        if (canManage || status?.canManageMfa) await refreshRoster();
    }, [refreshStatus, refreshRoster, canManage, status?.canManageMfa]);

    const mfa = status?.mfa;
    const enrolled = !!mfa?.enabled;
    const recoveryLeft = typeof mfa?.recoveryCodesRemaining === 'number' ? mfa.recoveryCodesRemaining : null;

    const counts = useMemo(() => {
        const c = { enrolled: 0, notReady: 0, locked: 0, total: roster?.length ?? 0 };
        for (const r of roster || []) {
            if (r.status === 'enrolled') c.enrolled += 1;
            else if (r.status === 'locked') c.locked += 1;
            else c.notReady += 1;
        }
        return c;
    }, [roster]);

    const clearLockout = useCallback(async (row: MfaRosterRow) => {
        setBusyId(row.userId);
        try {
            await securityPinApi.mfaClearLockout(row.userId);
            toast.success(`Lockout cleared for ${row.name}`);
            await refreshAll();
        } catch (e) {
            toast.error(lockError(e).message);
        } finally {
            setBusyId(null);
        }
    }, [refreshAll]);

    const openSelf = useCallback((next: Exclude<SelfMode, 'idle'>) => {
        setCode('');
        setError(null);
        setMode(next);
    }, []);

    const columns = useMemo<ColumnDef<MfaRosterRow>[]>(() => [
        {
            id: 'person',
            accessorFn: (row) => [row.name, row.email, row.employeeCode, STATUS_LABEL[row.status]].filter(Boolean).join(' '),
            meta: { label: 'Person' },
            header: ({ column }) => <SortableHeader column={column} title="Person" />,
            cell: ({ row }) => {
                const isMe = !!myUserId && row.original.userId === myUserId;
                const detail = [row.original.employeeCode, row.original.email].filter(Boolean).join(' · ') || row.original.userId;
                return (
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <span className="font-medium text-foreground">{row.original.name}</span>
                            {isMe ? <Badge variant="purple">You</Badge> : null}
                        </div>
                        <p className="truncate text-sm text-muted-foreground">
                            {detail}
                            {!row.original.eligible ? ' · access removed' : ''}
                        </p>
                    </div>
                );
            },
        },
        {
            id: 'status',
            accessorFn: (row) => STATUS_LABEL[row.status],
            meta: { label: 'Status', wrap: false },
            header: ({ column }) => <SortableHeader column={column} title="Status" />,
            cell: ({ row }) => {
                const badge = statusBadge(row.original.status);
                return <Badge variant={badge.variant} dot>{badge.label}</Badge>;
            },
        },
        {
            id: 'enrolledAt',
            accessorFn: (row) => row.enrolledAt ?? '',
            meta: { label: 'Enrolled', wrap: false },
            header: ({ column }) => <SortableHeader column={column} title="Enrolled" />,
            cell: ({ row }) => (
                <span className="text-sm text-muted-foreground">
                    {row.original.enrolledAt ? formatDate(row.original.enrolledAt) : '—'}
                </span>
            ),
        },
        {
            id: 'recovery',
            accessorFn: (row) => row.status === 'enrolled' ? row.recoveryCodesRemaining : null,
            meta: { label: 'Recovery', exportType: 'number', wrap: false },
            header: ({ column }) => <SortableHeader column={column} title="Recovery" />,
            cell: ({ row }) => (
                <span className="text-sm tabular-nums text-muted-foreground">
                    {row.original.status === 'enrolled' ? row.original.recoveryCodesRemaining : '—'}
                </span>
            ),
        },
        {
            id: 'actions',
            meta: { label: 'Actions', export: false, pin: 'end', wrap: false },
            enableSorting: false,
            enableHiding: false,
            header: 'Actions',
            cell: ({ row }) => {
                const person = row.original;
                const isMe = !!myUserId && person.userId === myUserId;
                const pending = busyId === person.userId;
                if (isMe) {
                    return (
                        <div className="flex justify-end gap-1.5" data-wt-control="container" onClick={(e) => e.stopPropagation()}>
                            {!enrolled ? (
                                <Button type="button" size="sm" onClick={() => openSelf('enroll')}>Set up</Button>
                            ) : (
                                <>
                                    <Button type="button" size="sm" variant="outline" onClick={() => openSelf('disable')}>Disable</Button>
                                    <Button type="button" size="sm" variant="outline" onClick={() => openSelf('recovery')}>Recovery</Button>
                                </>
                            )}
                        </div>
                    );
                }
                const canRemove = person.status === 'enrolled' || person.status === 'pending' || person.status === 'locked';
                const canClear = person.status === 'locked';
                if (!canRemove && !canClear) {
                    return <span className="block text-right text-sm text-muted-foreground">—</span>;
                }
                return (
                    <div className="flex justify-end gap-1.5" data-wt-control="container" onClick={(e) => e.stopPropagation()}>
                        {canClear ? (
                            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => void clearLockout(person)}>
                                Clear lockout
                            </Button>
                        ) : null}
                        {canRemove ? (
                            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => setRemoveTarget(person)}>
                                Remove MFA
                            </Button>
                        ) : null}
                    </div>
                );
            },
        },
    ], [busyId, clearLockout, enrolled, myUserId, openSelf]);

    const disableSelf = async () => {
        setBusy(true); setError(null);
        try {
            await securityPinApi.mfaDisable(code);
            setCode('');
            setMode('idle');
            await refreshAll();
        } catch (e) {
            setError(lockError(e).message);
        } finally {
            setBusy(false);
        }
    };

    const recoverSelf = async () => {
        setBusy(true); setError(null);
        try {
            await securityPinApi.mfaRecovery(code);
            setCode('');
            setMode('idle');
            await refreshAll();
        } catch (e) {
            setError(lockError(e).message);
        } finally {
            setBusy(false);
        }
    };

    const closeSelfDialog = () => {
        setMode('idle');
        setCode('');
        setError(null);
    };

    if (!allowed) {
        return (
            <Alert variant="warning">
                <Info aria-hidden />
                <AlertDescription>
                    You do not have access to System PIN MFA. Ask an Admin to grant{' '}
                    <strong>System PIN MFA</strong> under Organization Settings in Roles &amp; Permissions.
                </AlertDescription>
            </Alert>
        );
    }

    if (!status || !mfa) {
        return (
            <SettingsSection title="System PIN MFA" icon={<ShieldCheck aria-hidden />} loading>
                <span className="sr-only">Loading System PIN MFA</span>
            </SettingsSection>
        );
    }

    if (!mfa.configured) {
        return (
            <Alert variant="danger" role="alert">
                <Info aria-hidden />
                <AlertDescription>
                    MFA is not configured on this server (missing TOTP_ENCRYPTION_KEY). Ask a platform operator to set it and restart the API.
                </AlertDescription>
            </Alert>
        );
    }

    const personalDescription = enrolled
        ? `Enrolled${mfa.enrolledAt ? ` · ${formatDate(mfa.enrolledAt)}` : ''}${recoveryLeft != null ? ` · ${recoveryLeft} recovery codes left` : ''}. Use a code on System PIN unlock, then System PIN Support Access.`
        : 'Scan the QR, then enter two consecutive authenticator codes to finish setup.';

    return (
        <>
            <SettingsSection
                tone={enrolled ? 'success' : 'purple'}
                icon={<ShieldCheck aria-hidden />}
                title="System PIN MFA"
                description={
                    canManage
                        ? 'Everyone who can use System PIN MFA — set up yours, and remove or unlock others.'
                        : enrolled
                            ? 'Your authenticator for temporary System PIN support access.'
                            : 'Enroll an authenticator app for temporary System PIN support access.'
                }
                action={canManage ? (
                    <Button type="button" size="sm" variant="outline" onClick={() => void refreshAll()} disabled={roster === null}>
                        <RefreshCw data-icon="inline-start" aria-hidden /> Refresh
                    </Button>
                ) : undefined}
                divided
            >
                <div className="grid gap-3 sm:grid-cols-3">
                    {canManage ? (
                        <>
                            <StatCard size="sm" label="People" value={roster === null ? '—' : String(counts.total)} tone="blue" icon={<Users aria-hidden />} />
                            <StatCard size="sm" label="Enrolled" value={roster === null ? '—' : String(counts.enrolled)} tone="success" icon={<ShieldCheck aria-hidden />} />
                            <StatCard size="sm" label="Need setup or locked" value={roster === null ? '—' : String(counts.notReady + counts.locked)} tone="warning" icon={<Lock aria-hidden />} />
                        </>
                    ) : (
                        <>
                            <StatCard size="sm" label="Your status" value={enrolled ? 'Enrolled' : 'Not enrolled'} tone={enrolled ? 'success' : 'warning'} icon={<ShieldCheck aria-hidden />} />
                            <StatCard size="sm" label="Recovery codes" value={enrolled ? (recoveryLeft == null ? '—' : String(recoveryLeft)) : 'After setup'} tone="purple" icon={<KeyRound aria-hidden />} />
                            <StatCard size="sm" label="Used for" value="System PIN" tone="blue" icon={<Lock aria-hidden />} />
                        </>
                    )}
                </div>

                {canManage ? (
                    <DataTable
                        caption="System PIN MFA roster"
                        columns={columns}
                        data={roster ?? []}
                        getRowId={(row) => row.userId}
                        searchPlaceholder="Search by name, email, code, or status"
                        loading={roster === null}
                        stateKey="settings.developerMfa"
                        initialPageSize={10}
                        minWidth={720}
                        rowTone={(row) => (myUserId && row.userId === myUserId ? 'purple' : undefined)}
                        empty={(
                            <EmptyState
                                size="sm"
                                title="No eligible people yet"
                                description="Grant System PIN MFA in Roles & Permissions."
                            />
                        )}
                    />
                ) : (
                    <SettingsRow
                        label={enrolled ? 'Your authenticator' : 'Set up authenticator'}
                        description={personalDescription}
                        control={enrolled ? (
                            <div className="flex flex-wrap gap-2">
                                <Button type="button" variant="outline" onClick={() => openSelf('disable')}>
                                    <ShieldOff data-icon="inline-start" aria-hidden /> Disable MFA
                                </Button>
                                <Button type="button" variant="outline" onClick={() => openSelf('recovery')}>
                                    <KeyRound data-icon="inline-start" aria-hidden /> Use recovery code
                                </Button>
                            </div>
                        ) : (
                            <Button type="button" onClick={() => openSelf('enroll')}>
                                <ShieldCheck data-icon="inline-start" aria-hidden /> Set up authenticator
                            </Button>
                        )}
                    />
                )}
            </SettingsSection>

            {error && mode === 'idle' ? (
                <Alert variant="danger" className="mt-4">
                    <Info aria-hidden />
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            ) : null}

            <FormDialog
                open={mode === 'enroll'}
                onOpenChange={(open) => { if (!open) closeSelfDialog(); }}
                title="Set up MFA"
                description="Scan the QR, then verify two consecutive authenticator codes."
                icon={<ShieldCheck aria-hidden />}
                size="default"
            >
                {mode === 'enroll' ? (
                    <DeveloperMfaEnrollForm
                        onComplete={() => { closeSelfDialog(); void refreshAll(); }}
                        onCancel={closeSelfDialog}
                    />
                ) : null}
            </FormDialog>

            <FormDialog
                open={mode === 'disable'}
                onOpenChange={(open) => { if (!open) closeSelfDialog(); }}
                title="Disable MFA"
                description="Enter a current authenticator code to turn MFA off."
                icon={<ShieldOff aria-hidden />}
                size="sm"
                formId="system-pin-mfa-disable"
                submitLabel="Disable MFA"
                submitVariant="destructive"
                submitting={busy}
                submitDisabled={code.length !== 6}
                hasUnsavedChanges={code.length > 0}
            >
                <form id="system-pin-mfa-disable" className="grid gap-4" onSubmit={(event) => { event.preventDefault(); void disableSelf(); }} noValidate>
                    {error ? (
                        <Alert variant="danger">
                            <Info aria-hidden />
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    ) : null}
                    <MfaCodeField
                        id="system-pin-mfa-disable-code"
                        label="Authenticator code"
                        value={code}
                        onChange={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
                        disabled={busy}
                    />
                </form>
            </FormDialog>

            <FormDialog
                open={mode === 'recovery'}
                onOpenChange={(open) => { if (!open) closeSelfDialog(); }}
                title="Use recovery code"
                description="MFA will be disabled. You must set it up again afterwards."
                icon={<KeyRound aria-hidden />}
                size="sm"
                formId="system-pin-mfa-recovery"
                submitLabel="Use recovery code"
                submitting={busy}
                submitDisabled={code.trim().length < 8}
                hasUnsavedChanges={code.trim().length > 0}
            >
                <form id="system-pin-mfa-recovery" className="grid gap-4" onSubmit={(event) => { event.preventDefault(); void recoverSelf(); }} noValidate>
                    {error ? (
                        <Alert variant="danger">
                            <Info aria-hidden />
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    ) : null}
                    <Field>
                        <FieldLabel htmlFor="system-pin-mfa-recovery-code">Recovery code</FieldLabel>
                        <SecretField
                            id="system-pin-mfa-recovery-code"
                            value={code}
                            onValueChange={setCode}
                            autoFocus
                            placeholder="xxxx-xxxx-xxxx"
                            disabled={busy}
                        />
                    </Field>
                </form>
            </FormDialog>

            <ConfirmDialog
                open={removeTarget !== null}
                onClose={() => setRemoveTarget(null)}
                variant={ConfirmDialogKind.DELETE}
                title={removeTarget ? `Remove MFA for ${removeTarget.name}?` : 'Remove MFA?'}
                message="Their authenticator stops working immediately. They must set it up again. Recovery codes are cleared."
                confirmLabel="Remove MFA"
                loading={busyId === removeTarget?.userId}
                onConfirm={async () => {
                    if (!removeTarget) return;
                    const row = removeTarget;
                    setBusyId(row.userId);
                    try {
                        await securityPinApi.mfaForceDisable(row.userId);
                        toast.success(`MFA removed for ${row.name}`);
                        if (row.userId === myUserId) setMode('idle');
                        await refreshAll();
                        setRemoveTarget(null);
                    } catch (e) {
                        toast.error(lockError(e).message);
                    } finally {
                        setBusyId(null);
                    }
                }}
            />
        </>
    );
}

export default DeveloperMfaPanel;
