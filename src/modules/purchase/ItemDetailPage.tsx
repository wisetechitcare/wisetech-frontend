import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { BookOpenText, Layers, LayoutList, Plus, Truck, Upload } from 'lucide-react';

import Button from '@/components/common/button/Button';
import { ButtonSize } from '@/components/common/button/button-variants';
import { EmptyState } from '@/ds/patterns/empty-state';
import { Skeleton } from '@/ds/ui/skeleton';
import { SectionGuard } from '@app/modules/common/components/SectionGuard';
import { UnderlineTabs } from '@app/modules/common/components/ui';
import CompanyCatalogue from '@pages/employee/companies/companies/components/CompanyCatalogue';
import AddItemWizard from './AddItemWizard';
import { ItemActionsContext, ItemButtons } from './ItemActions';
import ItemHeader from './ItemHeader';
import ItemOverview from './ItemOverview';
import ItemSuppliers from './ItemSuppliers';
import ItemVariants from './ItemVariants';

import { variantOf } from './item-form';
import { ITEMS_PATH } from './ItemLink';
import { ITEMS_SECTION, useItemActions } from './useItemActions';
import { ITEMS_KEY } from './usePurchaseLists';
import { usePurchaseRealtime } from './usePurchaseRealtime';
import { getItem } from '@/services/purchase';
import { useTabKeyRoute } from '@app/hooks/useTabRoute';

enum ItemTab {
  OVERVIEW = 'overview',
  VARIANTS = 'variants',
  CATALOGUE = 'catalogue',
  SUPPLIERS = 'suppliers',
}
const TAB_KEYS = Object.values(ItemTab);

const isNotFound = (error: unknown) => (error as { response?: { status?: number } } | null)?.response?.status === 404;

function ItemDetails() {
  const { itemId = '' } = useParams();
  const navigate = useNavigate();
  const state = useLocation().state as { listSearch?: string; isFromElsewhere?: boolean } | null;
  const { activeKey, setActiveKey } = useTabKeyRoute(undefined, TAB_KEYS);
  const { canWrite, handlers, dialogs } = useItemActions();
  const [isAddingVariant, setIsAddingVariant] = useState<boolean>(false);
  const [isUploadRequested, setIsUploadRequested] = useState<boolean>(false);
  usePurchaseRealtime();
  // Under the items' key, so that every change to an item, here or by someone else, reads it again.
  const { data: item, error, refetch } = useQuery({
    queryKey: [...ITEMS_KEY, 'detail', itemId],
    queryFn: () => getItem(itemId),
    retry: (count, failure) => !isNotFound(failure) && count < 2,
  });
  const back = () => (state?.isFromElsewhere ? navigate(-1) : navigate(`${ITEMS_PATH}${state?.listSearch ?? ''}`));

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
  const canEdit = canWrite && !item.archived;
  const tabs = [
    { key: ItemTab.OVERVIEW, label: 'Overview', icon: LayoutList },
    // A variant has none of its own.
    ...(!item.parent
      ? [{ key: ItemTab.VARIANTS, label: 'Variants', icon: Layers, count: item.variants?.length ?? 0 }]
      : []),
    { key: ItemTab.CATALOGUE, label: 'Catalogue', icon: BookOpenText },
    { key: ItemTab.SUPPLIERS, label: 'Suppliers', icon: Truck, count: item.suppliers.length },
  ];

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <ItemHeader
        item={item}
        onBack={back}
        actions={
          <ItemActionsContext.Provider value={item.archived ? { onRestore, busyId } : { onEdit, onDelete, busyId }}>
            <div className="flex flex-wrap gap-2">
              {canEdit && !item.parent && (
                <Button type="button" startIcon={<Plus />} onClick={() => setIsAddingVariant(true)}>Add Variant</Button>
              )}
              <ItemButtons item={item} />
            </div>
          </ItemActionsContext.Provider>
        }
      />
      <UnderlineTabs
        ariaLabel="Item sections"
        tabs={tabs}
        value={activeKey as ItemTab}
        onChange={setActiveKey}
        actions={canEdit && activeKey === ItemTab.CATALOGUE && (
          <Button type="button" size={ButtonSize.SM} startIcon={<Upload />} onClick={() => setIsUploadRequested(true)}>Upload Catalogue</Button>
        )}
      />
      {activeKey === ItemTab.OVERVIEW && <ItemOverview item={item} />}
      {activeKey === ItemTab.VARIANTS && !item.parent && (
        <ItemVariants item={item} onAdd={canEdit ? () => setIsAddingVariant(true) : undefined} />
      )}
      {activeKey === ItemTab.CATALOGUE && (
        <CompanyCatalogue
          key={item.id}
          owner="item"
          ownerId={item.id}
          canWrite={canEdit}
          addRequested={isUploadRequested}
          onAddHandled={() => setIsUploadRequested(false)}
        />
      )}
      {activeKey === ItemTab.SUPPLIERS && <ItemSuppliers item={item} canEdit={canEdit} />}
      {canEdit && isAddingVariant && (
        <AddItemWizard show initialValues={variantOf(item)} parentItem={item} onClose={() => setIsAddingVariant(false)} />
      )}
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
