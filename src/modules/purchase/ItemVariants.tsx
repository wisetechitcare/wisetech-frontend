import { Plus } from 'lucide-react';

import Button from '@/components/common/button/Button';
import { DataTable } from '@/ds/patterns/data-table';
import { EmptyState } from '@/ds/patterns/empty-state';
import { SectionHeader } from '@/ds/patterns/section-header';
import { Badge } from '@/ds/ui/badge';
import { Card, CardContent } from '@/ds/ui/card';
import ItemLink from './ItemLink';

import { useIsMobile } from '@/ds/hooks/use-mobile';
import type { ColumnDef } from '@/ds/patterns/data-table-features';
import type { ItemDetail, ItemVariant } from '@/services/purchase';

const StatusBadge = ({ variant: { archived } }: { variant: ItemVariant }) => (
  <Badge variant={archived ? 'amber' : 'success'} dot>{archived ? 'Archived' : 'Active'}</Badge>
);

const COLUMNS: ColumnDef<ItemVariant>[] = [
  { accessorKey: 'code', header: 'Code', meta: { label: 'Code', wrap: false }, size: 130 },
  {
    accessorKey: 'name',
    header: 'Item',
    enableHiding: false,
    meta: { label: 'Item' },
    size: 260,
    cell: ({ row }) => <ItemLink item={row.original} />,
  },
  { accessorKey: 'size', header: 'Size / Specification', meta: { label: 'Size / Specification' }, cell: ({ row }) => row.original.size ?? '—' },
  { accessorKey: 'modelNumber', header: 'Model Number', meta: { label: 'Model Number' }, cell: ({ row }) => row.original.modelNumber ?? '—' },
  {
    id: 'status',
    accessorFn: ({ archived }) => (archived ? 'Archived' : 'Active'),
    header: 'Status',
    meta: { label: 'Status', wrap: false },
    size: 120,
    cell: ({ row }) => <StatusBadge variant={row.original} />,
  },
];

const variantCard = (variant: ItemVariant) => (
  <Card size="sm" variant="panel">
    <CardContent className="space-y-1">
      <div className="flex items-start justify-between gap-3">
        <ItemLink item={variant} />
        <StatusBadge variant={variant} />
      </div>
      <div className="text-muted-foreground">{[variant.code, variant.size, variant.modelNumber].filter(Boolean).join(' · ')}</div>
    </CardContent>
  </Card>
);

const byId = ({ id }: ItemVariant) => id;

interface ItemVariantsProps {
  item: ItemDetail;
  /** Only for someone who may add. */
  onAdd?: () => void;
}

/** The sizes, models and other versions of a main item. Each is an item of its own. */
export default function ItemVariants({ item, onAdd }: ItemVariantsProps) {
  const isPhone = useIsMobile();
  const addButton = onAdd && <Button type="button" startIcon={<Plus />} onClick={onAdd}>Add Variant</Button>;

  return (
    <div className="space-y-3">
      <SectionHeader title="Variants" description={`Sizes, models or other versions of ${item.code}`} />
      <DataTable
        caption="Variants"
        columns={COLUMNS}
        data={item.variants ?? []}
        getRowId={byId}
        searchPlaceholder="Search variants"
        tools={false}
        minWidth={800}
        renderCard={variantCard}
        searchAction={isPhone && addButton}
        toolbar={!isPhone && addButton}
        empty={<EmptyState size="sm" title="No variants yet" description="Add one for each size, model or specification of this item." />}
      />
    </div>
  );
}
