import { FormEvent, useId, useState } from 'react';

import { ConflictNotice } from './ConflictNotice';
import { HeadingFields } from './HeadingFields';
import { FormDialog } from '@/ds/patterns/form-dialog';

import { errorsOf, toInputs, toSave } from './values';
import type { SaveValues } from './use-project-spec';

import type { LeadSpec, SpecHeading, SpecInputs } from './types';

interface SpecHeadingDialogProps {
  heading: SpecHeading;
  spec: LeadSpec;
  onClose: () => void;
  onSave: SaveValues;
  onReload: () => Promise<LeadSpec | null>;
}

const changed = (base: SpecInputs, inputs: SpecInputs) =>
  Object.keys(inputs).filter((id) => JSON.stringify(inputs[id]) !== JSON.stringify(base[id]));

/** Mounted only while open, so the draft starts from the values as they are at that moment. */
export function SpecHeadingDialog({ heading, spec, onClose, onSave, onReload }: SpecHeadingDialogProps) {
  const formId = useId();
  const [base, setBase] = useState<SpecInputs>(() => toInputs([heading], spec.values));
  const [inputs, setInputs] = useState<SpecInputs>(base);
  const [conflict, setConflict] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const errors = errorsOf(heading.items, inputs);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (Object.keys(errors).length) return;
    const ids = changed(base, inputs);
    if (!ids.length) return onClose();

    setSaving(true);
    const result = await onSave(toSave(heading.items.filter((item) => ids.includes(item.id)), inputs));
    setSaving(false);
    if (result.ok) return onClose();
    setConflict(result.conflict);
  };

  // The newly saved values, with the user's own changes laid back over them.
  const reload = async () => {
    const latest = await onReload();
    if (!latest) return false;
    const next = toInputs([heading], latest.values);
    setInputs({ ...next, ...Object.fromEntries(changed(base, inputs).map((id) => [id, inputs[id]])) });
    setBase(next);
    return true;
  };

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title={heading.title} size="lg" formId={formId}
      submitting={saving} hasUnsavedChanges={changed(base, inputs).length > 0}>
      {conflict && <ConflictNotice onReload={reload} />}
      <form id={formId} onSubmit={submit} noValidate>
        <HeadingFields heading={heading} inputs={inputs} onChange={setInputs} errors={errors} />
      </form>
    </FormDialog>
  );
}
