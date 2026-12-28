import { useState } from 'react';
import { Package, Wrench } from 'lucide-react';

import ItemImageDialog from './ItemImageDialog';

import { ItemType } from './item-form';
import { LabourIcon } from './labour-icon';
import { itemImageUrl, type ItemRow } from '@/services/purchase';

const PLACEHOLDER = { [ItemType.MATERIAL]: Package, [ItemType.SERVICE]: Wrench, [ItemType.LABOUR]: LabourIcon };

/** The item's picture, large enough to know it by. A click shows the whole of it. */
export default function ItemImage({ item }: { item: Pick<ItemRow, 'name' | 'type' | 'imageId'> }) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  // The id, so that a later picture gets its own chance.
  const [failedId, setFailedId] = useState<string | null>(null);

  if (!item.imageId || item.imageId === failedId) {
    const Icon = PLACEHOLDER[item.type];
    return (
      <div className="grid size-28 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
        <Icon aria-hidden className="size-10" />
      </div>
    );
  }
  return (
    <>
      <button
        type="button"
        aria-label={`View image of ${item.name}`}
        onClick={() => setIsOpen(true)}
        className="block size-28 shrink-0 cursor-zoom-in overflow-hidden rounded-xl border bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <img
          src={itemImageUrl(item.imageId, 'thumb')}
          alt=""
          loading="lazy"
          onError={() => setFailedId(item.imageId)}
          className="size-full object-cover"
        />
      </button>
      {/* React hands a click in the dialog to the row around it too, which would open the item. */}
      <div role="presentation" className="contents" onClick={(event) => event.stopPropagation()}>
        <ItemImageDialog open={isOpen} onClose={() => setIsOpen(false)} title={item.name} src={itemImageUrl(item.imageId)} />
      </div>
    </>
  );
}
