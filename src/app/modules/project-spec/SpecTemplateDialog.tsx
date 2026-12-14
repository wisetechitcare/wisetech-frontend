import { FormEvent, useId, useState } from 'react';

import { SpecField } from './SpecField';
import { SpecForm } from './SpecForm';
import { FormDialog } from '@/ds/patterns/form-dialog';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/ds/ui/accordion';
import { toast } from '@/ds/ui/sonner';
import Button from '@/components/common/button/Button';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';

import { saveSpecTemplate } from '@services/project-spec';
import { CARDS } from './cards';
import { toColumns, toDraft, validateDraft } from './draft';
import { cardItems, filterCard } from './template';

import type { AreaUnit, Draft, FieldDef, FieldErrors, Option, SpecTemplate, SpecTemplateInput } from './types';

interface SpecTemplateDialogProps {
  /** Absent when creating. */
  template?: SpecTemplate;
  categories: Option[];
  onClose: () => void;
  onSaved: () => void;
}

const AREA_UNIT_FIELD: FieldDef = {
  key: 'areaUnit', label: 'Areas are in', type: 'select', required: true,
  options: [{ value: 'SQFT', label: 'sq ft' }, { value: 'SQM', label: 'sq m' }],
};

/** Mounted only while open. Tick the items a project type uses; starting values are optional. */
export function SpecTemplateDialog({ template, categories, onClose, onSaved }: SpecTemplateDialogProps) {
  const formId = useId();
  const [name, setName] = useState<string>(template?.name ?? '');
  const [categoryIds, setCategoryIds] = useState<string[]>(template?.categoryIds ?? []);
  const [areaUnit, setAreaUnit] = useState<AreaUnit>(template?.areaUnit ?? 'SQFT');
  const [fields, setFields] = useState<string[]>(template?.fields ?? []);
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(CARDS.map((card) => [card.section, toDraft(card, template?.defaults[card.section] ?? {})])));
  const [errors, setErrors] = useState<Record<string, FieldErrors>>({});
  const [nameError, setNameError] = useState<string>('');
  const [dirty, setDirty] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  const ticked = new Set(fields);
  const cards = CARDS.map((card) => ({
    card,
    items: cardItems(card),
    chosen: filterCard(card, (path) => ticked.has(path.join('.'))),
  }));

  const pickFields = (next: string[]) => {
    setFields(next);
    setDirty(true);
  };
  const chosenCards = cards.flatMap(({ card, chosen }) => (chosen ? [{ card, chosen }] : []));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problems: Record<string, FieldErrors> = {};
    const defaults: SpecTemplateInput['defaults'] = {};
    for (const { card, chosen } of cards) {
      if (!chosen) continue;
      const found = validateDraft(chosen, drafts[card.section], {});
      // A starting value is optional, so an empty "required" box is only a problem inside a row.
      if (Object.keys(found).length) problems[card.section] = found;
      const values = Object.fromEntries(Object.entries(toColumns(chosen, drafts[card.section])).filter(([, v]) => v !== null));
      defaults[card.section] = values;
    }
    setErrors(problems);
    setNameError(name.trim() ? '' : 'Required');
    if (!name.trim() || Object.keys(problems).length) return;
    if (!fields.length) return void toast.error('Tick at least one item.');

    let message = 'Something went wrong. Please try again.';
    let isError = true;
    setSaving(true);
    try {
      const response = await saveSpecTemplate({ name: name.trim(), categoryIds, fields, defaults, areaUnit }, template?.id);
      message = response.message || message;
      isError = !!response.hasError;
    } catch (error) {
      message = (error as { response?: { data?: { detail?: string; message?: string } } }).response?.data?.detail || message;
    } finally {
      setSaving(false);
      if (isError) toast.error(message);
      else toast.success(message);
    }
    if (!isError) onSaved();
  };

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={template ? 'Edit specification template' : 'New specification template'}
      size="xl"
      formId={formId}
      submitting={saving}
      dirty={dirty}
    >
      <form id={formId} onSubmit={submit} noValidate className="space-y-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SpecField field={{ key: 'name', label: 'Name', type: 'text', required: true, max: 150 }} id={`${formId}-name`} value={name}
            areaUnit={areaUnit} error={nameError} onChange={(v) => { setName(String(v)); setDirty(true); }} />
          <SpecField field={AREA_UNIT_FIELD} id={`${formId}-unit`} value={areaUnit} areaUnit={areaUnit}
            onChange={(v) => { setAreaUnit(v as AreaUnit); setDirty(true); }} />
          <div className="col-span-full">
            <SpecField field={{ key: 'categoryIds', label: 'Offer for project types (none = all)', type: 'multi', options: categories }}
              id={`${formId}-categories`} value={categoryIds} areaUnit={areaUnit}
              onChange={(v) => { setCategoryIds(v as string[]); setDirty(true); }} />
          </div>
        </div>

        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">What to show</h3>
              <p className="text-sm text-muted-foreground">Pick the items this kind of project needs. {fields.length} selected.</p>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant={ButtonVariant.OUTLINE} size={ButtonSize.SM}
                onClick={() => pickFields(cards.flatMap((c) => c.items.map((i) => i.value)))}>Select everything</Button>
              <Button type="button" variant={ButtonVariant.GHOST} size={ButtonSize.SM} disabled={!fields.length} onClick={() => pickFields([])}>Clear all</Button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {cards.map(({ card, items }) => (
              <SpecField key={card.section} field={{ key: card.section, label: card.title, type: 'multi', options: items }} id={`${formId}-${card.section}`}
                value={items.map((i) => i.value).filter((key) => ticked.has(key))} areaUnit={areaUnit}
                onChange={(v) => pickFields([...fields.filter((key) => !items.some((i) => i.value === key)), ...(v as string[])])} />
            ))}
          </div>
        </section>

        {chosenCards.length > 0 && (
          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Starting values (optional)</h3>
              <p className="text-sm text-muted-foreground">Filled in automatically when the template is picked. Leave empty to type them on each lead.</p>
            </div>
            <Accordion>
              {chosenCards.map(({ card, chosen }) => (
                <AccordionItem key={card.section} value={card.section}>
                  <AccordionTrigger>
                    {card.title}
                    {errors[card.section] && <span role="alert" className="text-destructive">Check these values</span>}
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="p-1">
                      <SpecForm card={chosen} draft={drafts[card.section]} areaUnit={areaUnit} errors={errors[card.section] ?? {}}
                        onChange={(next) => { setDrafts({ ...drafts, [card.section]: next }); setDirty(true); }} />
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>
        )}
      </form>
    </FormDialog>
  );
}
