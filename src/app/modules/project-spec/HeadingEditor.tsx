import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';

import { blankItem, copyItem, ItemDraft, ItemEditor } from './ItemEditor';
import { SpecField } from './SpecField';
import Button from '@/components/common/button/Button';
import IconButton from '@/components/common/button/IconButton';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';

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

export const moved = <T,>(list: T[], from: number, step: -1 | 1): T[] => {
  const next = [...list];
  [next[from], next[from + step]] = [next[from + step], next[from]];
  return next;
};

/** One section and the question cards under it. */
export function HeadingEditor({ heading, position, total, errors, onChange, onMove, onRemove }: HeadingEditorProps) {
  const items = heading.items;
  const setItems = (next: ItemDraft[]) => onChange({ ...heading, items: next });
  const name = heading.title || `heading ${position + 1}`;

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-muted/40 p-3">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <SpecField id={`${heading.id}-title`} label="Heading" type="text" required placeholder="e.g. Plot & area" value={heading.title}
            error={errors[heading.id]} onChange={(v) => onChange({ ...heading, title: String(v) })} />
        </div>
        <IconButton size={ButtonSize.SM} icon={<ArrowUp />} label={`Move ${name} up`} disabled={position === 0} onClick={() => onMove(-1)} />
        <IconButton size={ButtonSize.SM} icon={<ArrowDown />} label={`Move ${name} down`} disabled={position === total - 1} onClick={() => onMove(1)} />
        <IconButton size={ButtonSize.SM} icon={<Trash2 />} label={`Delete ${name}`} onClick={onRemove} />
      </div>

      {items.map((item, i) => (
        <ItemEditor key={item.id} item={item} position={i} total={items.length} errors={errors}
          onChange={(next) => setItems(items.map((x) => (x.id === item.id ? next : x)))}
          onMove={(step) => setItems(moved(items, i, step))}
          onDuplicate={() => setItems([...items.slice(0, i + 1), copyItem(item), ...items.slice(i + 1)])}
          onRemove={() => setItems(items.filter((x) => x.id !== item.id))} />
      ))}

      <Button type="button" variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} startIcon={<Plus />}
        onClick={() => setItems([...items, blankItem()])}>Add item</Button>
    </section>
  );
}
