import { useState } from 'react';
import { Controller, useFormContext, useWatch } from 'react-hook-form';

import ComboboxField from '@/components/form/combobox-field/ComboboxField';
import Input from '@/components/form/input/Input';
import SelectField from '@/components/form/select-field/SelectField';
import NumberField from '@/components/form/number-field/NumberField';

import { MAX_SUPPLIERS, ItemType, type ItemFormValues } from './item-form';
import { useSupplierSearch } from './usePurchaseLists';

const SUPPLIERS_LABEL: Record<ItemType, string> = {
  [ItemType.MATERIAL]: 'Suppliers',
  [ItemType.SERVICE]: 'Vendors',
  [ItemType.LABOUR]: 'Contractors',
};

const ROW_FIELDS = ['partCode', 'leadTimeDays', 'minOrderQty'] as const;

const blankDetail = (supplierId: string, name: string) =>
  ({ supplierId, name, partCode: '', leadTimeDays: '', minOrderQty: '' });

const searchFailure = (error: unknown) =>
  (error as { response?: { status?: number } }).response?.status === 429
    ? 'Too many searches. Wait a minute and try again.'
    : 'Couldn’t search suppliers. Your entries are kept. Type to try again.';

export default function SuppliersStep() {
  const { control, getValues, setValue, getFieldState, setError, clearErrors } = useFormContext<ItemFormValues>();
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
    // Errors are kept by row number, so each one is moved with its supplier.
    const errors = details.flatMap(({ supplierId }, index) =>
      ROW_FIELDS.flatMap((field) => {
        const { error } = getFieldState(`supplierDetails.${index}.${field}`);
        return error ? [{ supplierId, field, error }] : [];
      }));
    clearErrors('supplierDetails');
    setValue('supplierDetails', rows, { shouldDirty: true });
    errors.forEach(({ supplierId, field, error }) => {
      const index = rows.findIndex((row) => row.supplierId === supplierId);
      if (index >= 0) setError(`supplierDetails.${index}.${field}`, { type: error.type, message: error.message });
    });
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
            label={SUPPLIERS_LABEL[type]}
            options={options}
            value={field.value}
            error={fieldState.error}
            hint={
              suppliers.length >= MAX_SUPPLIERS
                ? `You can add up to ${MAX_SUPPLIERS} suppliers`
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
              label="Preferred"
              searchable={false}
              options={chosenOptions}
              value={field.value}
              onValueChange={field.onChange}
            />
          )}
        />
      )}
      {type === ItemType.MATERIAL && (
        <>
          {supplierDetails.map((row, index) => (
            <fieldset key={row.supplierId} className="grid gap-4 sm:col-span-2 sm:grid-cols-3">
              <legend className="mb-2 text-sm font-medium">{row.name}</legend>
              <Controller
                control={control}
                name={`supplierDetails.${index}.partCode`}
                render={({ field, fieldState }) => (
                  <Input {...field} label="Supplier Code" error={fieldState.error} />
                )}
              />
              <Controller
                control={control}
                name={`supplierDetails.${index}.leadTimeDays`}
                render={({ field, fieldState }) => (
                  <NumberField {...field} label="Lead Time (Days)" showSteppers={false} error={fieldState.error} />
                )}
              />
              <Controller
                control={control}
                name={`supplierDetails.${index}.minOrderQty`}
                render={({ field, fieldState }) => (
                  <NumberField {...field} label="Minimum Order" showSteppers={false} error={fieldState.error} />
                )}
              />
            </fieldset>
          ))}
          <Controller
            control={control}
            name="barcode"
            render={({ field, fieldState }) => <Input {...field} label="Barcode" error={fieldState.error} />}
          />
        </>
      )}
    </div>
  );
}
