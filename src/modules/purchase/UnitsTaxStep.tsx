import { Controller, useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';

import Button from '@/components/common/button/Button';
import IconButton from '@/components/common/button/IconButton';
import NumberField from '@/components/form/number-field/NumberField';
import SelectField from '@/components/form/select-field/SelectField';

import { ButtonVariant } from '@/components/common/button/button-variants';
import { IST_TZ } from '@/constants/timezone';
import { formatCurrency } from '@utils/currency';
import { ItemType, isAmount, type ItemFormValues } from './item-form';
import { TDS_WORK_TYPES, UNITS, gstRatesOn, toOptions } from './sample-lists';

const UNIT_LABEL: Record<ItemType, string> = {
  [ItemType.MATERIAL]: 'Base Unit',
  [ItemType.SERVICE]: 'Unit',
  [ItemType.LABOUR]: 'Pay Basis',
};

const todayInIndia = () => new Intl.DateTimeFormat('en-CA', { timeZone: IST_TZ }).format(new Date());

export default function UnitsTaxStep() {
  const { control } = useFormContext<ItemFormValues>();
  const [type, unit, rate] = useWatch({ control, name: ['type', 'unit', 'rate'] });
  const { fields, append, remove } = useFieldArray({ control, name: 'otherUnits' });
  const material = type === ItemType.MATERIAL;
  const gstOptions = gstRatesOn(todayInIndia()).map((value) => ({ value, label: `${value}%` }));

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Controller
        control={control}
        name="unit"
        render={({ field, fieldState }) => (
          <SelectField
            name={field.name}
            label={UNIT_LABEL[type]}
            required
            options={toOptions(UNITS[type])}
            value={field.value}
            onValueChange={field.onChange}
            error={fieldState.error}
          />
        )}
      />
      <Controller
        control={control}
        name="gstRate"
        render={({ field, fieldState }) => (
          <SelectField
            name={field.name}
            label="GST Rate"
            required
            searchable={false}
            options={gstOptions}
            value={field.value}
            onValueChange={field.onChange}
            error={fieldState.error}
          />
        )}
      />

      {material && (
        <div className="space-y-3 sm:col-span-2">
          {fields.map((row, index) => (
            <div key={row.id} className="flex flex-wrap items-start gap-2 gap-y-4 sm:flex-nowrap">
              <span className="flex h-11 items-center self-end text-sm text-muted-foreground">1</span>
              <div className="min-w-0 flex-1">
                <Controller
                  control={control}
                  name={`otherUnits.${index}.unit`}
                  render={({ field, fieldState }) => (
                    <SelectField
                      name={field.name}
                      label="Other Unit"
                      options={toOptions(UNITS[ItemType.MATERIAL])}
                      value={field.value}
                      onValueChange={field.onChange}
                      error={fieldState.error}
                    />
                  )}
                />
              </div>
              <div className="basis-full sm:hidden" />
              <span className="flex h-11 items-center self-end text-sm text-muted-foreground">=</span>
              <div className="min-w-0 flex-1">
                <Controller
                  control={control}
                  name={`otherUnits.${index}.factor`}
                  render={({ field, fieldState }) => (
                    <NumberField
                      {...field}
                      label={`Quantity in ${unit || 'Base Unit'}`}
                      showSteppers={false}
                      error={fieldState.error}
                    />
                  )}
                />
              </div>
              <div className="flex h-11 items-center self-end">
                <IconButton
                  type="button"
                  variant={ButtonVariant.TINTED}
                  icon={<Trash2 />}
                  label="Remove Unit"
                  tooltip
                  onClick={() => remove(index)}
                />
              </div>
            </div>
          ))}
          <Button
            type="button"
            variant={ButtonVariant.OUTLINE}
            startIcon={<Plus />}
            onClick={() => append({ unit: '', factor: '' })}
          >
            Add Unit
          </Button>
        </div>
      )}

      <Controller
        control={control}
        name="rate"
        render={({ field, fieldState }) => (
          <NumberField
            {...field}
            label={type === ItemType.LABOUR ? 'Rate per Worker' : 'Standard Rate'}
            showSteppers={false}
            hint={isAmount(rate) ? formatCurrency(rate.trim(), 'INR') : undefined}
            error={fieldState.error}
          />
        )}
      />
      {material ? (
        <Controller
          control={control}
          name="minStock"
          render={({ field, fieldState }) => (
            <NumberField {...field} label="Minimum Stock" showSteppers={false} error={fieldState.error} />
          )}
        />
      ) : (
        <Controller
          control={control}
          name="tdsWorkType"
          render={({ field }) => (
            <SelectField
              name={field.name}
              label="Type of Work for TDS"
              searchable={false}
              options={toOptions(TDS_WORK_TYPES)}
              value={field.value}
              onValueChange={field.onChange}
            />
          )}
        />
      )}
    </div>
  );
}
