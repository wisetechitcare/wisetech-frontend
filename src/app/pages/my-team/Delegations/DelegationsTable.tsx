import { useEffect, useId, useState, useMemo } from 'react';
import { Lock, Plus, RefreshCw, UserCog, X } from 'lucide-react';
import { usePermission } from '@hooks/usePermission';

import {
  fetchDelegations,
  createApprovalDelegation,
  cancelApprovalDelegation,
  fetchAllEmployeesSelectedData,
} from '@services/employee';
import { successConfirmation, errorConfirmation } from '@utils/modal';
import { useSelector } from 'react-redux';
import { RootState } from '@redux/store';
import { ToneChip } from '@app/modules/common/components/ui';
import { FormDialog } from '@/ds/patterns/form-dialog';
import { Button } from '@/ds/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/ds/ui/field';
import { Input } from '@/ds/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ds/ui/select';
import { Textarea } from '@/ds/ui/textarea';
import { DataTable, type ColumnDef } from '@/ds/patterns/data-table';

type EmployeeOption = { id: string; name: string; employeeCode?: string | null };

type Delegation = {
  id: string;
  originalApproverId: string;
  delegateToId: string;
  startDate: string;
  endDate: string;
  reason?: string | null;
  isActive: boolean;
  createdAt: string;
  originalApprover: { id: string; users: { firstName: string; lastName: string } };
  delegateTo: { id: string; users: { firstName: string; lastName: string } };
  createdBy: { id: string; users: { firstName: string; lastName: string } };
};

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function empName(emp: { users: { firstName: string; lastName: string } }): string {
  return `${emp.users.firstName} ${emp.users.lastName}`;
}

// ─── Create Modal ─────────────────────────────────────────────────────────────

interface CreateModalProps {
  show: boolean;
  employees: EmployeeOption[];
  onClose: () => void;
  onCreated: () => void;
}

function empOptionLabel(e: EmployeeOption): string {
  return e.employeeCode ? `${e.name} (${e.employeeCode})` : e.name;
}

function CreateDelegationModal({ show, employees, onClose, onCreated }: CreateModalProps) {
  const formId = useId();
  const [originalId, setOriginalId] = useState('');
  const [delegateId, setDelegateId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [attempted, setAttempted] = useState(false);

  useEffect(() => {
    if (!show) {
      setOriginalId('');
      setDelegateId('');
      setStartDate('');
      setEndDate('');
      setReason('');
      setAttempted(false);
    }
  }, [show]);

  const originalItems = useMemo(
    () => employees.map((e) => ({ value: e.id, label: empOptionLabel(e) })),
    [employees],
  );
  const delegateItems = useMemo(
    () =>
      employees
        .filter((e) => e.id !== originalId)
        .map((e) => ({ value: e.id, label: empOptionLabel(e) })),
    [employees, originalId],
  );

  const samePerson = Boolean(originalId && delegateId && originalId === delegateId);
  const endBeforeStart = Boolean(
    startDate && endDate && new Date(endDate) < new Date(startDate),
  );
  const isValid =
    Boolean(originalId && delegateId && startDate && endDate) &&
    !samePerson &&
    !endBeforeStart;

  const dirty = Boolean(originalId || delegateId || startDate || endDate || reason.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAttempted(true);
    if (!isValid) return;
    setSubmitting(true);
    try {
      await createApprovalDelegation({
        originalApproverId: originalId,
        delegateToId: delegateId,
        startDate,
        endDate,
        reason: reason || undefined,
      });
      successConfirmation('Delegation has been created.', 'Created!');
      onCreated();
      onClose();
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to create delegation.';
      errorConfirmation(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormDialog
      open={show}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Create Delegation"
      description="Temporarily route approvals to another person"
      icon={<UserCog aria-hidden />}
      size="lg"
      formId={formId}
      submitLabel={submitting ? 'Creating…' : 'Create Delegation'}
      submitting={submitting}
      submitDisabled={!isValid && attempted}
      dirty={dirty}
    >
      <form id={formId} noValidate className="space-y-4" onSubmit={handleSubmit}>
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={attempted && !originalId ? true : undefined}>
            <FieldLabel id={`${formId}-original-label`}>
              Original Approver <span className="text-destructive">*</span>
            </FieldLabel>
            <Select
              items={originalItems}
              value={originalId || null}
              onValueChange={(next) => {
                if (next == null) return;
                setOriginalId(next);
                if (delegateId === next) setDelegateId('');
              }}
              disabled={submitting}
            >
              <SelectTrigger className="w-full" aria-labelledby={`${formId}-original-label`}>
                <SelectValue placeholder="Select approver" />
              </SelectTrigger>
              <SelectContent>
                {originalItems.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {attempted && !originalId ? <FieldError>Select the original approver.</FieldError> : null}
          </Field>

          <Field data-invalid={attempted && (!delegateId || samePerson) ? true : undefined}>
            <FieldLabel id={`${formId}-delegate-label`}>
              Delegate To <span className="text-destructive">*</span>
            </FieldLabel>
            <Select
              items={delegateItems}
              value={delegateId || null}
              onValueChange={(next) => {
                if (next == null) return;
                setDelegateId(next);
              }}
              disabled={submitting}
            >
              <SelectTrigger className="w-full" aria-labelledby={`${formId}-delegate-label`}>
                <SelectValue placeholder="Select delegate" />
              </SelectTrigger>
              <SelectContent>
                {delegateItems.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {samePerson ? <FieldError>Cannot delegate to the same person.</FieldError> : null}
            {attempted && !delegateId ? <FieldError>Select who receives the approvals.</FieldError> : null}
          </Field>

          <Field data-invalid={attempted && !startDate ? true : undefined}>
            <FieldLabel htmlFor={`${formId}-start`}>
              Start Date <span className="text-destructive">*</span>
            </FieldLabel>
            <Input
              id={`${formId}-start`}
              type="date"
              value={startDate}
              disabled={submitting}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </Field>

          <Field data-invalid={attempted && (!endDate || endBeforeStart) ? true : undefined}>
            <FieldLabel htmlFor={`${formId}-end`}>
              End Date <span className="text-destructive">*</span>
            </FieldLabel>
            <Input
              id={`${formId}-end`}
              type="date"
              value={endDate}
              min={startDate || undefined}
              disabled={submitting}
              onChange={(e) => setEndDate(e.target.value)}
            />
            {endBeforeStart ? (
              <FieldError>End date must be on or after start date.</FieldError>
            ) : null}
          </Field>

          <Field className="sm:col-span-2">
            <FieldLabel htmlFor={`${formId}-reason`}>Reason (optional)</FieldLabel>
            <Textarea
              id={`${formId}-reason`}
              rows={2}
              placeholder="e.g. Annual leave, medical leave…"
              value={reason}
              disabled={submitting}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        </FieldGroup>
      </form>
    </FormDialog>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

type DelegationsTableProps = {
  mode: 'my' | 'toMe';
};

function DelegationsTable({ mode }: DelegationsTableProps) {
  const canManage = usePermission('approvals.manage.all');
  const currentEmployeeId = useSelector((state: RootState) => state.employee.currentEmployee.id);
  const [delegations, setDelegations] = useState<Delegation[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetchDelegations();
      const rows = (res?.data ?? res ?? []) as Delegation[];
      setDelegations(rows.filter((row) => mode === 'my' ? row.originalApproverId === currentEmployeeId : row.delegateToId === currentEmployeeId));
    } catch {
      setDelegations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!canManage) return;
    load();
    fetchAllEmployeesSelectedData()
      .then((res: any) => {
        const raw: any[] = res?.data ?? res ?? [];
        setEmployees(
          raw.map((e: any) => ({
            id: e.id,
            name: `${e.users?.firstName ?? ''} ${e.users?.lastName ?? ''}`.trim(),
            employeeCode: e.employeeCode,
          }))
        );
      })
      .catch(() => setEmployees([]));
  }, [canManage, mode, currentEmployeeId]);

  const handleCancel = async (id: string) => {
    if (!window.confirm('Cancel this delegation?')) return;
    setCancellingId(id);
    try {
      await cancelApprovalDelegation(id);
      setDelegations((prev) =>
        prev.map((d) => d.id === id ? { ...d, isActive: false } : d)
      );
      successConfirmation('Delegation has been cancelled.', 'Cancelled');
    } catch (err: any) {
      errorConfirmation(err?.response?.data?.message || 'Failed to cancel delegation.');
    } finally {
      setCancellingId(null);
    }
  };

  const columns = useMemo<ColumnDef<Delegation>[]>(() => [
    {
      accessorKey: 'originalApprover',
      header: 'Original Approver',
      size: 180,
      cell: ({ row }) => (
        <span className='text-dark fw-semibold fs-6'>{empName(row.original.originalApprover)}</span>
      ),
    },
    {
      accessorKey: 'delegateTo',
      header: 'Delegate To',
      size: 180,
      cell: ({ row }) => (
        <span className='text-dark fw-semibold fs-6'>{empName(row.original.delegateTo)}</span>
      ),
    },
    {
      accessorKey: 'startDate',
      header: 'Start',
      size: 110,
      cell: ({ row }) => <span className='text-muted fs-7'>{formatDate(row.original.startDate)}</span>,
    },
    {
      accessorKey: 'endDate',
      header: 'End',
      size: 110,
      cell: ({ row }) => <span className='text-muted fs-7'>{formatDate(row.original.endDate)}</span>,
    },
    {
      accessorKey: 'reason',
      header: 'Reason',
      size: 220,
      cell: ({ row }) => (
        <span className='text-muted fs-7'>{row.original.reason || '—'}</span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      size: 110,
      cell: ({ row }) => {
        const d = row.original;
        const now = new Date();
        const inWindow = new Date(d.startDate) <= now && now <= new Date(d.endDate);
        if (!d.isActive) {
          return <ToneChip dense tone='danger' label='Cancelled' />;
        }
        if (inWindow) {
          return <ToneChip dense tone='success' label='Active' />;
        }
        if (new Date(d.startDate) > now) {
          return <ToneChip dense tone='cyan' label='Upcoming' />;
        }
        return <ToneChip dense tone='warning' label='Expired' />;
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      size: 100,
      enableSorting: false,
      meta: { export: false, pin: 'end' },
      cell: ({ row }) => {
        const d = row.original;
        if (!d.isActive) return null;
        const isCancelling = cancellingId === d.id;
        return (
          <Button variant="tinted" size="sm" type="button"
            className="[--tint:var(--cta-danger)]"
            disabled={isCancelling}
            onClick={() => handleCancel(d.id)}
          >
            {isCancelling ? <span className='spinner-border spinner-border-sm' /> : <X className="size-4" aria-hidden />}
            Cancel
          </Button>
        );
      },
    },
  ], [cancellingId]);

  if (!canManage) {
    return (
      <div className='card'>
        <div className='card-body d-flex flex-column align-items-center justify-content-center py-20'>
          <Lock className='mb-4 size-10 text-muted-foreground' aria-hidden />
          <span className='text-muted fs-6'>You do not have permission to manage delegations.</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className='d-flex align-items-center justify-content-end pt-0 pb-4'>
        <div className='d-flex gap-2'>
          <Button variant="tinted" size="sm" type="button"
            onClick={load}
            disabled={loading}
          >
            <RefreshCw className="size-4" aria-hidden />
            {loading ? 'Refreshing...' : 'Refresh'}
          </Button>
          {mode === 'my' && <Button size="sm" type="button" onClick={() => setShowCreate(true)}>
            <Plus className="size-4" aria-hidden />
            New Delegation
          </Button>}
        </div>
      </div>

      <DataTable
        caption="Delegations"
        columns={columns}
        data={delegations}
        getRowId={(r) => r.id}
        loading={loading}
        stateKey="Delegations"
      />

      <CreateDelegationModal
        show={showCreate}
        employees={employees}
        onClose={() => setShowCreate(false)}
        onCreated={load}
      />
    </>
  );
}

export default DelegationsTable;
