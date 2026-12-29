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
import { apiErrorMessage } from '@utils/apiError';
import type { IsoDateRange } from '@/ds/lib/iso-date';
import { useSelector } from 'react-redux';
import { RootState } from '@redux/store';
import { Badge } from '@/ds/ui/badge';
import { FormDialog } from '@/ds/patterns/form-dialog';
import { Button } from '@/ds/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/ds/ui/field';
import { DateRangePickerField } from '@/ds/ui/date-picker-field';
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
  /** The signed-in employee: the default — and for an ordinary approver the ONLY — original approver. */
  currentEmployeeId: string;
  /** Administrators (`approvals.manage.all`) may hand over someone else's approvals; everyone else only their own. */
  canDelegateForOthers: boolean;
  onClose: () => void;
  onCreated: () => void;
}

function empOptionLabel(e: EmployeeOption): string {
  return e.employeeCode ? `${e.name} (${e.employeeCode})` : e.name;
}

function CreateDelegationModal({ show, employees, currentEmployeeId, canDelegateForOthers, onClose, onCreated }: CreateModalProps) {
  const formId = useId();
  const [originalId, setOriginalId] = useState(currentEmployeeId);
  const [delegateId, setDelegateId] = useState('');
  const [dates, setDates] = useState<IsoDateRange | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [attempted, setAttempted] = useState(false);

  useEffect(() => {
    if (!show) {
      setOriginalId(currentEmployeeId);
      setDelegateId('');
      setDates(null);
      setReason('');
      setAttempted(false);
    }
  }, [show, currentEmployeeId]);

  const originalItems = useMemo(
    () =>
      employees
        .filter((e) => canDelegateForOthers || e.id === currentEmployeeId)
        .map((e) => ({ value: e.id, label: empOptionLabel(e) })),
    [employees, canDelegateForOthers, currentEmployeeId],
  );
  const delegateItems = useMemo(
    () =>
      employees
        .filter((e) => e.id !== originalId)
        .map((e) => ({ value: e.id, label: empOptionLabel(e) })),
    [employees, originalId],
  );

  const samePerson = Boolean(originalId && delegateId && originalId === delegateId);
  const isValid = Boolean(originalId && delegateId && dates) && !samePerson;

  const hasUnsavedChanges = Boolean(originalId !== currentEmployeeId || delegateId || dates || reason.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAttempted(true);
    if (!isValid || !dates) return;
    setSubmitting(true);
    try {
      await createApprovalDelegation({
        originalApproverId: originalId,
        delegateToId: delegateId,
        startDate: dates.start,
        endDate: dates.end,
        reason: reason || undefined,
      });
      successConfirmation('Delegation has been created.', 'Created!');
      onCreated();
      onClose();
    } catch (err) {
      errorConfirmation(apiErrorMessage(err, 'Failed to create delegation.'));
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
      hasUnsavedChanges={hasUnsavedChanges}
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
              // An ordinary approver can only hand over their own approvals — the server enforces it, so the
              // field shows who it is rather than offering a choice that would be refused.
              disabled={submitting || !canDelegateForOthers}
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

          <DateRangePickerField
            label="Delegation Period"
            className="sm:col-span-2"
            isRequired
            value={dates}
            isDisabled={submitting}
            isInvalid={attempted && !dates}
            onChange={setDates}
          />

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
  // Delegation is self-service: any approver manages their OWN cover. `approvals.manage.all` (administrators)
  // widens that to anyone in the organization; the server narrows the list and refuses the rest either way.
  const canDelegate = usePermission('approvals.approve.team');
  const canManageAll = usePermission('approvals.manage.all');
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
    if (!canDelegate) return;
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
  }, [canDelegate, mode, currentEmployeeId]);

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
      errorConfirmation(apiErrorMessage(err, 'Failed to cancel delegation.'));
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
          return <Badge variant='danger'>Cancelled</Badge>;
        }
        if (inWindow) {
          return <Badge variant='success'>Active</Badge>;
        }
        if (new Date(d.startDate) > now) {
          return <Badge variant='cyan'>Upcoming</Badge>;
        }
        return <Badge variant='warning'>Expired</Badge>;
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

  if (!canDelegate) {
    return (
      <div className='card'>
        <div className='card-body d-flex flex-column align-items-center justify-content-center py-20'>
          <Lock className='mb-4 size-10 text-muted-foreground' aria-hidden />
          <span className='text-muted fs-6'>Delegations are available to people who approve requests.</span>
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
        currentEmployeeId={currentEmployeeId}
        canDelegateForOthers={canManageAll}
        onClose={() => setShowCreate(false)}
        onCreated={load}
      />
    </>
  );
}

export default DelegationsTable;
