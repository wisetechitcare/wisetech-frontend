import { Controller, useFormContext, useWatch } from 'react-hook-form';

import ComboboxField from '@/components/form/combobox-field/ComboboxField';
import Input from '@/components/form/input/Input';
import SelectField from '@/components/form/select-field/SelectField';
import NumberField from '@/components/form/number-field/NumberField';

import { ItemType, type ItemFormValues } from './item-form';
import { SAMPLE_SUPPLIERS, toOptions } from './sample-lists';

const SUPPLIERS_LABEL: Record<ItemType, string> = {
  [ItemType.MATERIAL]: 'Suppliers',
  [ItemType.SERVICE]: 'Vendors',
  [ItemType.LABOUR]: 'Contractors',
};

const blankDetail = (supplierId: string) => ({ supplierId, partCode: '', leadTimeDays: '', minOrderQty: '' });

export default function SuppliersStep() {
  const { control, getValues, setValue } = useFormContext<ItemFormValues>();
  const [type, suppliers, supplierDetails] = useWatch({ control, name: ['type', 'suppliers', 'supplierDetails'] });

  // One details row per chosen supplier, keeping what was already typed.
  const syncSuppliers = (chosen: string[]) => {
    const details = getValues('supplierDetails');
    const rows = chosen.map((id) => details.find((row) => row.supplierId === id) ?? blankDetail(id));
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
        render={({ field }) => (
          <ComboboxField
            name={field.name}
            label={SUPPLIERS_LABEL[type]}
            options={toOptions(SAMPLE_SUPPLIERS)}
            value={field.value}
            onChange={(chosen) => {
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
          render={({ field }) => (
            <SelectField
              name={field.name}
              label="Preferred"
              searchable={false}
              options={toOptions(suppliers)}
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
              <legend className="mb-2 text-sm font-medium">{row.supplierId}</legend>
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
