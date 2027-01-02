import { FormEvent, useId, useState } from 'react';
import { Plus } from 'lucide-react';

import { newChoice } from './ChoiceList';
import { HeadingDraft, HeadingEditor, moved } from './HeadingEditor';
import { blankItem } from './ItemEditor';
import { SpecField } from './SpecField';
import { FormDialog } from '@/ds/patterns/form-dialog';
import { toast } from '@/ds/ui/sonner';
import Button from '@/components/common/button/Button';
import { ButtonVariant } from '@/components/common/button/button-variants';

import { saveSpecTemplate } from '@services/project-spec';
import { starterHeadings } from './starter';
import { errorText, newId } from './values';
import { useUnits } from '@/services/units';

import type { Option, SpecHeading, SpecTemplate } from './types';

interface SpecTemplateDialogProps {
  /** Absent when creating. */
  template?: SpecTemplate;
  categories: Option[];
  onClose: () => void;
  onSaved: () => void;
}

const toDrafts = (headings: SpecHeading[]): HeadingDraft[] => headings.map((h) => ({
  id: h.id,
  title: h.title,
  items: h.items.map((i) => ({ id: i.id, label: i.label, type: i.type, unit: i.unit ?? '', choices: i.options.length ? i.options.map(newChoice) : [newChoice()] })),
}));

/** A unit no longer listed is dropped, as its picker shows none. */
const fromDrafts = (drafts: HeadingDraft[], isListed: (unit: string) => boolean): SpecHeading[] => drafts.map((h) => ({
  id: h.id,
  title: h.title.trim(),
  items: h.items.map((i) => ({
    id: i.id,
    label: i.label.trim(),
    type: i.type,
    unit: i.type === 'number' && isListed(i.unit.trim()) ? i.unit.trim() : '',
    options: i.type === 'select' || i.type === 'multi' ? [...new Set(i.choices.map((c) => c.text.trim()).filter(Boolean))] : [],
  })),
}));

const problemsOf = (headings: SpecHeading[]) => {
  const errors: Record<string, string> = {};
  for (const heading of headings) {
    if (!heading.title) errors[heading.id] = 'Required';
    for (const item of heading.items) {
      if (!item.label) errors[item.id] = 'Required';
      if ((item.type === 'select' || item.type === 'multi') && !item.options.length) errors[`${item.id}-choices`] = 'Add at least one option';
    }
  }
  return errors;
};

/** Mounted only while open. The user builds their own headings and items here. */
export function SpecTemplateDialog({ template, categories, onClose, onSaved }: SpecTemplateDialogProps) {
  const formId = useId();
  const { data: units } = useUnits();
  const [name, setName] = useState<string>(template?.name ?? '');
  const [categoryIds, setCategoryIds] = useState<string[]>(template?.categoryIds ?? []);
  const [headings, setHeadings] = useState<HeadingDraft[]>(() => toDrafts(template?.headings ?? []));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  const edit = (next: HeadingDraft[]) => {
    setHeadings(next);
    setDirty(true);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const built = fromDrafts(headings, (unit) => !units || units.some((u) => u.usedInSpecs && u.symbol === unit));
    const problems = { ...problemsOf(built), ...(name.trim() ? {} : { name: 'Required' }) };
    setErrors(problems);
    if (Object.keys(problems).length) return;
    if (!built.length) return void toast.error('Add at least one heading.');

    let message = 'Something went wrong. Please try again.';
    let isError = true;
    setSaving(true);
    try {
      const response = await saveSpecTemplate({ name: name.trim(), categoryIds, headings: built }, template?.id);
      message = response.message || message;
      isError = !!response.hasError;
    } catch (error) {
      message = errorText(error, message);
    } finally {
      setSaving(false);
      if (isError) toast.error(message);
      else toast.success(message);
    }
    if (!isError) onSaved();
  };

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title={template ? 'Edit specification template' : 'New specification template'}
      size="xl" formId={formId} submitting={saving} dirty={dirty}>
      <form id={formId} onSubmit={submit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SpecField id={`${formId}-name`} label="Template name" type="text" required placeholder="e.g. Residential" value={name}
            error={errors.name} onChange={(v) => { setName(String(v)); setDirty(true); }} />
          <SpecField id={`${formId}-types`} label="Project types (none = all)" type="multi" options={categories} value={categoryIds}
            onChange={(v) => { setCategoryIds(v as string[]); setDirty(true); }} />
        </div>

        {headings.map((heading, i) => (
          <HeadingEditor key={heading.id} heading={heading} position={i} total={headings.length} errors={errors}
            onChange={(next) => edit(headings.map((h) => (h.id === heading.id ? next : h)))}
            onMove={(step) => edit(moved(headings, i, step))}
            onRemove={() => edit(headings.filter((h) => h.id !== heading.id))} />
        ))}

        <div className="flex flex-wrap gap-2">
          <Button type="button" startIcon={<Plus />} onClick={() => edit([...headings, { id: newId(), title: '', items: [blankItem()] }])}>Add heading</Button>
          {!headings.length && (
            <Button type="button" variant={ButtonVariant.OUTLINE} onClick={() => edit(toDrafts(starterHeadings()))}>Start from a standard list</Button>
          )}
        </div>
      </form>
    </FormDialog>
  );
}
