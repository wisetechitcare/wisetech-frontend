import { createContext, useContext, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SortingState } from '@tanstack/react-table';
import { Mail, Phone, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';

import Button from '@/components/common/button/Button';
import IconButton from '@/components/common/button/IconButton';
import SwitchField from '@/components/form/switch-field/SwitchField';
import { ConfirmDialog } from '@/ds/patterns/confirm-dialog';
import { DataTable } from '@/ds/patterns/data-table';
import { EmptyState } from '@/ds/patterns/empty-state';
import { SectionHeader } from '@/ds/patterns/section-header';
import { Badge } from '@/ds/ui/badge';
import { Card, CardContent } from '@/ds/ui/card';
import AddSuppliersDialog from './AddSuppliersDialog';
import FilterMenu from './FilterMenu';

import { ButtonVariant } from '@/components/common/button/button-variants';
import { readActionFailure } from './save-failure';
import { ITEMS_KEY } from './usePurchaseLists';
import { useIsMobile } from '@/ds/hooks/use-mobile';
import type { ColumnDef, Row } from '@/ds/patterns/data-table-features';
import { toast } from '@/ds/ui/sonner';
import { cn } from '@/lib/utils';
import {
  addItemSuppliers,
  approveItemSupplier,
  removeItemSupplier,
  type ItemDetail,
  type ItemSupplier,
} from '@/services/purchase';
import { canSection } from '@utils/can';

enum SupplierStatus {
  APPROVED = 'Approved',
  NOT_APPROVED = 'Not approved',
}

const ALL_STATUSES = 'all';
const STATUS_OPTIONS = [
  { value: ALL_STATUSES, label: 'All' },
  ...Object.values(SupplierStatus).map((status) => ({ value: status, label: status })),
];

const statusOf = ({ approved }: ItemSupplier) => (approved ? SupplierStatus.APPROVED : SupplierStatus.NOT_APPROVED);
const byApproval = (a: ItemSupplier, b: ItemSupplier) => Number(b.approved) - Number(a.approved);

/** The table turns the result around for `desc`, so the approval is turned around first to stay on top. */
const approvedFirst = (desc: boolean) => (a: Row<ItemSupplier>, b: Row<ItemSupplier>, column: string) =>
  byApproval(a.original, b.original) * (desc ? -1 : 1) ||
  String(a.getValue(column)).localeCompare(String(b.getValue(column)));

interface RowActions {
  onApprove: (supplier: ItemSupplier, approved: boolean) => void;
  onRemove: (supplier: ItemSupplier) => void;
  /** While it is saved, its switch already shows the new state. */
  saving?: { id: string; approved: boolean };
}

/** A context, as the columns must stay the same ones: new columns would remount every cell. */
const RowActionsContext = createContext<RowActions | null>(null);

function SupplierActions({ supplier, className }: { supplier: ItemSupplier; className?: string }) {
  const actions = useContext(RowActionsContext);
  if (!actions) return null;
  const { onApprove, onRemove, saving } = actions;
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <SwitchField
        label="Make List"
        className="w-auto"
        checked={saving?.id === supplier.id ? saving.approved : supplier.approved}
        disabled={!!saving}
        onCheckedChange={(approved) => onApprove(supplier, approved)}
      />
      <IconButton
        type="button" variant={ButtonVariant.TINTED} icon={<Trash2 />} label={`Remove ${supplier.name}`} tooltip
        className="[--tint:var(--cta-danger)]" onClick={() => onRemove(supplier)}
      />
    </div>
  );
}

const locationOf = ({ contact }: ItemSupplier) => [contact?.city, contact?.state].filter(Boolean).join(', ');

const StatusBadge = ({ supplier }: { supplier: ItemSupplier }) => (
  <Badge variant={supplier.approved ? 'success' : 'danger'} dot>{statusOf(supplier)}</Badge>
);

/** The company's name, opening its Products tab for someone who may see companies. */
const SupplierName = ({ supplier: { id, name } }: { supplier: ItemSupplier }) =>
  canSection('crm.companies') ? (
    <Link to={`/companies/${id}/products`} className="font-semibold wrap-anywhere text-foreground hover:text-primary hover:underline">{name}</Link>
  ) : (
    <span className="font-semibold wrap-anywhere text-foreground">{name}</span>
  );

const SupplierFlags = ({ supplier }: { supplier: ItemSupplier }) => (
  <div className="flex flex-wrap gap-1 empty:hidden">
    {supplier.preferred && <Badge variant="brand">Preferred</Badge>}
    {!supplier.usable && <Badge variant="amber">Inactive or blacklisted</Badge>}
  </div>
);

const text = (label: string, value: (supplier: ItemSupplier) => string | null | undefined): ColumnDef<ItemSupplier> => ({
  id: label,
  accessorFn: (supplier) => value(supplier) ?? '',
  header: label,
  meta: { label },
  cell: ({ row }) => value(row.original) || '—',
});

const COLUMNS: ColumnDef<ItemSupplier>[] = [
  {
    accessorKey: 'name',
    header: 'Company',
    enableHiding: false,
    meta: { label: 'Company' },
    size: 240,
    cell: ({ row: { original: supplier } }) => (
      <div className="space-y-1">
        <SupplierName supplier={supplier} />
        <SupplierFlags supplier={supplier} />
      </div>
    ),
  },
  {
    id: 'status',
    accessorFn: statusOf,
    header: 'Status',
    enableSorting: false,
    meta: {
      label: 'Status',
      wrap: false,
      tone: { [SupplierStatus.APPROVED]: 'success', [SupplierStatus.NOT_APPROVED]: 'danger' },
    },
    size: 140,
    cell: ({ row: { original: supplier } }) => (
      <StatusBadge supplier={supplier} />
    ),
  },
  text('Type', ({ contact }) => contact?.type),
  text('Phone', ({ contact }) => contact?.phone),
  text('Email', ({ contact }) => contact?.email),
  text('Location', locationOf),
  text('GSTIN', ({ contact }) => contact?.gstNumber),
];

const COLUMNS_WITH_ACTIONS: ColumnDef<ItemSupplier>[] = [
  ...COLUMNS,
  {
    id: 'actions',
    header: 'Actions',
    enableSorting: false,
    enableHiding: false,
    meta: { label: 'Actions', pin: 'end', export: false, wrap: false },
    size: 200,
    cell: ({ row }) => <SupplierActions supplier={row.original} />,
  },
];

const CONTACT_LINK = 'flex min-h-8 items-center gap-2 text-primary';

/** For a phone: the same green or red as the row, and the contact a tap away. */
const supplierCard = (supplier: ItemSupplier) => {
  const { contact } = supplier;
  const about = [contact?.type, locationOf(supplier)].filter(Boolean).join(' · ');
  return (
    <Card
      size="sm" variant="panel" tone={supplier.approved ? 'success' : 'danger'}
      className="border-l-4 border-(--tone) bg-(--tone)/10"
    >
      <CardContent className="space-y-3">
        <div className="space-y-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 text-base"><SupplierName supplier={supplier} /></div>
            <StatusBadge supplier={supplier} />
          </div>
          <SupplierFlags supplier={supplier} />
          {about && <div className="text-muted-foreground">{about}</div>}
          {contact?.gstNumber && <div className="text-muted-foreground">GSTIN {contact.gstNumber}</div>}
          {contact?.phone && (
            <a href={`tel:${contact.phone}`} className={CONTACT_LINK}><Phone className="size-4 shrink-0" />{contact.phone}</a>
          )}
          {contact?.email && (
            <a href={`mailto:${contact.email}`} className={CONTACT_LINK}>
              <Mail className="size-4 shrink-0" /><span className="min-w-0 wrap-anywhere">{contact.email}</span>
            </a>
          )}
        </div>
        <SupplierActions supplier={supplier} className="justify-between border-t pt-3" />
      </CardContent>
    </Card>
  );
};

/** A sub-category says more than its category, so its companies come first. */
const linkedCategories = ({ subCategoryId, subCategory, categoryId, category }: ItemDetail) => [
  ...(subCategoryId && subCategory ? [{ id: subCategoryId, name: subCategory }] : []),
  { id: categoryId, name: category },
];

const byId = (supplier: ItemSupplier) => supplier.id;

interface ItemSuppliersProps {
  item: ItemDetail;
  canEdit: boolean;
}

/** Every supplier, those on the approved make list first. */
export default function ItemSuppliers({ item, canEdit }: ItemSuppliersProps) {
  const [isAdding, setIsAdding] = useState<boolean>(false);
  const [removing, setRemoving] = useState<ItemSupplier | null>(null);
  const [status, setStatus] = useState<string>(ALL_STATUSES);
  const [sorting, setSorting] = useState<SortingState>([]);
  const desc = !!sorting[0]?.desc;
  const columns = useMemo(
    () => (canEdit ? COLUMNS_WITH_ACTIONS : COLUMNS).map((column) => ({ ...column, sortFn: approvedFirst(desc) })),
    [canEdit, desc],
  );
  const suppliers = useMemo(
    () => item.suppliers.filter((supplier) => status === ALL_STATUSES || statusOf(supplier) === status).sort(byApproval),
    [item.suppliers, status],
  );
  const approvedCount = item.suppliers.filter(({ approved }) => approved).length;
  const isPhone = useIsMobile();
  const queryClient = useQueryClient();
  /** Awaited, so that a change is not over before it shows. */
  const refresh = () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY });
  const report = (error: unknown) => {
    const { message, isFinal } = readActionFailure(error, 'change');
    if (message) toast.error(message);
    if (isFinal) void refresh();
    return isFinal;
  };

  const adding = useMutation({
    mutationFn: (companyIds: string[]) => addItemSuppliers(item.id, companyIds),
    onSuccess: async (_, { length }) => {
      await refresh();
      setIsAdding(false);
      toast.success(length === 1 ? 'Supplier added' : `${length} suppliers added`);
    },
    onError: (error) => void report(error),
  });
  const approving = useMutation({
    mutationFn: ({ id, approved }: { id: string; approved: boolean }) => approveItemSupplier(item.id, id, approved),
    onSuccess: refresh,
    onError: (error) => void report(error),
  });
  const remove = async ({ id, name }: ItemSupplier) => {
    try {
      await removeItemSupplier(item.id, id);
    } catch (error) {
      // Thrown again, it keeps the question open for another try.
      if (!report(error)) throw error;
      return;
    }
    await refresh();
    toast.success(`${name} removed`);
  };

  const actions: RowActions = {
    onApprove: ({ id }, approved) => approving.mutate({ id, approved }),
    onRemove: setRemoving,
    saving: approving.isPending ? approving.variables : undefined,
  };
  const addButton = canEdit && (
    <Button type="button" startIcon={<Plus />} onClick={() => setIsAdding(true)}>Add Supplier</Button>
  );

  return (
    <div className="space-y-3">
      <SectionHeader
        title="Suppliers"
        description={
          item.suppliers.length
            ? `${approvedCount} of ${item.suppliers.length} on the approved make list. Buy this item only from approved suppliers, shown in green.`
            : undefined
        }
      />
      <RowActionsContext.Provider value={canEdit ? actions : null}>
        <DataTable
          caption="Suppliers"
          columns={columns}
          data={suppliers}
          getRowId={byId}
          searchPlaceholder="Search suppliers"
          tools={!isPhone}
          minWidth={1100}
          sorting={sorting}
          onSortingChange={setSorting}
          filters={
            <FilterMenu
              groups={[{ label: 'Make list', value: status, options: STATUS_OPTIONS, onChange: setStatus }]}
              onClear={() => setStatus(ALL_STATUSES)}
            />
          }
          renderCard={supplierCard}
          searchAction={isPhone && addButton}
          toolbar={!isPhone && addButton}
          empty={
            item.suppliers.length ? (
              <EmptyState
                variant="no-match"
                size="sm"
                title={status === SupplierStatus.APPROVED ? 'No approved suppliers yet' : 'Every supplier is approved'}
                description={
                  canEdit && status === SupplierStatus.APPROVED ? 'Turn on Make List beside a supplier to approve it.' : undefined
                }
                action={
                  <Button type="button" variant={ButtonVariant.OUTLINE} onClick={() => setStatus(ALL_STATUSES)}>
                    Show All Suppliers
                  </Button>
                }
              />
            ) : (
              <EmptyState size="sm" title="No suppliers yet" description="The companies you buy this item from will be listed here." />
            )
          }
        />
      </RowActionsContext.Provider>

      {canEdit && isAdding && (
        <AddSuppliersDialog
          suppliers={item.suppliers}
          categories={linkedCategories(item)}
          onClose={() => setIsAdding(false)}
          onAdd={(companyIds) => adding.mutate(companyIds)}
          isSaving={adding.isPending}
        />
      )}
      {canEdit && removing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setRemoving(null)}
          variant="delete"
          title={`Remove ${removing.name}?`}
          description={`It will no longer be a supplier of this item${removing.approved ? ', and it leaves the approved make list' : ''}. The company itself is not deleted.`}
          confirmLabel="Remove Supplier"
          onConfirm={() => remove(removing)}
        />
      )}
    </div>
  );
}
