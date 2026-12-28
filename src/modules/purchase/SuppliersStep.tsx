import { useState } from 'react';
import { Controller, useFormContext, useWatch } from 'react-hook-form';

import ComboboxField from '@/components/form/combobox-field/ComboboxField';
import SelectField from '@/components/form/select-field/SelectField';

import { ITEM_LABELS, MAX_SUPPLIERS, type ItemFormValues } from './item-form';
import { useSupplierSearch } from './usePurchaseLists';

const blankDetail = (supplierId: string, name: string) =>
  ({ supplierId, name, partCode: '', leadTimeDays: '', minOrderQty: '' });

const searchFailure = (error: unknown) =>
  (error as { response?: { status?: number } }).response?.status === 429
    ? 'Too many searches. Wait a minute and try again.'
    : 'Couldn’t search suppliers. Your entries are kept. Type to try again.';

/** Of a service or labour. */
export default function SuppliersStep() {
  const { control, getValues, setValue } = useFormContext<ItemFormValues>();
  const [type, suppliers, supplierDetails] = useWatch({ control, name: ['type', 'suppliers', 'supplierDetails'] });

  const [search, setSearch] = useState<string>('');
  const found = useSupplierSearch(search);
  // The chosen ones stay listed whatever the search returns, or their chips would go.
  const chosenOptions = supplierDetails
    .filter((row) => suppliers.includes(row.supplierId))
    .map((row) => ({ value: row.supplierId, label: row.name }));
  const options = [
    ...chosenOptions,
    ...(found.data ?? []).filter((row) => !suppliers.includes(row.id)).map((row) => ({ value: row.id, label: row.name })),
  ];

  // One details row per chosen supplier, keeping what was already typed.
  const syncSuppliers = (chosen: string[]) => {
    const details = getValues('supplierDetails');
    const rows = chosen.map((id) =>
      details.find((row) => row.supplierId === id) ??
      blankDetail(id, options.find((option) => option.value === id)?.label ?? id));
    setValue('supplierDetails', rows, { shouldDirty: true });
    const current = getValues('preferredSupplier');
    const kept = chosen.includes(current) ? current : '';
    setValue('preferredSupplier', chosen.length === 1 ? chosen[0] : kept, { shouldDirty: true });
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Controller
        control={control}
        name="suppliers"
        render={({ field, fieldState }) => (
          <ComboboxField
            name={field.name}
            label={ITEM_LABELS[type].suppliers}
            options={options}
            value={field.value}
            error={fieldState.error}
            hint={
              suppliers.length >= MAX_SUPPLIERS
                ? `You can add up to ${MAX_SUPPLIERS} ${ITEM_LABELS[type].suppliers.toLowerCase()}`
                : found.isError ? searchFailure(found.error) : undefined
            }
            onSearchChange={setSearch}
            emptyMessage={found.searching ? 'Searching…' : undefined}
            onChange={(next) => {
              const chosen = next.slice(0, MAX_SUPPLIERS);
              field.onChange(chosen);
              syncSuppliers(chosen);
            }}
          />
        )}
      />
      {suppliers.length > 0 && (
        <Controller
          control={control}
          name="preferredSupplier"
          render={({ field, fieldState }) => (
            <SelectField
              name={field.name}
              error={fieldState.error}
              label={ITEM_LABELS[type].preferred}
              options={chosenOptions}
              value={field.value}
              onValueChange={field.onChange}
            />
          )}
        />
      )}
    </div>
  );
}
