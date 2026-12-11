import { useEffect, useId, useState } from 'react';
import { MessageCircleQuestion, ShieldX } from 'lucide-react';

import ApprovalStatusTracker from '@pages/approvals/ApprovalStatusTracker';
import { FormDialog } from '@/ds/patterns/form-dialog';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/ds/ui/field';
import { Textarea } from '@/ds/ui/textarea';

interface RejectModalProps {
  /** The single request being decided; only its instance id is read (for the progress tracker). */
  step: { instance: { id: string } } | null;
  /** Bulk reject: how many selected requests the one reason applies to (opens without a step). */
  bulkCount?: number;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  submitting: boolean;
  /**
   * 'reject' ends the request. 'request-info' asks the employee a question and leaves it alive.
   *
   * Both need free text and both need the approval context above it, so they are one component
   * with two vocabularies rather than two near-identical modals that drift apart.
   */
  variant?: 'reject' | 'request-info';
}

const MODAL_COPY = {
  reject: {
    title: 'Reject Request',
    label: 'Reason for Rejection',
    placeholder: 'Describe why this request is being rejected…',
    hint: 'A rejection reason is required.',
    confirm: 'Confirm Rejection',
    submitVariant: 'destructive' as const,
    tone: 'danger' as const,
    icon: <ShieldX aria-hidden />,
  },
  'request-info': {
    title: 'Ask for more information',
    label: 'What do you need to know?',
    placeholder: 'e.g. Which client visit was this taxi for? Please attach the receipt.',
    hint: 'A question is required — it is what the employee sees.',
    confirm: 'Send question',
    submitVariant: 'default' as const,
    tone: 'warning' as const,
    icon: <MessageCircleQuestion aria-hidden />,
  },
};

export function RejectModal({ step, bulkCount = 0, onClose, onConfirm, submitting, variant = 'reject' }: RejectModalProps) {
  const formId = useId();
  const [reason, setReason] = useState('');
  const copy = MODAL_COPY[variant];
  const trimmed = reason.trim();
  const canSubmit = trimmed.length > 0 && !submitting;
  const open = !!step || bulkCount > 0;
  const isBulk = !step && bulkCount > 0;

  useEffect(() => { if (!open) setReason(''); }, [open]);

  return (
    <FormDialog
      open={open}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={isBulk ? `Reject ${bulkCount} Request${bulkCount === 1 ? '' : 's'}` : copy.title}
      description={isBulk
        ? 'The same reason is saved on each request and sent to each employee'
        : 'This note is saved on the approval trail'}
      icon={copy.icon}
      tone={copy.tone}
      size="lg"
      formId={formId}
      submitLabel={copy.confirm}
      submitVariant={copy.submitVariant}
      submitting={submitting}
      submitDisabled={!canSubmit}
      dirty={trimmed.length > 0}
    >
      <form
        id={formId}
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!canSubmit) return;
          onConfirm(trimmed);
        }}
      >
        {open ? (
          <>
            {step ? (
              <div className="rounded-lg border border-border bg-muted/40 px-4 py-3.5">
                <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Approval Progress
                </p>
                <ApprovalStatusTracker instanceId={step.instance.id} compact />
              </div>
            ) : null}

            <FieldGroup>
              <Field>
                <FieldLabel htmlFor={`${formId}-reason`}>
                  {copy.label} <span className="text-destructive">*</span>
                </FieldLabel>
                <Textarea
                  id={`${formId}-reason`}
                  rows={3}
                  placeholder={copy.placeholder}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  disabled={submitting}
                />
                {!trimmed ? <FieldDescription>{copy.hint}</FieldDescription> : null}
              </Field>
            </FieldGroup>
          </>
        ) : null}
      </form>
    </FormDialog>
  );
}
