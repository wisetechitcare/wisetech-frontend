import { createContext, useContext } from 'react';
import { Archive, ArchiveRestore, Pencil } from 'lucide-react';

import Button from '@/components/common/button/Button';
import IconButton from '@/components/common/button/IconButton';
import ItemLabelMenu from './ItemLabelMenu';

import { ButtonVariant } from '@/components/common/button/button-variants';
import { ItemType } from './item-form';
import { cn } from '@/lib/utils';
import type { ItemRow } from '@/services/purchase';

/** All that the actions need of an item. */
export type ItemRef = Pick<ItemRow, 'id' | 'version' | 'name'>;

/** Each one only for someone who may do it. */
export interface ItemActionHandlers {
  onEdit?: (item: ItemRef) => void;
  /** Archives it: no item is ever deleted, as its code must stay known. */
  onDelete?: (item: ItemRef) => void;
  /** Takes it out of the archive. */
  onRestore?: (item: ItemRef) => void;
  /** The item being opened or restored. */
  busyId?: string;
}

/** A context, as the table's columns must stay the same ones: new columns would remount every cell. */
export const ItemActionsContext = createContext<ItemActionHandlers>({});

/** The same actions as buttons with words, sharing the width: on a phone's card and on the item's own page. */
export function ItemButtons({ item, className }: { item: ItemRef; className?: string }) {
  const { onEdit, onDelete, onRestore, busyId } = useContext(ItemActionsContext);
  const busy = busyId === item.id;
  if (!onEdit && !onDelete && !onRestore) return null;
  return (
    <div className={cn('flex gap-2', className)}>
      {onEdit && (
        <Button
          type="button" variant={ButtonVariant.TINTED} startIcon={<Pencil />} aria-label={`Edit ${item.name}`}
          className="flex-1" loading={busy} onClick={() => onEdit(item)}
        >
          Edit
        </Button>
      )}
      {onDelete && (
        <Button
          type="button" variant={ButtonVariant.TINTED} startIcon={<Archive />} aria-label={`Archive ${item.name}`}
          className="flex-1 [--tint:var(--warning)]" onClick={() => onDelete(item)}
        >
          Archive
        </Button>
      )}
      {onRestore && (
        <Button
          type="button" variant={ButtonVariant.TINTED} startIcon={<ArchiveRestore />} aria-label={`Restore ${item.name}`}
          className="flex-1" loading={busy} onClick={() => onRestore(item)}
        >
          Restore
        </Button>
      )}
    </div>
  );
}

export default function ItemActions({ item }: { item: ItemRow }) {
  const { onEdit, onDelete, onRestore, busyId } = useContext(ItemActionsContext);
  const busy = busyId === item.id;
  return (
    <div className="flex gap-2">
      {onEdit && (
        <IconButton
          type="button" variant={ButtonVariant.TINTED} icon={<Pencil />} label={`Edit ${item.name}`} tooltip
          loading={busy} onClick={() => onEdit(item)}
        />
      )}
      {onDelete && (
        <IconButton
          type="button" variant={ButtonVariant.TINTED} icon={<Archive />} label={`Archive ${item.name}`} tooltip
          className="[--tint:var(--warning)]" onClick={() => onDelete(item)}
        />
      )}
      {onRestore && (
        <IconButton
          type="button" variant={ButtonVariant.TINTED} icon={<ArchiveRestore />} label={`Restore ${item.name}`} tooltip
          loading={busy} onClick={() => onRestore(item)}
        />
      )}
      {item.type === ItemType.MATERIAL && <ItemLabelMenu item={item} />}
    </div>
  );
}
