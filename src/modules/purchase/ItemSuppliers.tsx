import { createContext, useContext, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';

import Button from '@/components/common/button/Button';
import IconButton from '@/components/common/button/IconButton';
import SwitchField from '@/components/form/switch-field/SwitchField';
import { ConfirmDialog } from '@/ds/patterns/confirm-dialog';
import { DataTable } from '@/ds/patterns/data-table';
import { EmptyState } from '@/ds/patterns/empty-state';
import { SectionHeader } from '@/ds/patterns/section-header';
import { Badge } from '@/ds/ui/badge';
import AddSuppliersDialog from './AddSuppliersDialog';

import { ButtonVariant } from '@/components/common/button/button-variants';
import { readActionFailure } from './save-failure';
import { ITEMS_KEY } from './usePurchaseLists';
import type { ColumnDef } from '@/ds/patterns/data-table-features';
import { toast } from '@/ds/ui/sonner';
import {
  addItemSuppliers,
  approveItemSupplier,
  removeItemSupplier,
  type ItemDetail,
  type ItemSupplier,
} from '@/services/purchase';

interface RowActions {
  onApprove: (supplier: ItemSupplier, approved: boolean) => void;
  onRemove: (supplier: ItemSupplier) => void;
  /** While it is saved, its switch already shows the new state. */
  saving?: { id: string; approved: boolean };
}

/** A context, as the columns must stay the same ones: new columns would remount every cell. */
const RowActionsContext = createContext<RowActions | null>(null);

function SupplierActions({ supplier }: { supplier: ItemSupplier }) {
  const actions = useContext(RowActionsContext);
  if (!actions) return null;
  const { onApprove, onRemove, saving } = actions;
  return (
    <div className="flex items-center gap-3">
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
        <div className="font-semibold text-foreground">{supplier.name}</div>
        <div className="flex flex-wrap gap-1 empty:hidden">
          {supplier.preferred && <Badge variant="brand">Preferred</Badge>}
          {!supplier.usable && <Badge variant="amber">Inactive or blacklisted</Badge>}
        </div>
      </div>
    ),
  },
  text('Type', ({ contact }) => contact?.type),
  text('Phone', ({ contact }) => contact?.phone),
  text('Email', ({ contact }) => contact?.email),
  text('Location', ({ contact }) => [contact?.city, contact?.state].filter(Boolean).join(', ')),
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

const byId = (supplier: ItemSupplier) => supplier.id;

interface ItemSuppliersProps {
  item: ItemDetail;
  canEdit: boolean;
}

/** The approved make list, and under it every supplier, where the list is chosen. */
export default function ItemSuppliers({ item, canEdit }: ItemSuppliersProps) {
  const [isAdding, setIsAdding] = useState<boolean>(false);
  const [removing, setRemoving] = useState<ItemSupplier | null>(null);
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
    <div className="space-y-8">
      <section className="space-y-3">
        <SectionHeader title="Approved Make List" description="The suppliers this item may be bought from." />
        <DataTable
          caption="Approved make list"
          columns={COLUMNS}
          data={item.suppliers.filter((supplier) => supplier.approved)}
          getRowId={byId}
          searchPlaceholder="Search approved makes"
          tools={false}
          empty={
            <EmptyState
              size="sm"
              title="No approved makes yet"
              description={canEdit ? 'Turn on Make List beside a supplier below to add it here.' : undefined}
            />
          }
        />
      </section>

      <section className="space-y-3">
        <SectionHeader title="Suppliers" description="Every company that supplies this item." />
        <RowActionsContext.Provider value={canEdit ? actions : null}>
          <DataTable
            caption="Suppliers"
            columns={canEdit ? COLUMNS_WITH_ACTIONS : COLUMNS}
            data={item.suppliers}
            getRowId={byId}
            searchPlaceholder="Search suppliers"
            tools={false}
            minWidth={960}
            toolbar={addButton}
            empty={<EmptyState size="sm" title="No suppliers yet" description="The companies you buy this item from will be listed here." />}
          />
        </RowActionsContext.Provider>
      </section>

      {canEdit && isAdding && (
        <AddSuppliersDialog
          suppliers={item.suppliers}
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
