import { useState } from 'react';
import { Controller, useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';

import Button from '@/components/common/button/Button';
import IconButton from '@/components/common/button/IconButton';
import NumberField from '@/components/form/number-field/NumberField';
import SelectField from '@/components/form/select-field/SelectField';
import SwitchField from '@/components/form/switch-field/SwitchField';

import { ButtonVariant } from '@/components/common/button/button-variants';
import { IST_TZ } from '@/constants/timezone';
import { formatCurrency } from '@utils/currency';
import { ItemType, TaxTreatment, isAmount, type ItemFormValues } from './item-form';
import { TDS_WORK_TYPES, UNITS, gstRatesOn, toOptions } from './sample-lists';

const UNIT_LABEL: Record<ItemType, string> = {
  [ItemType.MATERIAL]: 'Base Unit',
  [ItemType.SERVICE]: 'Unit',
  [ItemType.LABOUR]: 'Pay Basis',
};

const TAX_OPTIONS = [
  { value: TaxTreatment.TAXABLE, label: 'Taxable' },
  { value: TaxTreatment.NIL, label: 'Nil Rated' },
  { value: TaxTreatment.EXEMPT, label: 'Exempt' },
  { value: TaxTreatment.NON_GST, label: 'Non-GST' },
];

/** The select cannot return to empty by itself, so this entry clears it. */
const NO_TDS = 'none';

const todayInIndia = () => new Intl.DateTimeFormat('en-CA', { timeZone: IST_TZ }).format(new Date());

export default function UnitsTaxStep() {
  const { control, getValues, setValue } = useFormContext<ItemFormValues>();
  const [type, unit, rate, taxTreatment, trackStock, otherUnits] = useWatch({
    control,
    name: ['type', 'unit', 'rate', 'taxTreatment', 'trackStock', 'otherUnits'],
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'otherUnits' });
  const [factorsCleared, setFactorsCleared] = useState<boolean>(false);
  const material = type === ItemType.MATERIAL;
  const unitChoices = [...new Set([unit, ...otherUnits.map((row) => row.unit)].filter(Boolean))];

  // A factor says how many base units another unit holds, so it means nothing under a new base unit.
  const clearFactors = () => {
    getValues('otherUnits').forEach((row, index) => {
      if (!row.factor) return;
      setValue(`otherUnits.${index}.factor`, '', { shouldDirty: true });
      setFactorsCleared(true);
    });
  };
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
            onValueChange={(next) => {
              if (field.value && next !== field.value) clearFactors();
              field.onChange(next);
            }}
            error={fieldState.error}
          />
        )}
      />
      <Controller
        control={control}
        name="taxTreatment"
        render={({ field }) => (
          <SelectField
            name={field.name}
            label="Tax Treatment"
            required
            searchable={false}
            options={TAX_OPTIONS}
            value={field.value}
            onValueChange={field.onChange}
          />
        )}
      />
      {taxTreatment === TaxTreatment.TAXABLE && (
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
      )}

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
          {factorsCleared && otherUnits.some((row) => !row.factor) && (
            <p role="status" className="text-sm text-muted-foreground">
              Enter the quantity again for the new base unit
            </p>
          )}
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

      {material && (
        <Controller
          control={control}
          name="purchaseUnit"
          render={({ field }) => (
            <SelectField
              name={field.name}
              label="Purchase Unit"
              searchable={false}
              placeholder="Same as base unit"
              options={toOptions(unitChoices)}
              value={unitChoices.includes(field.value) ? field.value : ''}
              onValueChange={field.onChange}
            />
          )}
        />
      )}
      <Controller
        control={control}
        name="rate"
        render={({ field, fieldState }) => (
          <NumberField
            {...field}
            label={`${type === ItemType.LABOUR ? 'Rate per Worker' : 'Purchase Rate'} per ${unit || 'Unit'}, excluding GST`}
            showSteppers={false}
            hint={isAmount(rate) ? formatCurrency(rate.trim(), 'INR') : undefined}
            error={fieldState.error}
          />
        )}
      />
      {material ? (
        <>
          <div className="flex h-11 items-center self-end">
            <Controller
              control={control}
              name="trackStock"
              render={({ field }) => (
                <SwitchField
                  name={field.name}
                  label="Track Stock"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </div>
          {trackStock && (
            <Controller
              control={control}
              name="minStock"
              render={({ field, fieldState }) => (
                <NumberField {...field} label="Minimum Stock" showSteppers={false} error={fieldState.error} />
              )}
            />
          )}
        </>
      ) : (
        <Controller
          control={control}
          name="tdsWorkType"
          render={({ field }) => (
            <SelectField
              name={field.name}
              label="Type of Work for TDS"
              searchable={false}
              options={[{ value: NO_TDS, label: 'Not applicable' }, ...toOptions(TDS_WORK_TYPES)]}
              value={field.value}
              onValueChange={(next) => field.onChange(next === NO_TDS ? '' : next)}
            />
          )}
        />
      )}
    </div>
  );
}
