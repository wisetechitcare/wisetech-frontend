import { useEffect, useMemo, useState } from 'react';
import { useEmployeeDirectory } from '@app/modules/common/components/useEmployeeDirectory';
import {
    lockError, formatLockTime, shortLockTime,
    type SupportAccessPolicy, type SupportApprovalMode,
} from '@services/securityPin';
import { fetchRoles } from '@services/roles';
import { useSupportAccessPolicy } from './useSupportAccessPolicy';
import { policyLock, type SecurityPinSubject } from './useSecurityPinPolicy';
import { Button } from '@/ds/ui/button';
import { Checkbox } from '@/ds/ui/checkbox';
import { Field, FieldDescription, FieldLabel } from '@/ds/ui/field';
import { Input } from '@/ds/ui/input';
import { Skeleton } from '@/ds/ui/skeleton';
import { toast } from '@/ds/ui/sonner';
import { PersonPicker, type PersonOption } from '@/ds/patterns/person-picker';
import { SearchSelect } from '@/ds/patterns/search-select';

/**
 * Three choices only — no repeated “Admins approve” lines.
 *   inherit → follow role / company default
 *   mfa     → approvalMode never
 *   approve → approvalMode required; empty approvers = Admins
 */
type RuleSelect = 'inherit' | 'mfa' | 'approve';

function normalizeMode(mode: string | undefined): SupportApprovalMode {
    return mode === 'never' ? 'never' : 'required';
}

function hasCustomApprovers(p: SupportAccessPolicy): boolean {
    return (p.approverRoleIds?.length ?? 0) > 0 || (p.approverEmployeeIds?.length ?? 0) > 0;
}

function ruleFromPolicy(own: SupportAccessPolicy | null, inherit: boolean): RuleSelect {
    if (inherit || !own) return 'inherit';
    if (normalizeMode(own.approvalMode) === 'never') return 'mfa';
    return 'approve';
}

function expandPeopleFromRoles(
    roleIds: string[],
    namedEmployeeIds: string[],
    roleMemberIds: Record<string, string[]>,
): string[] {
    const fromRoles = roleIds.flatMap((id) => roleMemberIds[id] ?? []);
    return [...new Set([...namedEmployeeIds, ...fromRoles])];
}

function summarize(p: SupportAccessPolicy): string {
    const mode = normalizeMode(p.approvalMode);
    if (mode === 'never') return `MFA only · ${shortLockTime(p.durationMinutes)}`;
    if (!hasCustomApprovers(p)) return `Admins · ${shortLockTime(p.durationMinutes)}`;
    return `Custom · ${shortLockTime(p.durationMinutes)}`;
}

/**
 * Minimal RBAC editor for System PIN Support Access.
 */
export function SupportAccessPolicyControl({
    subject,
    disabled,
}: {
    subject: SecurityPinSubject;
    disabled?: boolean;
}) {
    const { data, save } = useSupportAccessPolicy(subject);
    const isRole = subject.kind === 'role';
    const { data: directory = [], isLoading: directoryLoading } = useEmployeeDirectory();

    const own: SupportAccessPolicy | null = !data ? null
        : data.kind === 'role' ? data.role.policy
        : data.employee.override;
    const inherited: SupportAccessPolicy = !data ? {
        durationMinutes: 10,
        approvalMode: 'required',
        approverRoleIds: [],
        approverEmployeeIds: [],
    }
        : data.kind === 'role' ? data.role.default
        : data.employee.fromRoles.policy;
    const lock = !data ? null : policyLock(data.kind === 'role' ? data.role : data.employee);
    const editable = !!data && !lock;
    const presets = data?.kind === 'role' ? data.role.durationPresets
        : data?.kind === 'employee' ? data.employee.durationPresets
        : [5, 10, 15, 30, 60, 120];

    const [inherit, setInherit] = useState(true);
    const [durationMinutes, setDurationMinutes] = useState(10);
    const [rule, setRule] = useState<RuleSelect>('inherit');
    const [approverRoleIds, setApproverRoleIds] = useState<string[]>([]);
    const [approverEmployeeIds, setApproverEmployeeIds] = useState<string[]>([]);
    const [roleOptions, setRoleOptions] = useState<{ value: string; label: string }[]>([]);
    const [roleMemberIds, setRoleMemberIds] = useState<Record<string, string[]>>({});
    const [rolesReady, setRolesReady] = useState(false);
    const [busy, setBusy] = useState(false);
    const [customizeApprovers, setCustomizeApprovers] = useState(false);
    const [roleQuery, setRoleQuery] = useState('');

    useEffect(() => {
        fetchRoles()
            .then((res: any) => {
                const list = res?.data ?? res ?? [];
                const rows: { value: string; label: string }[] = [];
                const members: Record<string, string[]> = {};
                for (const r of Array.isArray(list) ? list : []) {
                    const id = String(r.id);
                    const emps = Array.isArray(r.employees) ? r.employees : [];
                    const count = emps.filter((e: any) => e?.isActive !== false && e?.id).length;
                    const name = String(r.name || r.code || r.id);
                    rows.push({ value: id, label: count ? `${name} (${count})` : name });
                    members[id] = emps
                        .filter((e: any) => e?.isActive !== false && e?.id)
                        .map((e: any) => String(e.id));
                }
                setRoleOptions(rows);
                setRoleMemberIds(members);
                setRolesReady(true);
            })
            .catch(() => {
                setRoleOptions([]);
                setRoleMemberIds({});
                setRolesReady(true);
            });
    }, []);

    useEffect(() => {
        if (!data) return;
        const source = own ?? inherited;
        const roles = source.approverRoleIds ?? [];
        const named = source.approverEmployeeIds ?? [];
        const nextInherit = !own;
        setInherit(nextInherit);
        setDurationMinutes(source.durationMinutes);
        setRule(ruleFromPolicy(own, nextInherit));
        setApproverRoleIds(roles);
        setCustomizeApprovers(hasCustomApprovers(source) && !nextInherit);
        if (rolesReady) {
            setApproverEmployeeIds(expandPeopleFromRoles(roles, named, roleMemberIds));
        } else {
            setApproverEmployeeIds(named);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        data,
        own?.durationMinutes,
        own?.approvalMode,
        JSON.stringify(own?.approverRoleIds),
        JSON.stringify(own?.approverEmployeeIds),
        rolesReady,
        JSON.stringify(roleMemberIds),
    ]);

    const durationOptions = useMemo(() => [
        ...presets.map((m) => ({ value: String(m), label: formatLockTime(m) })),
    ], [presets]);

    const ruleOptions = useMemo(() => [
        {
            value: 'inherit',
            label: isRole ? 'Company default' : 'Follow role',
        },
        { value: 'mfa', label: 'MFA only' },
        { value: 'approve', label: 'Inbox approval' },
    ], [isRole]);

    const persist = async (body: Parameters<typeof save>[0]) => {
        setBusy(true);
        try {
            await save(body);
            toast.success('Saved');
        } catch (e) {
            toast.error(lockError(e).message);
        } finally {
            setBusy(false);
        }
    };

    const bodyFrom = (next: RuleSelect, mins: number, roles: string[], people: string[]): SupportAccessPolicy => {
        if (next === 'mfa') {
            return { durationMinutes: mins, approvalMode: 'never', approverRoleIds: [], approverEmployeeIds: [] };
        }
        return {
            durationMinutes: mins,
            approvalMode: 'required',
            approverRoleIds: roles,
            approverEmployeeIds: people,
        };
    };

    const applyRule = (next: RuleSelect) => {
        if (next === 'inherit') {
            setInherit(true);
            setRule('inherit');
            setCustomizeApprovers(false);
            void persist({ inherit: true });
            return;
        }
        const mins = durationMinutes || inherited.durationMinutes || 10;
        // Default Inbox path = Admins. Custom picks only when user expands that section.
        const roles: string[] = [];
        const people: string[] = [];
        setInherit(false);
        setRule(next);
        setDurationMinutes(mins);
        setApproverRoleIds(roles);
        setApproverEmployeeIds(people);
        setCustomizeApprovers(false);
        void persist(bodyFrom(next, mins, roles, people));
    };

    const saveApprove = (mins: number, roles: string[], people: string[]) => {
        setInherit(false);
        setRule('approve');
        setDurationMinutes(mins);
        setApproverRoleIds(roles);
        setApproverEmployeeIds(people);
        void persist(bodyFrom('approve', mins, roles, people));
    };

    const saveMfa = (mins: number) => {
        setInherit(false);
        setRule('mfa');
        setDurationMinutes(mins);
        setApproverRoleIds([]);
        setApproverEmployeeIds([]);
        void persist(bodyFrom('mfa', mins, [], []));
    };

    const onRolesChange = (nextRoles: string[]) => {
        const prev = new Set(approverRoleIds);
        let people = [...approverEmployeeIds];
        for (const id of nextRoles.filter((rid) => !prev.has(rid))) {
            people = [...new Set([...people, ...(roleMemberIds[id] ?? [])])];
        }
        for (const id of approverRoleIds.filter((rid) => !nextRoles.includes(rid))) {
            const members = new Set(roleMemberIds[id] ?? []);
            const keepFromOther = new Set(nextRoles.flatMap((rid) => roleMemberIds[rid] ?? []));
            people = people.filter((eid) => !members.has(eid) || keepFromOther.has(eid));
        }
        saveApprove(durationMinutes, nextRoles, people);
    };

    if (!data) return <Skeleton className="h-24 w-full" />;

    const fieldDisabled = disabled || !editable || busy;
    const showExtras = !inherit;
    const roleQueryNorm = roleQuery.trim().toLowerCase();
    const visibleRoles = roleOptions.filter((r) => !roleQueryNorm || r.label.toLowerCase().includes(roleQueryNorm));
    const people: PersonOption[] = directory.map((e) => ({
        id: e.id,
        name: e.name,
        code: e.employeeCode,
        subtitle: e.designation,
        avatarUrl: e.avatar || undefined,
    }));

    const toggleRole = (id: string, on: boolean) => {
        const next = on ? [...approverRoleIds, id] : approverRoleIds.filter((rid) => rid !== id);
        onRolesChange(next);
    };

    return (
        <div className="flex w-full min-w-0 flex-col gap-3">
            <SearchSelect
                id="support-rule"
                label="Rule"
                value={rule}
                onValueChange={(v) => applyRule((v ?? 'inherit') as RuleSelect)}
                options={ruleOptions}
                disabled={fieldDisabled}
                clearable={false}
                hint={lock ?? (inherit ? `From roles: ${summarize(inherited)}` : undefined)}
            />

            {showExtras && (
                <SearchSelect
                    id="support-duration"
                    label="Session length"
                    value={String(durationMinutes)}
                    onValueChange={(v) => {
                        const n = Number(v) || durationMinutes;
                        if (rule === 'mfa') saveMfa(n);
                        else saveApprove(n, approverRoleIds, approverEmployeeIds);
                    }}
                    options={durationOptions}
                    disabled={fieldDisabled}
                    clearable={false}
                />
            )}

            {showExtras && rule === 'approve' && !customizeApprovers && (
                <div className="flex items-center justify-between gap-2">
                    <p className="m-0 text-sm text-muted-foreground">Approvers: Admins</p>
                    <Button type="button" variant="link" size="sm" className="h-auto px-1" disabled={fieldDisabled} onClick={() => setCustomizeApprovers(true)}>
                        Change
                    </Button>
                </div>
            )}

            {showExtras && rule === 'approve' && customizeApprovers && (
                <>
                    <Field>
                        <FieldLabel htmlFor="support-role-search">Roles</FieldLabel>
                        <Input
                            id="support-role-search"
                            value={roleQuery}
                            disabled={fieldDisabled}
                            placeholder={roleOptions.length ? 'Search roles' : 'No roles'}
                            onChange={(e) => setRoleQuery(e.target.value)}
                        />
                        <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
                            {visibleRoles.map((role) => {
                                const on = approverRoleIds.includes(role.value);
                                return (
                                    <label key={role.value} className="flex items-center gap-2 text-sm">
                                        <Checkbox
                                            checked={on}
                                            disabled={fieldDisabled}
                                            onCheckedChange={(checked) => toggleRole(role.value, checked === true)}
                                        />
                                        <span className="min-w-0 truncate">{role.label}</span>
                                    </label>
                                );
                            })}
                        </div>
                        <FieldDescription>Empty means Admins approve.</FieldDescription>
                    </Field>
                    <Field>
                        <FieldLabel id="support-approver-people">People</FieldLabel>
                        <PersonPicker
                            people={people}
                            value={approverEmployeeIds}
                            multiple
                            aria-labelledby="support-approver-people"
                            disabled={fieldDisabled || directoryLoading}
                            onChange={(ids) => saveApprove(durationMinutes, approverRoleIds, ids)}
                        />
                    </Field>
                    {(approverRoleIds.length > 0 || approverEmployeeIds.length > 0) && (
                        <Button
                            type="button"
                            variant="link"
                            size="sm"
                            className="h-auto self-start px-1"
                            disabled={fieldDisabled}
                            onClick={() => {
                                setCustomizeApprovers(false);
                                saveApprove(durationMinutes, [], []);
                            }}
                        >
                            Reset to Admins
                        </Button>
                    )}
                </>
            )}
        </div>
    );
}

export default SupportAccessPolicyControl;
