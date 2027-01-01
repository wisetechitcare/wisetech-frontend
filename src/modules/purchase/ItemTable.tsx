import { Archive, ArrowLeft, Plus } from 'lucide-react';

import Button from '@/components/common/button/Button';
import { ButtonVariant } from '@/components/common/button/button-variants';
import { DataTable } from '@/ds/patterns/data-table';
import { EmptyState } from '@/ds/patterns/empty-state';
import { SectionHeader } from '@/ds/patterns/section-header';
import { Badge } from '@/ds/ui/badge';
import { Card, CardContent } from '@/ds/ui/card';
import FilterMenu from './FilterMenu';
import ItemActions, { ItemActionsContext, ItemButtons, type ItemActionHandlers } from './ItemActions';
// import ItemBarcode from './ItemBarcode';
import ItemImage from './ItemImage';
import ItemLabelMenu from './ItemLabelMenu';
import ItemLink from './ItemLink';

import { ITEM_TYPE_OPTIONS, ItemType } from './item-form';
import { useItems } from './useItems';
import { useIsMobile } from '@/ds/hooks/use-mobile';
import type { ColumnDef } from '@/ds/patterns/data-table-features';
import { ItemSort, ItemStatus, type ItemRow } from '@/services/purchase';
import { formatCurrencyDecimal } from '@utils/currency';
import { formatDate } from '@utils/dateFormats';

const ALL_TYPES = 'all';

const typeLabel = (type: ItemType) => ITEM_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? type;
const attributes = ({ brand, modelNumber, size, finish }: ItemRow) => [brand, modelNumber, size, finish].filter(Boolean).join(' · ');
const extra = (accessorKey: 'parentCode' | 'brand' | 'modelNumber' | 'size', label: string): ColumnDef<ItemRow> => ({
  accessorKey,
  header: label,
  enableSorting: false,
  meta: { label, defaultVisible: false },
  cell: ({ row }) => row.original[accessorKey] || '—',
});
/** Kept in rupees, as the GST beside it is. */
const rateOf = ({ rate }: ItemRow) => (rate === null ? '—' : formatCurrencyDecimal(rate, 'INR'));

const MakeListBadge = ({ item: { approved } }: { item: ItemRow }) => (
  <Badge variant={approved ? 'success' : 'danger'} dot>{approved ? 'Approved' : 'Not approved'}</Badge>
);

/**
 * All but the image, code, item, type, category and date start hidden: the column chooser brings them back. Sizes are the least a column needs;
 * larger ones would push the table past its frame, under the pinned actions.
 */
const COLUMNS: ColumnDef<ItemRow>[] = [
  {
    id: 'image',
    header: 'Image',
    enableSorting: false,
    meta: { label: 'Image', export: false },
    size: 144,
    minSize: 144,
    cell: ({ row }) => <ItemImage item={row.original} />,
  },
  { id: ItemSort.CODE, accessorKey: 'code', header: 'Code', meta: { label: 'Code', wrap: false }, size: 110 },
  // Off for now, as only the QR code in the row's menu is used. Needs 272 more of `minWidth`.
  // {
  //   id: 'barcode',
  //   header: 'Barcode',
  //   enableSorting: false,
  //   meta: { label: 'Barcode', export: false },
  //   size: 272,
  //   minSize: 272,
  //   cell: ({ row: { original: item } }) => (item.type === ItemType.MATERIAL ? <ItemBarcode item={item} /> : '—'),
  // },
  {
    id: ItemSort.NAME,
    accessorKey: 'name',
    header: 'Item',
    enableHiding: false,
    meta: { label: 'Item' },
    size: 160,
    cell: ({ row: { original: item } }) => (
      <div className="space-y-1">
        <ItemLink item={item} />
        {attributes(item) && <div className="text-sm text-muted-foreground">{attributes(item)}</div>}
      </div>
    ),
  },
  {
    accessorKey: 'type',
    header: 'Type',
    enableSorting: false,
    meta: { label: 'Type', wrap: false },
    size: 90,
    cell: ({ row }) => <Badge variant="secondary">{typeLabel(row.original.type)}</Badge>,
  },
  {
    accessorKey: 'category',
    header: 'Category',
    enableSorting: false,
    meta: { label: 'Category' },
    size: 120,
    cell: ({ row: { original: item } }) => (
      <div>
        <div>{item.category}</div>
        {(item.subCategory || item.subService) && (
          <div className="text-sm text-muted-foreground">{[item.subCategory, item.subService].filter(Boolean).join(' › ')}</div>
        )}
      </div>
    ),
  },
  extra('parentCode', 'Main Item'),
  extra('brand', 'Brand'),
  extra('modelNumber', 'Model Number'),
  extra('size', 'Size / Specification'),
  { accessorKey: 'unit', header: 'Base Unit', enableSorting: false, meta: { label: 'Base Unit', defaultVisible: false } },
  {
    accessorKey: 'rate',
    header: 'Rate',
    enableSorting: false,
    meta: { label: 'Rate', defaultVisible: false, exportType: 'currency', wrap: false },
    cell: ({ row }) => rateOf(row.original),
  },
  {
    accessorKey: 'gstRate',
    header: 'GST',
    enableSorting: false,
    meta: { label: 'GST', defaultVisible: false, exportType: 'number', wrap: false },
    cell: ({ row: { original: { gstRate } } }) => (gstRate === null ? '—' : `${gstRate}%`),
  },
  {
    accessorKey: 'createdAt',
    header: 'Added',
    enableSorting: false,
    meta: { label: 'Added', defaultVisible: false, wrap: false },
    cell: ({ row }) => formatDate(row.original.createdAt),
  },
  {
    id: ItemSort.UPDATED,
    accessorKey: 'updatedAt',
    header: 'Updated',
    meta: { label: 'Updated', wrap: false },
    size: 130,
    cell: ({ row }) => formatDate(row.original.updatedAt),
  },
];

/** Of one supplier. */
const SUPPLIER_COLUMNS: ColumnDef<ItemRow>[] = [
  ...COLUMNS,
  {
    accessorKey: 'approved',
    header: 'Make List',
    enableSorting: false,
    meta: { label: 'Make List', wrap: false },
    size: 130,
    cell: ({ row }) => <MakeListBadge item={row.original} />,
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
    size: 176,
    cell: ({ row }) => <ItemActions item={row.original} />,
  },
];

/** For a phone. */
const itemCard = (item: ItemRow) => (
  <Card size="sm" variant="panel">
    <CardContent className="space-y-3">
      <div className="flex gap-4">
        <ItemImage item={item} />
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1 text-sm">
          <ItemLink item={item} />
          {attributes(item) && <div className="text-muted-foreground">{attributes(item)}</div>}
          <div className="text-muted-foreground">{item.code} · {item.category}</div>
          <div className="font-medium text-foreground">
            {item.rate === null ? item.unit : `${rateOf(item)} / ${item.unit}`}
          </div>
          <div className="mt-auto flex flex-wrap gap-1">
            <Badge variant="secondary">{typeLabel(item.type)}</Badge>
            {item.approved !== undefined && <MakeListBadge item={item} />}
          </div>
        </div>
      </div>
      <div className="flex gap-2 border-t pt-3 empty:hidden">
        <ItemButtons item={item} className="flex-1" />
        {item.type === ItemType.MATERIAL && <ItemLabelMenu item={item} />}
      </div>
    </CardContent>
  </Card>
);

interface ItemTableProps extends ItemActionHandlers {
  /** Only for someone who may add. */
  onAdd?: () => void;
  onOpen: (item: ItemRow) => void;
  /** Lists only what this company supplies. */
  supplierId?: string;
}

export default function ItemTable({ onAdd, onOpen, onEdit, onDelete, onRestore, busyId, supplierId }: ItemTableProps) {
  const { data, isPending, isError, refetch, query, change } = useItems(supplierId);
  const isPhone = useIsMobile();
  const isArchiveView = query.status === ItemStatus.ARCHIVED;
  // An archived item can only be restored.
  const actions: ItemActionHandlers = isArchiveView ? { onRestore, busyId } : { onEdit, onDelete, busyId };

  const emptyActive = query.type ? (
    <EmptyState
      variant="no-match"
      size="sm"
      title={`No ${isArchiveView ? 'archived ' : ''}${typeLabel(query.type).toLowerCase()} items`}
      action={
        <Button variant={ButtonVariant.OUTLINE} onClick={() => change({ type: undefined })}>Show All Types</Button>
      }
    />
  ) : (
    <EmptyState
      size="sm"
      title="No items yet"
      description={
        supplierId
          ? 'An item that has this company as a supplier will be listed here.'
          : 'The materials, services and labour you buy will be listed here.'
      }
      action={onAdd && <Button startIcon={<Plus />} onClick={onAdd}>Add Your First Item</Button>}
    />
  );
  /** Opens or leaves the archive, with all of its items in view. */
  const showArchive = (open: boolean) => change({ status: open ? ItemStatus.ARCHIVED : undefined, type: undefined, search: '' });
  const addButton = onAdd && !isArchiveView && <Button type="button" startIcon={<Plus />} onClick={onAdd}>Add</Button>;
  const empty = isArchiveView && !query.type ? (
    <EmptyState size="sm" title="No archived items" description="An item you archive is kept here with its code, and can be restored." />
  ) : emptyActive;

  return (
    <ItemActionsContext.Provider value={actions}>
      {isArchiveView && (
        <SectionHeader className="mb-3" title="Archive" description="Archived items keep their codes. Restore one to use it again." />
      )}
      <DataTable
        caption="Items"
        columns={supplierId ? SUPPLIER_COLUMNS : COLUMNS_WITH_ACTIONS}
        data={data?.rows ?? []}
        getRowId={(item) => item.id}
        onRowClick={onOpen}
        rowLabel={(item) => `Open ${item.name}`}
        loading={isPending}
        error={isError && !data ? 'The items could not be loaded. Check your connection and try again.' : undefined}
        onRetry={() => void refetch()}
        empty={empty}
        minWidth={1008}
        renderCard={itemCard}
        searchPlaceholder="Search code, name, brand"
        // Its tools arrange columns, which cards do not have.
        tools={!isPhone}
        searchAction={isPhone && addButton}
        toolbar={!isPhone && addButton}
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
            <FilterMenu
              groups={[
                {
                  label: 'Item type',
                  value: query.type ?? ALL_TYPES,
                  options: [{ value: ALL_TYPES, label: 'All' }, ...ITEM_TYPE_OPTIONS],
                  onChange: (type) => change({ type: type === ALL_TYPES ? undefined : (type as ItemType) }),
                },
              ]}
              onClear={() => change({ type: undefined })}
            />
            {onRestore && !isArchiveView && (
              <Button type="button" variant={ButtonVariant.OUTLINE} startIcon={<Archive aria-hidden />} onClick={() => showArchive(true)}>
                Archive
              </Button>
            )}
            {/* Also for someone who was sent the address, or they could not leave. */}
            {isArchiveView && (
              <Button type="button" variant={ButtonVariant.OUTLINE} startIcon={<ArrowLeft aria-hidden />} onClick={() => showArchive(false)}>
                Back to Items
              </Button>
            )}
          </>
        }
      />
    </ItemActionsContext.Provider>
  );
}
