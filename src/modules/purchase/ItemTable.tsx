import { Plus } from 'lucide-react';

import Button from '@/components/common/button/Button';
import { ButtonVariant } from '@/components/common/button/button-variants';
import { DataTable } from '@/ds/patterns/data-table';
import { EmptyState } from '@/ds/patterns/empty-state';
import { Badge } from '@/ds/ui/badge';
import { Card, CardContent } from '@/ds/ui/card';
import { ToggleGroup, ToggleGroupItem } from '@/ds/ui/toggle-group';
import ItemActions, { ItemActionsContext, type ItemActionHandlers } from './ItemActions';
import ItemImage from './ItemImage';
import ItemLink from './ItemLink';

import { ITEM_TYPE_OPTIONS, type ItemType } from './item-form';
import { useItems } from './useItems';
import type { ColumnDef } from '@/ds/patterns/data-table-features';
import { ItemSort, ItemStatus, type ItemRow } from '@/services/purchase';
import { formatCurrencyDecimal } from '@utils/currency';
import { formatDate } from '@utils/dateFormats';

const ALL_TYPES = 'all';

const typeLabel = (type: ItemType) => ITEM_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? type;
const attributes = ({ brand, size, finish }: ItemRow) => [brand, size, finish].filter(Boolean).join(' · ');
/** Kept in rupees, as the GST beside it is. */
const rateOf = ({ rate }: ItemRow) => (rate === null ? '—' : formatCurrencyDecimal(rate, 'INR'));

const COLUMNS: ColumnDef<ItemRow>[] = [
  {
    id: ItemSort.NAME,
    accessorKey: 'name',
    header: 'Item',
    enableHiding: false,
    meta: { label: 'Item' },
    size: 280,
    cell: ({ row: { original: item } }) => (
      <div className="space-y-1">
        <ItemLink item={item} />
        {attributes(item) && <div className="text-sm text-muted-foreground">{attributes(item)}</div>}
      </div>
    ),
  },
  {
    id: 'image',
    header: 'Image',
    enableSorting: false,
    meta: { label: 'Image', export: false },
    size: 144,
    minSize: 144,
    cell: ({ row }) => <ItemImage item={row.original} />,
  },
  { id: ItemSort.CODE, accessorKey: 'code', header: 'Code', meta: { label: 'Code', wrap: false } },
  {
    accessorKey: 'type',
    header: 'Type',
    enableSorting: false,
    meta: { label: 'Type', wrap: false },
    cell: ({ row }) => <Badge variant="secondary">{typeLabel(row.original.type)}</Badge>,
  },
  {
    accessorKey: 'category',
    header: 'Category',
    enableSorting: false,
    meta: { label: 'Category' },
    cell: ({ row: { original: item } }) => (
      <div>
        <div>{item.category}</div>
        {item.subCategory && <div className="text-sm text-muted-foreground">{item.subCategory}</div>}
      </div>
    ),
  },
  { accessorKey: 'unit', header: 'Base Unit', enableSorting: false, meta: { label: 'Base Unit' } },
  {
    accessorKey: 'rate',
    header: 'Rate',
    enableSorting: false,
    meta: { label: 'Rate', exportType: 'currency', wrap: false },
    cell: ({ row }) => rateOf(row.original),
  },
  {
    accessorKey: 'gstRate',
    header: 'GST',
    enableSorting: false,
    meta: { label: 'GST', exportType: 'number', wrap: false },
    cell: ({ row: { original: { gstRate } } }) => (gstRate === null ? '—' : `${gstRate}%`),
  },
  {
    id: ItemSort.UPDATED,
    accessorKey: 'updatedAt',
    header: 'Updated',
    meta: { label: 'Updated', wrap: false },
    cell: ({ row }) => formatDate(row.original.updatedAt),
  },
];

const COLUMNS_WITH_ACTIONS: ColumnDef<ItemRow>[] = [
  ...COLUMNS,
  {
    id: 'actions',
    header: 'Actions',
    enableSorting: false,
    enableHiding: false,
    // At the edge, so that it is seen without scrolling sideways.
    meta: { label: 'Actions', pin: 'end', export: false, wrap: false },
    size: 128,
    cell: ({ row }) => <ItemActions item={row.original} />,
  },
];

/** For a phone. */
const itemCard = (item: ItemRow) => (
  <Card size="sm" variant="panel">
    <CardContent className="flex gap-4">
      <ItemImage item={item} />
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        <ItemLink item={item} />
        {attributes(item) && <div className="text-muted-foreground">{attributes(item)}</div>}
        <div className="text-muted-foreground">{item.code} · {item.category}</div>
        <div className="font-medium text-foreground">
          {item.rate === null ? item.unit : `${rateOf(item)} / ${item.unit}`}
        </div>
        <Badge variant="secondary">{typeLabel(item.type)}</Badge>
        <ItemActions item={item} />
      </div>
    </CardContent>
  </Card>
);

interface ItemTableProps extends ItemActionHandlers {
  /** Only for someone who may add. */
  onAdd?: () => void;
  onOpen: (item: ItemRow) => void;
}

export default function ItemTable({ onAdd, onOpen, onEdit, onDelete, onRestore, busyId }: ItemTableProps) {
  const { data, isPending, isError, refetch, query, change } = useItems();
  const isDeletedView = query.status === ItemStatus.ARCHIVED;
  // A deleted item can only come back.
  const actions: ItemActionHandlers = isDeletedView ? { onRestore, busyId } : { onEdit, onDelete, busyId };
  const hasActions = isDeletedView ? !!onRestore : !!(onEdit || onDelete);

  const emptyActive = query.type ? (
    <EmptyState
      variant="no-match"
      size="sm"
      title={`No ${isDeletedView ? 'deleted ' : ''}${typeLabel(query.type).toLowerCase()} items`}
      action={
        <Button variant={ButtonVariant.OUTLINE} onClick={() => change({ type: undefined })}>Show All Types</Button>
      }
    />
  ) : (
    <EmptyState
      size="sm"
      title="No items yet"
      description="The materials, services and labour you buy will be listed here."
      action={onAdd && <Button startIcon={<Plus />} onClick={onAdd}>Add Your First Item</Button>}
    />
  );
  const empty = isDeletedView && !query.type ? (
    <EmptyState size="sm" title="No deleted items" description="An item you delete is kept here, and can be restored." />
  ) : emptyActive;

  return (
    <ItemActionsContext.Provider value={actions}>
      <DataTable
        caption="Items"
        columns={hasActions ? COLUMNS_WITH_ACTIONS : COLUMNS}
        data={data?.rows ?? []}
        getRowId={(item) => item.id}
        onRowClick={onOpen}
        rowLabel={(item) => `Open ${item.name}`}
        loading={isPending}
        error={isError && !data ? 'The items could not be loaded. Check your connection and try again.' : undefined}
        onRetry={() => void refetch()}
        empty={empty}
        minWidth={1100}
        renderCard={itemCard}
        searchPlaceholder="Search name, code, brand, size or finish"
        rowCount={data?.total ?? 0}
        pagination={{ pageIndex: query.page - 1, pageSize: query.pageSize }}
        onPaginationChange={({ pageIndex, pageSize }) =>
          change({ pageSize, page: pageSize === query.pageSize ? pageIndex + 1 : undefined })
        }
        sorting={[{ id: query.sort, desc: query.order === 'desc' }]}
        onSortingChange={([next]) => change({ sort: next?.id as ItemSort | undefined, order: next && (next.desc ? 'desc' : 'asc') })}
        globalFilter={query.search}
        onGlobalFilterChange={(search) => change({ search })}
        filters={
          <>
            <ToggleGroup
              aria-label="Item type"
              variant="outline"
              size="lg"
              spacing={0}
              value={[query.type ?? ALL_TYPES]}
              onValueChange={([type]) => change({ type: type === ALL_TYPES ? undefined : (type as ItemType | undefined) })}
            >
              <ToggleGroupItem value={ALL_TYPES}>All</ToggleGroupItem>
              {ITEM_TYPE_OPTIONS.map(({ value, label }) => (
                <ToggleGroupItem key={value} value={value}>{label}</ToggleGroupItem>
              ))}
            </ToggleGroup>
            {/* Also for someone who was sent the address, or they could not leave. */}
            {(onRestore || isDeletedView) && (
              <ToggleGroup
                aria-label="Active or deleted"
                variant="outline"
                size="lg"
                spacing={0}
                value={[query.status ?? ItemStatus.ACTIVE]}
                onValueChange={([status]) => change({ status: status === ItemStatus.ARCHIVED ? status : undefined })}
              >
                <ToggleGroupItem value={ItemStatus.ACTIVE}>Active</ToggleGroupItem>
                <ToggleGroupItem value={ItemStatus.ARCHIVED}>Deleted</ToggleGroupItem>
              </ToggleGroup>
            )}
          </>
        }
      />
    </ItemActionsContext.Provider>
  );
}
