import { ArrowDown, ArrowUp, Copy, Trash2 } from 'lucide-react';

import { Choice, ChoiceList, newChoice } from './ChoiceList';
import { SpecField } from './SpecField';
import { SearchSelect } from '@/ds/patterns/search-select';
import IconButton from '@/components/common/button/IconButton';
import { ButtonSize } from '@/components/common/button/button-variants';

import { newId } from './values';
import { useUnits } from '@/services/units';

import type { Option, SpecItemType } from './types';

export interface ItemDraft {
  id: string;
  label: string;
  type: SpecItemType;
  unit: string;
  choices: Choice[];
}

interface ItemEditorProps {
  item: ItemDraft;
  position: number;
  total: number;
  errors: Record<string, string>;
  onChange: (item: ItemDraft) => void;
  onMove: (step: -1 | 1) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

const KINDS: Option[] = [
  { value: 'text', label: 'Short answer' },
  { value: 'number', label: 'Number' },
  { value: 'select', label: 'Dropdown' },
  { value: 'multi', label: 'Checkboxes' },
  { value: 'date', label: 'Date' },
  { value: 'bool', label: 'Yes / No' },
];

const PREVIEW: Partial<Record<SpecItemType, string>> = {
  text: 'Short answer text',
  date: 'Day, month, year',
  bool: 'Yes or No',
};

export const blankItem = (): ItemDraft => ({ id: newId(), label: '', type: 'text', unit: '', choices: [newChoice()] });

export const copyItem = (item: ItemDraft): ItemDraft => ({ ...item, id: newId(), choices: item.choices.map((c) => newChoice(c.text)) });

/** One question card: its name, its kind, and what the answer will look like. */
export function ItemEditor({ item, position, total, errors, onChange, onMove, onDuplicate, onRemove }: ItemEditorProps) {
  const name = item.label || `item ${position + 1}`;
  const { data: units = [] } = useUnits();
  const unitOptions = units.filter((u) => u.usedInSpecs).map((u) => ({ value: u.symbol, label: `${u.name} (${u.symbol})` }));
  const isList = item.type === 'select' || item.type === 'multi';

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-3">
      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-12">
        <div className="sm:col-span-8">
          <SpecField id={`${item.id}-label`} label="Item name" type="text" required placeholder="e.g. Plot area" value={item.label}
            error={errors[item.id]} onChange={(v) => onChange({ ...item, label: String(v) })} />
        </div>
        <div className="sm:col-span-4">
          <SpecField id={`${item.id}-type`} label="Answer type" type="select" required options={KINDS} value={item.type}
            onChange={(v) => onChange({ ...item, type: v as SpecItemType })} />
        </div>
      </div>

      {isList && (
        <ChoiceList choices={item.choices} many={item.type === 'multi'} error={errors[`${item.id}-choices`]}
          onChange={(choices) => onChange({ ...item, choices })} />
      )}
      {item.type === 'number' && (
        <div className="sm:w-1/2">
          <SearchSelect id={`${item.id}-unit`} label="Unit (optional)" placeholder="Search units" options={unitOptions}
            value={item.unit} onValueChange={(v) => onChange({ ...item, unit: v ?? '' })} />
        </div>
      )}
      {PREVIEW[item.type] && <p className="text-sm text-muted-foreground">{PREVIEW[item.type]}</p>}

      <div className="flex justify-end gap-1 border-t border-border pt-2">
        <IconButton size={ButtonSize.SM} icon={<ArrowUp />} label={`Move ${name} up`} disabled={position === 0} onClick={() => onMove(-1)} />
        <IconButton size={ButtonSize.SM} icon={<ArrowDown />} label={`Move ${name} down`} disabled={position === total - 1} onClick={() => onMove(1)} />
        <IconButton size={ButtonSize.SM} icon={<Copy />} label={`Duplicate ${name}`} onClick={onDuplicate} />
        <IconButton size={ButtonSize.SM} icon={<Trash2 />} label={`Delete ${name}`} onClick={onRemove} />
      </div>
    </div>
  );
}
