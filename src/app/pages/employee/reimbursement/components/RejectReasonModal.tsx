import { useEffect, useState } from 'react';
import { CircleQuestionMark, CircleX } from 'lucide-react';

import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/ds/ui/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ds/ui/select';
import { Textarea } from '@/ds/ui/textarea';
import { FormDialog } from '@/ds/patterns/form-dialog';

import { fetchQueryTopics, OTHER_TOPIC, type QueryTopic } from '@services/reimbursementQueries';

interface RejectReasonModalProps {
  show: boolean;
  onClose: () => void;
  onConfirm: (reason: string, category?: string) => void;
  submitting: boolean;
  title?: string;
  /**
   * Which outcome is being written. Rejection ends the request; a question returns it to the
   * employee still alive.
   *
   * The modal used to take only a `title`, so "Ask for more information" opened a dialog whose
   * every other word said rejection — the label, the placeholder, the hint and a red "Confirm
   * Rejection" button. An approver reading that could reasonably believe they were about to
   * reject the claim, which is the opposite of what the button does.
   */
  variant?: 'reject' | 'request-info';
  /** Narrows the topic list — a batch question is not about one expense's receipt. */
  scope?: 'REQUEST' | 'BATCH';
}

const REASON_COPY = {
  reject: {
    title: 'Reject Request',
    label: 'Reason for Rejection',
    placeholder: 'Describe why this request is being rejected…',
    hint: 'The employee sees this.',
    confirm: 'Confirm Rejection',
  },
  'request-info': {
    title: 'Ask a Question',
    label: 'What Do You Need to Know?',
    placeholder: 'e.g. Which client visit was this taxi for? Please attach the receipt.',
    hint: 'This opens a conversation with the employee. The expense stays where it is — it is not rejected, and approval does not restart.',
    confirm: 'Send Question',
  },
};

/**
 * Rejection reason / question composer — the kit FormDialog (small): a topic, the text, and one
 * Send / Confirm button (red for a rejection). Enter in the form submits it; the dialog stacks
 * above the batch dialog that raised it.
 */
export function RejectReasonModal({
  show, onClose, onConfirm, submitting, title, variant = 'reject', scope = 'REQUEST',
}: RejectReasonModalProps) {
  const [reason, setReason] = useState('');
  // Filing the outcome under a topic is what makes "3 missing receipts this month" answerable
  // later — for a rejection as much as for a question.
  //
  // The list is the admin-managed master (Reimbursement Configuration → Question Topics), with
  // "Something else" appended: it is never a master row, so it cannot be renamed or deleted away.
  const [category, setCategory] = useState(OTHER_TOPIC);
  const [topics, setTopics] = useState<QueryTopic[]>([]);
  const copy = REASON_COPY[variant];
  const trimmed = reason.trim();

  const isQuestion = variant === 'request-info';
  // Only "Something else" needs prose — every other topic already states what this is about, and
  // it is what gets sent as the text when the box is left empty.
  const needsText = category === OTHER_TOPIC;
  const text = trimmed || category;
  const topicItems = [...topics.map((t) => ({ value: t.label, label: t.label })), { value: OTHER_TOPIC, label: OTHER_TOPIC }];
  const formId = 'reimbursement-reason-form';

  useEffect(() => {
    if (!show) { setReason(''); setCategory(OTHER_TOPIC); return; }
    // A failed load leaves the picker with "Something else" alone, which still sends.
    fetchQueryTopics()
      .then((all) => setTopics(all.filter((t) => t.scope === 'BOTH' || t.scope === scope)))
      .catch(() => setTopics([]));
  }, [show, scope]);

  return (
    <FormDialog
      open={show}
      onOpenChange={(open) => { if (!open) onClose(); }}
      size="sm"
      title={title ?? copy.title}
      icon={variant === 'reject' ? <CircleX /> : <CircleQuestionMark />}
      tone={variant === 'reject' ? 'danger' : 'brand'}
      formId={formId}
      submitLabel={copy.confirm}
      submitVariant={variant === 'reject' ? 'destructive' : 'default'}
      submitting={submitting}
      submitDisabled={needsText && !trimmed}
    >
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault();
          if (submitting || (needsText && !trimmed)) return;
          // Empty box + a real topic → the topic IS the text. Every caller downstream (batch
          // reject, reject-all, the approvals queue) still receives non-empty prose, so none of
          // them needed a second code path for "optional".
          onConfirm(text, isQuestion ? category : undefined);
        }}
      >
        <FieldGroup className="gap-6 pt-2">
          <Field>
            <FieldLabel htmlFor="reason-topic">What Is This About?</FieldLabel>
            <Select items={topicItems} value={category} onValueChange={(v) => setCategory(String(v))} disabled={submitting}>
              <SelectTrigger id="reason-topic" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {topicItems.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="reason-text">{needsText ? copy.label : `${copy.label} (Optional)`}</FieldLabel>
            <Textarea
              id="reason-text"
              autoFocus
              rows={4}
              placeholder={copy.placeholder}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={submitting}
            />
            <FieldDescription>{needsText ? copy.hint : `Optional — “${category}” is what the employee sees. ${copy.hint}`}</FieldDescription>
          </Field>
        </FieldGroup>
      </form>
    </FormDialog>
  );
}
