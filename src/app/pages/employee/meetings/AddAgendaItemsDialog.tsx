import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';

import { FormDialog } from '@/ds/patterns/form-dialog';
import { AgendaRowsEditor, agendaRowsPayload, blankAgendaRow, type AgendaRow } from './AgendaRowsEditor';

import { createAgendaItem, createAgendaItemsBulk } from '@services/meetingAgendaMom';
import { apiErrorMessage } from '@utils/apiError';
import { useAgendaTaskOptions } from './useAgendaTaskOptions';

interface AddAgendaItemsDialogProps {
  open: boolean;
  meetingId: string;
  projectId: string | null;
  /** Topics already on the meeting — not offered again. */
  existingItems: Array<{ description?: string | null }>;
  /** Under the title, e.g. the meeting's name. */
  description?: string;
  /** Still fetching the meeting: the picker waits. */
  loading?: boolean;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
  onError: (message: string) => void;
}

/** "Add agenda items" — the Agenda page and the calendar's ⋯ menu both open this one. */
export function AddAgendaItemsDialog({
  open, meetingId, projectId, existingItems, description, loading = false, onClose, onSaved, onError,
}: AddAgendaItemsDialogProps) {
  const formId = useId();
  const [rows, setRows] = useState<AgendaRow[]>([]);
  const [saving, setSaving] = useState<boolean>(false);
  useEffect(() => {
    if (open) setRows([blankAgendaRow()]);
  }, [open]);

  const { options, loading: optionsLoading } = useAgendaTaskOptions(projectId);
  const pickerOptions = useMemo(() => {
    const onMeeting = new Set(existingItems.map((i) => String(i.description || '')));
    return options.filter((o) => !onMeeting.has(o.name));
  }, [options, existingItems]);
  const payloads = agendaRowsPayload(rows);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!payloads.length) return;
    setSaving(true);
    try {
      if (payloads.length === 1) await createAgendaItem(meetingId, payloads[0]);
      else await createAgendaItemsBulk(meetingId, payloads);
      onClose();
      await onSaved();
    } catch (err) {
      onError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
      title="Add Agenda Items"
      description={description}
      size="lg"
      formId={formId}
      submitLabel={payloads.length > 1 ? `Add ${payloads.length}` : 'Add'}
      submitting={saving}
      submitDisabled={payloads.length === 0 || loading}
      hasUnsavedChanges={payloads.length > 0}
      // The task picker is MUI: its list portals outside the dialog.
      modal={false}
    >
      <form id={formId} onSubmit={submit}>
        <AgendaRowsEditor
          rows={rows}
          onChange={setRows}
          options={pickerOptions}
          loading={loading || optionsLoading}
          disabled={saving || loading}
        />
      </form>
    </FormDialog>
  );
}
