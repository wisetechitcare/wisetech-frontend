import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { BookOpenText, LayoutList, Pencil, RotateCcw, Trash2, Truck } from 'lucide-react';

import Button from '@/components/common/button/Button';
import { EmptyState } from '@/ds/patterns/empty-state';
import { Skeleton } from '@/ds/ui/skeleton';
import { SectionGuard } from '@app/modules/common/components/SectionGuard';
import { UnderlineTabs } from '@app/modules/common/components/ui';
import ItemHeader from './ItemHeader';
import ItemOverview from './ItemOverview';
import ItemSuppliers from './ItemSuppliers';

import { ButtonVariant } from '@/components/common/button/button-variants';
import { ITEMS_PATH } from './ItemLink';
import { ITEMS_SECTION, useItemActions } from './useItemActions';
import { ITEMS_KEY } from './usePurchaseLists';
import { usePurchaseRealtime } from './usePurchaseRealtime';
import { getItem } from '@/services/purchase';
import { useTabKeyRoute } from '@app/hooks/useTabRoute';

enum ItemTab {
  OVERVIEW = 'overview',
  CATALOGUE = 'catalogue',
  SUPPLIERS = 'suppliers',
}
const TAB_KEYS = Object.values(ItemTab);

const isNotFound = (error: unknown) => (error as { response?: { status?: number } } | null)?.response?.status === 404;

function ItemDetails() {
  const { itemId = '' } = useParams();
  const navigate = useNavigate();
  const state = useLocation().state as { listSearch?: string } | null;
  const { activeKey, setActiveKey } = useTabKeyRoute(undefined, TAB_KEYS);
  const { canWrite, handlers, dialogs } = useItemActions();
  usePurchaseRealtime();
  // Under the items' key, so that every change to an item, here or by someone else, reads it again.
  const { data: item, error, refetch } = useQuery({
    queryKey: [...ITEMS_KEY, 'detail', itemId],
    queryFn: () => getItem(itemId),
    retry: (count, failure) => !isNotFound(failure) && count < 2,
  });
  const back = () => navigate(`${ITEMS_PATH}${state?.listSearch ?? ''}`);

  if (!item) {
    if (!error) {
      return (
        <div role="status" aria-label="Loading the item" className="space-y-4 p-4 sm:p-6">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      );
    }
    return (
      <div className="p-4 sm:p-6">
        <EmptyState
          title={isNotFound(error) ? 'This item does not exist' : 'The item could not be loaded'}
          description={isNotFound(error) ? undefined : 'Check your connection and try again.'}
          action={
            isNotFound(error)
              ? <Button onClick={back}>Back to Item Master</Button>
              : <Button onClick={() => void refetch()}>Retry</Button>
          }
        />
      </div>
    );
  }

  const { onEdit, onDelete, onRestore, busyId } = handlers;
  const tabs = [
    { key: ItemTab.OVERVIEW, label: 'Overview', icon: LayoutList },
    { key: ItemTab.CATALOGUE, label: 'Catalogue', icon: BookOpenText },
    { key: ItemTab.SUPPLIERS, label: 'Suppliers', icon: Truck, count: item.suppliers.length },
  ];

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <ItemHeader
        item={item}
        onBack={back}
        actions={
          item.archived
            ? onRestore && (
                <Button startIcon={<RotateCcw />} loading={busyId === item.id} onClick={() => onRestore(item)}>Restore</Button>
              )
            : (onEdit || onDelete) && (
                <>
                  {onDelete && (
                    <Button variant={ButtonVariant.OUTLINE} startIcon={<Trash2 />} onClick={() => onDelete(item)}>Delete</Button>
                  )}
                  {onEdit && (
                    <Button startIcon={<Pencil />} loading={busyId === item.id} onClick={() => onEdit(item)}>Edit</Button>
                  )}
                </>
              )
        }
      />
      <UnderlineTabs
        ariaLabel="Item sections"
        tabs={tabs}
        value={activeKey as ItemTab}
        onChange={setActiveKey}
      />
      {activeKey === ItemTab.OVERVIEW && <ItemOverview item={item} />}
      {activeKey === ItemTab.CATALOGUE && (
        <EmptyState title="No catalogue yet" description="Catalogues for this item will be shown here." />
      )}
      {activeKey === ItemTab.SUPPLIERS && <ItemSuppliers item={item} canEdit={canWrite && !item.archived} />}
      {dialogs}
    </div>
  );
}

export default function ItemDetailPage() {
  return (
    <SectionGuard module={ITEMS_SECTION}>
      <ItemDetails />
    </SectionGuard>
  );
}
