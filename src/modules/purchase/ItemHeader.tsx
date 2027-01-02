import { Fragment, type ReactNode } from 'react';
import { ArrowLeft, Barcode, Hash } from 'lucide-react';

import IconButton from '@/components/common/button/IconButton';
import { Badge } from '@/ds/ui/badge';
import { Card } from '@/ds/ui/card';
import ItemImage from './ItemImage';
import ItemLink from './ItemLink';

import { ButtonVariant } from '@/components/common/button/button-variants';
import { ITEM_TYPE_OPTIONS } from './item-form';
import type { ItemDetail } from '@/services/purchase';

interface ItemHeaderProps {
  item: ItemDetail;
  onBack: () => void;
  actions?: ReactNode;
}

/** What the item is, laid out as a contact's header: the picture, and beside it the name and short lines. */
export default function ItemHeader({ item, onBack, actions }: ItemHeaderProps) {
  const facts = [item.category, item.subCategory, item.subService, item.brand, item.modelNumber, item.size, item.finish].filter(Boolean);

  return (
    <Card variant="panel" className="flex-row flex-wrap items-start gap-3 p-4 sm:gap-5 sm:p-5">
      <IconButton type="button" variant={ButtonVariant.OUTLINE} icon={<ArrowLeft />} label="Back" onClick={onBack} className="shrink-0" />
      <ItemImage item={item} />
      <div className="min-w-0 flex-1 basis-52 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="m-0 min-w-0 text-xl leading-tight font-bold break-words text-foreground sm:text-2xl">{item.name}</h1>
          <Badge variant="secondary">{ITEM_TYPE_OPTIONS.find((option) => option.value === item.type)?.label}</Badge>
          {item.archived && <Badge variant="amber">Archived</Badge>}
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-foreground">
          {facts.map((fact, index) => (
            <Fragment key={index}>
              {index > 0 && <span aria-hidden className="text-muted-foreground">·</span>}
              <span>{fact}</span>
            </Fragment>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Hash aria-hidden className="size-4" />
            <span className="sr-only">Code</span>
            <span>{item.code}</span>
          </span>
          {item.parent && (
            <span className="inline-flex flex-wrap items-center gap-1.5">
              Variant of <ItemLink item={{ id: item.parent.id, name: `${item.parent.code} ${item.parent.name}` }} />
            </span>
          )}
          {item.barcode && (
            <span className="inline-flex items-center gap-1.5">
              <Barcode aria-hidden className="size-4" />
              <span className="sr-only">Barcode</span>
              <span>{item.barcode}</span>
            </span>
          )}
        </div>
      </div>
      {actions && <div className="w-full shrink-0 empty:hidden sm:ml-auto sm:w-auto">{actions}</div>}
    </Card>
  );
}
