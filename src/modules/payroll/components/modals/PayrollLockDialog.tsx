import { useEffect, useId, useMemo, useState } from 'react';
import { Lock, Unlock } from 'lucide-react';

import { FormDialog } from '@/ds/patterns/form-dialog';
import { ChoiceCards, type ChoiceOption } from '@/ds/patterns/choice-cards';
import { FieldShell } from '@/ds/ui/field';
import { Textarea } from '@/ds/ui/textarea';
import { toast } from '@app/modules/common/components/ui/feedback';

import { payrollService, type PayrollLedger } from '@modules/payroll/services/payrollService';
import { apiErrorMessage } from '@utils/apiError';

export enum PayrollLockMode {
  LOCK = 'lock',
  UNLOCK = 'unlock',
}

const ALL_COMPANIES = 'ALL';

const COPY: Record<PayrollLockMode, { title: string; submit: string; done: string; intro: string }> = {
  [PayrollLockMode.LOCK]: {
    title: 'Lock Payroll',
    submit: 'Lock',
    done: 'locked',
    intro: 'Salary records become immutable — config changes will not affect this month. You can unlock later with a reason.',
  },
  [PayrollLockMode.UNLOCK]: {
    title: 'Unlock Payroll',
    submit: 'Unlock',
    done: 'unlocked',
    intro: 'Unlocked records can be regenerated and will reflect current config.',
  },
};

interface PayrollLockDialogProps {
  /** Closed when null. */
  mode: PayrollLockMode | null;
  /** The month's payroll headers, one per company. */
  payrolls: PayrollLedger[];
  monthLabel: string;
  onClose: () => void;
  /** Runs after any write, including a partial one, so the page reflects what changed. */
  onDone: () => Promise<void> | void;
}

const companyName = (payroll: PayrollLedger): string => payroll.company?.name ?? 'Company';

const recordsLabel = (count: number): string => `${count} salary record${count === 1 ? '' : 's'}`;

/**
 * Lock or unlock a month company by company. Generating covers every company in the family but
 * writes one payroll per company, and each is locked on its own, so this asks which: one of them
 * or all.
 */
export function PayrollLockDialog({ mode, payrolls, monthLabel, onClose, onDone }: PayrollLockDialogProps) {
  const formId = useId();
  const [choice, setChoice] = useState<string>(ALL_COMPANIES);
  const [reason, setReason] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const candidates = useMemo(
    () => payrolls.filter((p) => (mode === PayrollLockMode.LOCK ? !p.lockedAt : Boolean(p.lockedAt))),
    [payrolls, mode],
  );

  useEffect(() => {
    if (!mode) return;
    setChoice(candidates.length > 1 ? ALL_COMPANIES : candidates[0]?.id ?? ALL_COMPANIES);
    setReason('');
  }, [mode, candidates]);

  const options = useMemo<ChoiceOption<string>[]>(() => {
    const perCompany = candidates.map((p) => ({
      value: p.id,
      label: companyName(p),
      description: recordsLabel(p.employeeCount),
    }));
    if (candidates.length < 2) return perCompany;
    const total = candidates.reduce((sum, p) => sum + p.employeeCount, 0);
    return [...perCompany, { value: ALL_COMPANIES, label: 'All companies', description: recordsLabel(total) }];
  }, [candidates]);

  if (!mode) return null;
  const copy = COPY[mode];
  const isUnlock = mode === PayrollLockMode.UNLOCK;
  const targets = choice === ALL_COMPANIES ? candidates : candidates.filter((p) => p.id === choice);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!targets.length || (isUnlock && !reason.trim())) return;

    setSubmitting(true);
    let message = `Could not ${copy.submit.toLowerCase()} the payroll. Please try again.`;
    let isError = true;
    let count = 0;
    const finished: string[] = [];
    let current: PayrollLedger | null = null;

    try {
      for (const payroll of targets) {
        current = payroll;
        const response = isUnlock
          ? await payrollService.unlockPayroll(payroll.id, reason.trim())
          : await payrollService.lockPayroll(payroll.id);
        count += Number(response?.data?.lockedCount ?? response?.data?.unlockedCount ?? 0);
        finished.push(companyName(payroll));
      }
      isError = false;
      message = `${recordsLabel(count)} ${copy.done} for ${monthLabel} (${finished.join(', ')}).`;
    } catch (error) {
      const reasonText = apiErrorMessage(error, message);
      message = finished.length && current
        ? `${finished.join(', ')} ${copy.done}. ${companyName(current)}: ${reasonText}`
        : reasonText;
    } finally {
      toast({
        icon: isError ? 'error' : 'success',
        title: isError ? `${copy.submit} Failed` : `Payroll ${copy.submit}ed`,
        text: message,
      });
      setSubmitting(false);
      if (finished.length) await onDone();
      if (!isError) onClose();
    }
  };

  return (
    <FormDialog
      open
      onOpenChange={(next) => { if (!next && !submitting) onClose(); }}
      title={copy.title}
      description={monthLabel}
      icon={isUnlock ? <Unlock /> : <Lock />}
      formId={formId}
      submitLabel={copy.submit}
      submitting={submitting}
      submitDisabled={!targets.length || (isUnlock && !reason.trim())}
      hasUnsavedChanges={reason.trim() !== ''}
      size="sm"
    >
      <form id={formId} noValidate onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-muted-foreground">{copy.intro}</p>
        {options.length > 1 ? (
          <ChoiceCards<string>
            label="Which company?"
            value={choice}
            onValueChange={setChoice}
            options={options}
            columns={1}
            disabled={submitting}
          />
        ) : (
          candidates[0] && (
            <p className="text-sm">
              <span className="font-medium">{companyName(candidates[0])}</span>
              {' · '}
              {recordsLabel(candidates[0].employeeCount)}
            </p>
          )
        )}
        {isUnlock && (
          <FieldShell label="Reason" htmlFor={`${formId}-reason`} hint="Recorded with the unlock.">
            {(a11y) => (
              <Textarea
                id={`${formId}-reason`}
                {...a11y}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for unlocking…"
                disabled={submitting}
              />
            )}
          </FieldShell>
        )}
      </form>
    </FormDialog>
  );
}

export default PayrollLockDialog;
