import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';

import { ConfirmDialog } from '@/ds/patterns/confirm-dialog';
import AddItemWizard from './AddItemWizard';

import type { ItemActionHandlers, ItemRef } from './ItemActions';
import { readActionFailure } from './save-failure';
import { ITEMS_KEY } from './usePurchaseLists';
import { toast } from '@/ds/ui/sonner';
import { archiveItem, getItem, restoreItem, type ItemDetail } from '@/services/purchase';
import { canDelete, canSection } from '@utils/can';
import type { RootState } from '@redux/store';

export const ITEMS_SECTION = 'purchase.items';

/**
 * Edit, archive and restore, for the list and an item's own page: what the person may do, and the dialogs to
 * draw. Used by the page and not a row, which a refetch may take away.
 */
export function useItemActions() {
  const [editing, setEditing] = useState<ItemDetail | null>(null);
  const [deleting, setDeleting] = useState<ItemRef | null>(null);
  useSelector((state: RootState) => state.authz.access);
  const canWrite = canSection(ITEMS_SECTION, 'write');
  const mayDelete = canDelete(ITEMS_SECTION);

  const queryClient = useQueryClient();
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ITEMS_KEY });
  /** Says what went wrong. True when trying the same again cannot help. */
  const report = (error: unknown, action: string) => {
    const { message, isFinal } = readActionFailure(error, action);
    if (message) toast.error(message);
    if (isFinal) refresh();
    return isFinal;
  };

  // Not a query: a live update would then change the version under what is being typed.
  const opening = useMutation({
    mutationFn: getItem,
    onSuccess: (item) => {
      if (!item.archived) return setEditing(item);
      setEditing(null);
      refresh();
      toast.error('This item is archived.');
    },
    onError: (error) => void report(error, 'open'),
  });
  const restoring = useMutation({
    mutationFn: ({ id, version }: ItemRef) => restoreItem(id, version),
    onSuccess: (_, { name }) => {
      refresh();
      toast.success(`${name} restored`);
    },
    onError: (error) => void report(error, 'change'),
  });

  const confirmDelete = async ({ id, version, name }: ItemRef) => {
    try {
      await archiveItem(id, version);
    } catch (error) {
      // Thrown again, it keeps the question open for another try.
      if (!report(error, 'change')) throw error;
      return;
    }
    refresh();
    toast.success(`${name} archived`);
  };

  const openingId = opening.isPending ? opening.variables : undefined;
  const restoringId = restoring.isPending ? restoring.variables.id : undefined;

  const handlers: ItemActionHandlers = {
    onEdit: canWrite ? ({ id }) => opening.mutate(id) : undefined,
    onDelete: mayDelete ? setDeleting : undefined,
    onRestore: mayDelete ? (item) => restoring.mutate(item) : undefined,
    busyId: openingId ?? restoringId,
  };
  const dialogs = (
    <>
      {canWrite && editing && (
        <AddItemWizard
          // A newer version is another form.
          key={`${editing.id}-${editing.version}`}
          show
          item={editing}
          onClose={() => setEditing(null)}
          onReload={() => opening.mutate(editing.id)}
          reloading={opening.isPending}
        />
      )}
      {mayDelete && deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          variant="warning"
          title={`Archive ${deleting.name}?`}
          description="It leaves the item list and can no longer be chosen. Its code stays its own, and you can restore it any time from Archive."
          confirmLabel="Archive"
          onConfirm={() => confirmDelete(deleting)}
        />
      )}
    </>
  );
  return { canWrite, handlers, dialogs };
}
