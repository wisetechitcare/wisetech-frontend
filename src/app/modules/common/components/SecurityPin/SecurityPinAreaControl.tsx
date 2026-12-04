import { useEffect, useState } from 'react';
import { lockError, formatLockTime, shortLockTime, type PinPolicy, type PinPolicySource, type SecurityArea } from '@services/securityPin';
import { Button } from '@/ds/ui/button';
import { Field, FieldError, FieldLabel } from '@/ds/ui/field';
import { Input } from '@/ds/ui/input';
import { Skeleton } from '@/ds/ui/skeleton';
import { toast } from '@/ds/ui/sonner';
import { SearchSelect } from '@/ds/patterns/search-select';
import { policyLock, useSecurityPinPolicy, type SecurityPinSubject } from './useSecurityPinPolicy';

/**
 * One protected tab's security PIN for one role or employee: a single select —
 * Default / Follow roles, No PIN, a preset auto-lock time, or Custom (minutes / hours / days,
 * 1 minute to 7 days). Saves on change (Custom saves on its button), independently of the page's
 * checkbox Save, and every other control for the same role / person refreshes with it.
 *
 * Listed in the dialog the PIN chip opens on the Salary, Increment and Roles & Permissions rows.
 *
 * When the caller may not change it (a built-in role for a non-Super Admin, a Super Admin's own
 * setting), the field is disabled and says why — the server's reason. A dialog listing several
 * controls shows that reason once itself and passes `hideLockReason`.
 */

const PRESETS = [5, 15, 30, 60, 120, 240, 480, 720, 1440, 2880, 4320, 10080];
const UNITS = [
    { value: '1', label: 'Minutes' },
    { value: '60', label: 'Hours' },
    { value: '1440', label: 'Days' },
];
const MAX_MINUTES = 10080;

const describe = (p: PinPolicy) => (p.mode === 'off' ? 'No PIN' : shortLockTime(p.lockMinutes));
const fromText = (s: PinPolicySource) => (s.kind === 'role' ? `${s.roleName} role` : s.kind === 'employee' ? 'own setting' : 'default');

const valueOf = (p: PinPolicy | null): string => (!p ? 'inherit' : p.mode === 'off' ? 'off' : PRESETS.includes(p.lockMinutes) ? String(p.lockMinutes) : 'custom');

export function SecurityPinAreaControl({ subject, area, label = 'Security PIN', disabled, hideLockReason }: {
    subject: SecurityPinSubject;
    area: SecurityArea;
    label?: string;
    disabled?: boolean;
    /** The surrounding dialog already shows why the setting is locked. */
    hideLockReason?: boolean;
}) {
    const { data, save } = useSecurityPinPolicy(subject);
    const isRole = subject.kind === 'role';

    const own: PinPolicy | null = !data ? null
        : data.kind === 'role' ? data.role.areas[area] : data.employee.areas[area]?.override ?? null;
    // `fromRoles` is filled by the server, but a missing area row must not throw on `.policy`.
    const inherited: { policy: PinPolicy; source: PinPolicySource } | null = !data ? null
        : data.kind === 'role' ? { policy: data.role.default, source: { kind: 'default' } }
        : data.employee.areas[area]?.fromRoles ?? null;
    const inheritedPolicy: PinPolicy = inherited?.policy ?? { mode: 'required', lockMinutes: 15 };
    const inheritedSource: PinPolicySource = inherited?.source ?? { kind: 'default' };
    const lock = !data ? null : policyLock(data.kind === 'role' ? data.role : data.employee);
    const editable = !!data && !lock;

    const [choice, setChoice] = useState('inherit');
    const [amount, setAmount] = useState('1');
    const [unit, setUnit] = useState('1440');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const v = valueOf(own);
        setChoice(v);
        if (v === 'custom' && own) {
            const u = own.lockMinutes % 1440 === 0 ? 1440 : own.lockMinutes % 60 === 0 ? 60 : 1;
            setUnit(String(u)); setAmount(String(own.lockMinutes / u));
        }
    }, [own?.mode, own?.lockMinutes]); // eslint-disable-line react-hooks/exhaustive-deps

    const persist = async (body: Parameters<typeof save>[0]) => {
        setBusy(true);
        try {
            await save(body);
            toast.success('Security PIN saved');
        } catch (e) {
            toast.error(lockError(e).message);
            setChoice(valueOf(own));
        } finally { setBusy(false); }
    };

    const onChoose = (v: string) => {
        setChoice(v);
        if (v === 'custom') return;
        if (v === 'inherit') void persist({ area, inherit: true });
        else if (v === 'off') void persist({ area, mode: 'off', lockMinutes: 0 });
        else void persist({ area, mode: 'required', lockMinutes: Number(v) });
    };

    if (!data) return <Skeleton className="h-10 w-full max-w-65" />;

    const customMinutes = Math.round(Number(amount) * Number(unit));
    const customError = !Number.isFinite(customMinutes) || customMinutes < 1 || customMinutes > MAX_MINUTES ? 'Between 1 minute and 7 days' : undefined;
    const effective: PinPolicy = own ?? inheritedPolicy;

    const options = [
        { value: 'inherit', label: isRole ? `Default · ${describe(inheritedPolicy)}` : `Follow roles · ${describe(inheritedPolicy)}` },
        { value: 'off', label: 'No PIN' },
        ...PRESETS.map((m) => ({ value: String(m), label: `Lock after ${formatLockTime(m)}` })),
        { value: 'custom', label: 'Custom time…' },
    ];

    return (
        <div className="flex w-full min-w-0 flex-col gap-2">
            <SearchSelect
                id={`pin-${area}`}
                label={label}
                value={choice}
                onValueChange={(v) => onChoose(v ?? 'inherit')}
                options={options}
                disabled={disabled || !editable || busy}
                clearable={false}
                hint={lock && !hideLockReason ? lock
                    : choice === 'inherit' && !isRole ? `From the ${fromText(inheritedSource)}.` : undefined}
            />
            {choice === 'custom' && (
                <div className="grid items-start gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                    <Field data-invalid={customError || undefined}>
                        <FieldLabel htmlFor={`pin-${area}-amount`}>Lock after</FieldLabel>
                        <Input
                            id={`pin-${area}-amount`}
                            inputMode="numeric"
                            min={1}
                            value={amount}
                            disabled={!editable || busy}
                            aria-invalid={customError ? true : undefined}
                            onChange={(e) => setAmount(e.target.value)}
                        />
                        {customError ? <FieldError>{customError}</FieldError> : null}
                    </Field>
                    <SearchSelect
                        id={`pin-${area}-unit`}
                        label="Unit"
                        value={unit}
                        onValueChange={(v) => setUnit(v ?? '1440')}
                        options={UNITS}
                        disabled={!editable || busy}
                        clearable={false}
                    />
                    <Button
                        type="button"
                        size="sm"
                        className="self-center sm:mt-5"
                        disabled={!!customError || busy || !editable}
                        onClick={() => persist({ area, mode: 'required', lockMinutes: customMinutes })}
                    >
                        Save
                    </Button>
                </div>
            )}
            {/* A warning is a call to act: only for someone who can change it. */}
            {effective.mode === 'off' && editable && (
                <p className="m-0 text-xs text-warning-foreground">
                    No PIN: anyone at their unlocked computer can open this tab.
                </p>
            )}
        </div>
    );
}

export default SecurityPinAreaControl;
