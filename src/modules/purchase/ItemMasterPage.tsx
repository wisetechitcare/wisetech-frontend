import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { GitCompareArrows, Package, Settings } from 'lucide-react';

import MaterialHeaderTab from '@app/modules/common/components/MaterialHeaderTab';
import { SectionGuard } from '@app/modules/common/components/SectionGuard';
import { EmptyState } from '@/ds/patterns/empty-state';
import { PageTitle } from '@metronic/layout/core';
import AddItemWizard from './AddItemWizard';
import ItemTable from './ItemTable';
import ItemTypeDialog from './ItemTypeDialog';
import PurchaseConfigure from './PurchaseConfigure';

import { useTabRoute } from '@app/hooks/useTabRoute';
import type { ItemType } from './item-form';
import { ITEMS_PATH, itemPath } from './ItemLink';
import { ITEMS_SECTION, useItemActions } from './useItemActions';
import { usePurchaseRealtime } from './usePurchaseRealtime';

function ItemMaster() {
  const [isChoosing, setIsChoosing] = useState<boolean>(false);
  const [newType, setNewType] = useState<ItemType | null>(null);
  const { canWrite, handlers, dialogs } = useItemActions();
  const navigate = useNavigate();
  const { search } = useLocation();
  usePurchaseRealtime();

  const tabItems = [
    {
      title: 'Products List',
      icon: Package,
      component: (
        <ItemTable
          {...handlers}
          onAdd={canWrite ? () => setIsChoosing(true) : undefined}
          onOpen={({ id }) => navigate(itemPath(id), { state: { listSearch: search } })}
        />
      ),
    },
    { title: 'BOQ List', icon: GitCompareArrows, component: <EmptyState title="Coming soon" /> },
    ...(canWrite ? [{ title: 'Configure', icon: Settings, component: <PurchaseConfigure /> }] : []),
  ];
  // The titles are the addresses too: keep TAB_PATHS.items in step.
  const { activeTab, setActiveTab } = useTabRoute(ITEMS_PATH, tabItems.map(({ title }) => title));

  return (
    <>
      <PageTitle>Item Master</PageTitle>
      <MaterialHeaderTab tabItems={tabItems} activeTab={activeTab} onTabChange={setActiveTab} />
      {canWrite && isChoosing && (
        <ItemTypeDialog
          onClose={() => setIsChoosing(false)}
          onChoose={(type) => {
            setIsChoosing(false);
            setNewType(type);
          }}
        />
      )}
      {canWrite && newType && (
        <AddItemWizard
          show
          initialValues={{ type: newType }}
          onClose={() => setNewType(null)}
          onChangeType={() => {
            setNewType(null);
            setIsChoosing(true);
          }}
        />
      )}
      {dialogs}
    </>
  );
}

export default function ItemMasterPage() {
  return (
    <SectionGuard module={ITEMS_SECTION}>
      <ItemMaster />
    </SectionGuard>
  );
}
