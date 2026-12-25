import { createContext, useContext } from 'react';
import { Pencil, RotateCcw, Trash2 } from 'lucide-react';

import IconButton from '@/components/common/button/IconButton';

import { ButtonVariant } from '@/components/common/button/button-variants';
import type { ItemRow } from '@/services/purchase';

/** All that the actions need of an item. */
export type ItemRef = Pick<ItemRow, 'id' | 'version' | 'name'>;

/** Each one only for someone who may do it. */
export interface ItemActionHandlers {
  onEdit?: (item: ItemRef) => void;
  onDelete?: (item: ItemRef) => void;
  onRestore?: (item: ItemRef) => void;
  /** The item being opened or restored. */
  busyId?: string;
}

/** A context, as the table's columns must stay the same ones: new columns would remount every cell. */
export const ItemActionsContext = createContext<ItemActionHandlers>({});

export default function ItemActions({ item }: { item: ItemRow }) {
  const { onEdit, onDelete, onRestore, busyId } = useContext(ItemActionsContext);
  const busy = busyId === item.id;
  if (!onEdit && !onDelete && !onRestore) return null;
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
          type="button" variant={ButtonVariant.TINTED} icon={<Trash2 />} label={`Delete ${item.name}`} tooltip
          className="[--tint:var(--cta-danger)]" onClick={() => onDelete(item)}
        />
      )}
      {onRestore && (
        <IconButton
          type="button" variant={ButtonVariant.TINTED} icon={<RotateCcw />} label={`Restore ${item.name}`} tooltip
          loading={busy} onClick={() => onRestore(item)}
        />
      )}
    </div>
  );
}
