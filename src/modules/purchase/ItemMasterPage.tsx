import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Plus } from 'lucide-react';

import Button from '@/components/common/button/Button';
import { PageHeader } from '@/ds/patterns/page-header';
import { SectionGuard } from '@app/modules/common/components/SectionGuard';
import AddItemWizard from './AddItemWizard';

import { usePurchaseRealtime } from './usePurchaseRealtime';
import { canSection } from '@utils/can';
import type { RootState } from '@redux/store';

function ItemMaster() {
  const [isAdding, setIsAdding] = useState<boolean>(false);
  useSelector((state: RootState) => state.authz.access);
  const canWrite = canSection('purchase.items', 'write');
  usePurchaseRealtime();

  return (
    <div className="p-4 sm:p-6">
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
      {canWrite && isAdding && (
        <AddItemWizard show onClose={() => setIsAdding(false)} />
      )}
    </div>
  );
}

export default function ItemMasterPage() {
  return (
    <SectionGuard module="purchase.items">
      <ItemMaster />
    </SectionGuard>
  );
}
