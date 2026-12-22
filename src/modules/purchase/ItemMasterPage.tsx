import { useState } from 'react';
import { Plus } from 'lucide-react';

import Button from '@/components/common/button/Button';
import { PageHeader } from '@/ds/patterns/page-header';
import AddItemWizard from './AddItemWizard';

import { toast } from '@/ds/ui/sonner';

const reportNotSaved = () => {
  toast.info('Not saved: saving isn’t connected yet.');
};

export default function ItemMasterPage() {
  const [isAdding, setIsAdding] = useState<boolean>(false);

  return (
    <div className="p-4 sm:p-6">
      <PageHeader
        title="Item Master"
        actions={
          <Button type="button" startIcon={<Plus />} onClick={() => setIsAdding(true)}>
            Add Item
          </Button>
        }
      />
      {isAdding && <AddItemWizard show onClose={() => setIsAdding(false)} onSave={reportNotSaved} />}
    </div>
  );
}
