import { Package, Wrench } from 'lucide-react';

import { AutoGrid, GlassDialog, IconBox, OptionCard, TRIO } from '@app/modules/common/components/ui';
import { BrandHeader } from '@/ds/patterns/brand-header';

import { ITEM_TYPE_OPTIONS, ItemType } from './item-form';
import { LabourIcon } from './labour-icon';

const LOOK = {
  [ItemType.MATERIAL]: { icon: <Package className="size-6" />, trio: TRIO.blue },
  [ItemType.SERVICE]: { icon: <Wrench className="size-6" />, trio: TRIO.green },
  [ItemType.LABOUR]: { icon: <LabourIcon className="size-6" />, trio: TRIO.amber },
};

interface ItemTypeDialogProps {
  onClose: () => void;
  onChoose: (type: ItemType) => void;
}

/** The first question of a new item, asked as Schedule Meeting asks for the kind of meeting. */
export default function ItemTypeDialog({ onClose, onChoose }: ItemTypeDialogProps) {
  return (
    <GlassDialog
      open
      onClose={onClose}
      maxWidth="sm"
      mobileFullScreen={false}
      plain
      preset="form"
      aria-label="Add"
      header={<BrandHeader size="compact" icon={<Package />} title="Add" onClose={onClose} />}
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <AutoGrid min={150} gap={12} stretch>
          {ITEM_TYPE_OPTIONS.map(({ value, label }) => (
            <OptionCard
              key={value}
              label={label}
              color={LOOK[value].trio.c}
              leading={<IconBox icon={LOOK[value].icon} trio={LOOK[value].trio} size={56} />}
              selected={false}
              onClick={() => onChoose(value)}
            />
          ))}
        </AutoGrid>
      </div>
    </GlassDialog>
  );
}
