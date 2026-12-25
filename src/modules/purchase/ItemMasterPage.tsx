import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';

import Button from '@/components/common/button/Button';
import { PageHeader } from '@/ds/patterns/page-header';
import { SectionGuard } from '@app/modules/common/components/SectionGuard';
import AddItemWizard from './AddItemWizard';
import ItemTable from './ItemTable';

import { itemPath } from './ItemLink';
import { ITEMS_SECTION, useItemActions } from './useItemActions';
import { usePurchaseRealtime } from './usePurchaseRealtime';

function ItemMaster() {
  const [isAdding, setIsAdding] = useState<boolean>(false);
  const { canWrite, handlers, dialogs } = useItemActions();
  const navigate = useNavigate();
  const { search } = useLocation();
  usePurchaseRealtime();

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <PageHeader
        title="Item Master"
        actions={
          canWrite && (
            <Button type="button" startIcon={<Plus />} onClick={() => setIsAdding(true)}>
              Add Item
            </Button>
          )
        }
      />
      <ItemTable
        {...handlers}
        onAdd={canWrite ? () => setIsAdding(true) : undefined}
        onOpen={({ id }) => navigate(itemPath(id), { state: { listSearch: search } })}
      />
      {canWrite && isAdding && (
        <AddItemWizard show onClose={() => setIsAdding(false)} />
      )}
      {dialogs}
    </div>
  );
}

export default function ItemMasterPage() {
  return (
    <SectionGuard module={ITEMS_SECTION}>
      <ItemMaster />
    </SectionGuard>
  );
}
