import { useState, type FormEvent } from 'react';

import Button from '@/components/common/button/Button';
import ComboboxField from '@/components/form/combobox-field/ComboboxField';
import { FormDialog } from '@/ds/patterns/form-dialog';

import { ButtonVariant } from '@/components/common/button/button-variants';
import { MAX_SUPPLIERS } from './item-form';
import { useSupplierSearch } from './usePurchaseLists';
import type { ItemSupplier, PurchaseSupplier } from '@/services/purchase';

interface AddSuppliersDialogProps {
  /** Already on the item, so not offered again. */
  suppliers: ItemSupplier[];
  onClose: () => void;
  onAdd: (companyIds: string[]) => void;
  isSaving: boolean;
}

const FORM_ID = 'add-suppliers';

/** Chooses from the companies that are in the system. */
export default function AddSuppliersDialog({ suppliers, onClose, onAdd, isSaving }: AddSuppliersDialogProps) {
  const [chosen, setChosen] = useState<PurchaseSupplier[]>([]);
  const [search, setSearch] = useState<string>('');
  const [isMissing, setIsMissing] = useState<boolean>(false);
  const found = useSupplierSearch(search);
  const listed = new Set([...suppliers, ...chosen].map((row) => row.id));
  // The chosen ones stay whatever the search returns, or their chips would go.
  const companies = [...chosen, ...(found.data ?? []).filter((row) => !listed.has(row.id))];
  const room = MAX_SUPPLIERS - suppliers.length;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setIsMissing(!chosen.length);
    if (chosen.length && !isSaving) onAdd(chosen.map((row) => row.id));
  };

  return (
    <FormDialog
      open
      onOpenChange={(next) => !next && onClose()}
      title="Add Suppliers"
      size="sm"
      dirty={chosen.length > 0}
      submitting={isSaving}
      footer={(requestClose) => (
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant={ButtonVariant.OUTLINE} disabled={isSaving} onClick={requestClose}>Cancel</Button>
          <Button type="submit" form={FORM_ID} loading={isSaving}>Add</Button>
        </div>
      )}
    >
      <form id={FORM_ID} noValidate onSubmit={submit}>
        <ComboboxField
          name="companies"
          label="Companies"
          required
          placeholder="Search your companies"
          options={companies.map(({ id, name }) => ({ value: id, label: name }))}
          value={chosen.map((row) => row.id)}
          onChange={(ids) => {
            setIsMissing(false);
            setChosen(companies.filter((row) => ids.includes(row.id)).slice(0, room));
          }}
          onSearchChange={setSearch}
          emptyMessage={found.searching ? 'Searching…' : 'No company found. Add it under Companies first.'}
          error={isMissing}
          hint={
            isMissing ? 'Choose a company'
              : found.isError ? 'Couldn’t search companies. Type to try again.'
                : chosen.length >= room ? `An item can have up to ${MAX_SUPPLIERS} suppliers` : undefined
          }
        />
      </form>
    </FormDialog>
  );
}
