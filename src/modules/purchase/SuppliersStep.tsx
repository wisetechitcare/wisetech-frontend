import { Controller, useFormContext, useWatch } from 'react-hook-form';

import ComboboxField from '@/components/form/combobox-field/ComboboxField';
import Input from '@/components/form/input/Input';
import SelectField from '@/components/form/select-field/SelectField';
import { ImageField } from '@/ds/patterns/image-field';

import { ItemType, type ItemFormValues } from './item-form';
import { SAMPLE_SUPPLIERS, toOptions } from './sample-lists';

const SUPPLIERS_LABEL: Record<ItemType, string> = {
  [ItemType.MATERIAL]: 'Suppliers',
  [ItemType.SERVICE]: 'Vendors',
  [ItemType.LABOUR]: 'Contractors',
};

// Held in the browser only until saving exists.
const uploadPhoto = async (file: File) => URL.createObjectURL(file);

export default function SuppliersStep() {
  const { control, getValues, setValue } = useFormContext<ItemFormValues>();
  const [type, suppliers] = useWatch({ control, name: ['type', 'suppliers'] });

  const syncPreferred = (chosen: string[]) => {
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
              syncPreferred(chosen);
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
          <Controller
            control={control}
            name="barcode"
            render={({ field }) => <Input {...field} label="Barcode" />}
          />
          <div className="sm:col-span-2">
            <Controller
              control={control}
              name="photoUrl"
              render={({ field }) => (
                <ImageField
                  id={field.name}
                  label="Item Photo"
                  value={field.value}
                  onChange={(url) => field.onChange(url ?? '')}
                  upload={uploadPhoto}
                  accept={['image/png', 'image/jpeg']}
                  maxSizeMB={2}
                />
              )}
            />
          </div>
        </>
      )}
    </div>
  );
}
