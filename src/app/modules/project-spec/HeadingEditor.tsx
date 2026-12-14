import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';

import { SpecField } from './SpecField';
import Button from '@/components/common/button/Button';
import IconButton from '@/components/common/button/IconButton';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';

import { newId } from './values';

import type { Option, SpecItemType } from './types';

/** While editing, choices are one comma-separated line. */
export interface ItemDraft {
  id: string;
  label: string;
  type: SpecItemType;
  unit: string;
  choices: string;
}

export interface HeadingDraft {
  id: string;
  title: string;
  items: ItemDraft[];
}

interface HeadingEditorProps {
  heading: HeadingDraft;
  position: number;
  total: number;
  errors: Record<string, string>;
  onChange: (heading: HeadingDraft) => void;
  onMove: (step: -1 | 1) => void;
  onRemove: () => void;
}

const KINDS: Option[] = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'select', label: 'Dropdown (pick one)' },
  { value: 'multi', label: 'Dropdown (pick many)' },
  { value: 'date', label: 'Date' },
  { value: 'bool', label: 'Yes / No' },
];

export const moved = <T,>(list: T[], from: number, step: -1 | 1): T[] => {
  const next = [...list];
  [next[from], next[from + step]] = [next[from + step], next[from]];
  return next;
};

export const blankItem = (): ItemDraft => ({ id: newId(), label: '', type: 'text', unit: '', choices: '' });

/** One heading and the items under it. */
export function HeadingEditor({ heading, position, total, errors, onChange, onMove, onRemove }: HeadingEditorProps) {
  const items = heading.items;
  const setItem = (id: string, patch: Partial<ItemDraft>) =>
    onChange({ ...heading, items: items.map((item) => (item.id === id ? { ...item, ...patch } : item)) });
  const name = heading.title || `heading ${position + 1}`;

  return (
    <section className="space-y-3 rounded-xl border border-border p-3">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <SpecField id={`${heading.id}-title`} label="Heading" type="text" required placeholder="e.g. Plot & area" value={heading.title}
            error={errors[heading.id]} onChange={(v) => onChange({ ...heading, title: String(v) })} />
        </div>
        <IconButton size={ButtonSize.SM} icon={<ArrowUp />} label={`Move ${name} up`} disabled={position === 0} onClick={() => onMove(-1)} />
        <IconButton size={ButtonSize.SM} icon={<ArrowDown />} label={`Move ${name} down`} disabled={position === total - 1} onClick={() => onMove(1)} />
        <IconButton size={ButtonSize.SM} icon={<Trash2 />} label={`Delete ${name}`} onClick={onRemove} />
      </div>

      {items.map((item, i) => {
        const itemName = item.label || `item ${i + 1}`;
        const isList = item.type === 'select' || item.type === 'multi';
        return (
          <div key={item.id} className="grid grid-cols-1 items-end gap-2 border-t border-border pt-3 sm:grid-cols-12">
            <div className="sm:col-span-4">
              <SpecField id={`${item.id}-label`} label="Item name" type="text" required placeholder="e.g. Plot area" value={item.label}
                error={errors[item.id]} onChange={(v) => setItem(item.id, { label: String(v) })} />
            </div>
            <div className="sm:col-span-3">
              <SpecField id={`${item.id}-type`} label="Kind" type="select" required options={KINDS} value={item.type}
                onChange={(v) => setItem(item.id, { type: v as SpecItemType })} />
            </div>
            <div className="sm:col-span-3">
              {item.type === 'number' && (
                <SpecField id={`${item.id}-unit`} label="Unit" type="text" placeholder="sq ft, m, kW" value={item.unit}
                  onChange={(v) => setItem(item.id, { unit: String(v) })} />
              )}
              {isList && (
                <SpecField id={`${item.id}-choices`} label="Choices" type="text" required placeholder="Clay, Sand, Rock" value={item.choices}
                  error={errors[`${item.id}-choices`]} onChange={(v) => setItem(item.id, { choices: String(v) })} />
              )}
            </div>
            <div className="flex justify-end gap-1 sm:col-span-2">
              <IconButton size={ButtonSize.SM} icon={<ArrowUp />} label={`Move ${itemName} up`} disabled={i === 0}
                onClick={() => onChange({ ...heading, items: moved(items, i, -1) })} />
              <IconButton size={ButtonSize.SM} icon={<ArrowDown />} label={`Move ${itemName} down`} disabled={i === items.length - 1}
                onClick={() => onChange({ ...heading, items: moved(items, i, 1) })} />
              <IconButton size={ButtonSize.SM} icon={<Trash2 />} label={`Delete ${itemName}`}
                onClick={() => onChange({ ...heading, items: items.filter((x) => x.id !== item.id) })} />
            </div>
          </div>
        );
      })}

      <Button type="button" variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} startIcon={<Plus />}
        onClick={() => onChange({ ...heading, items: [...items, blankItem()] })}>Add item</Button>
    </section>
  );
}
