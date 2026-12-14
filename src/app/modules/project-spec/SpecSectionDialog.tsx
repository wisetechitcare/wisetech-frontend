import { FormEvent, useId, useState } from 'react';

import { ConflictNotice } from './ConflictNotice';
import { SpecForm } from './SpecForm';
import { FormDialog } from '@/ds/patterns/form-dialog';

import { changedColumns, rebase, toDraft, validateDraft } from './draft';
import type { SaveSection } from './use-project-spec';

import type { CardDef, Draft, FieldErrors, ProjectSpec } from './types';

interface SpecSectionDialogProps {
  card: CardDef;
  spec: ProjectSpec;
  onClose: () => void;
  onSave: SaveSection;
  onReload: () => Promise<ProjectSpec | null>;
}

/** Mounted only while open, so the draft starts from the sheet as it is at that moment. */
export function SpecSectionDialog({ card, spec, onClose, onSave, onReload }: SpecSectionDialogProps) {
  const formId = useId();
  const [base, setBase] = useState<Draft>(() => toDraft(card, spec));
  const [draft, setDraft] = useState<Draft>(base);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [conflict, setConflict] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problems = validateDraft(card, draft, spec);
    setErrors(problems);
    if (Object.keys(problems).length) return;
    const changes = changedColumns(card, base, draft);
    if (!Object.keys(changes).length) return onClose();

    setSaving(true);
    const result = await onSave(card.section, changes);
    setSaving(false);
    if (result.ok) return onClose();
    setConflict(result.conflict);
    setErrors(result.fieldErrors);
  };

  const reload = async () => {
    const latest = await onReload();
    if (!latest) return false;
    const next = toDraft(card, latest);
    setDraft(rebase(card, base, draft, next));
    setBase(next);
    return true;
  };

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={card.title}
      size="xl"
      formId={formId}
      submitting={saving}
      dirty={Object.keys(changedColumns(card, base, draft)).length > 0}
    >
      {conflict && <ConflictNotice onReload={reload} />}
      <form id={formId} onSubmit={submit} noValidate>
        <SpecForm card={card} draft={draft} onChange={setDraft} areaUnit={spec.areaUnit} errors={errors} />
      </form>
    </FormDialog>
  );
}
