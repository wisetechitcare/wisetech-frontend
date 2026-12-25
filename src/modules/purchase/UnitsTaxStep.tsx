import { useState } from 'react';
import { Controller, useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';

import Button from '@/components/common/button/Button';
import IconButton from '@/components/common/button/IconButton';
import NumberField from '@/components/form/number-field/NumberField';
import SelectField from '@/components/form/select-field/SelectField';
import SwitchField from '@/components/form/switch-field/SwitchField';
import NewEntryField from './NewEntryField';
import NewUnitDialog from './NewUnitDialog';

import { ButtonVariant } from '@/components/common/button/button-variants';
import { formatCurrency } from '@utils/currency';
import { MAX_OTHER_UNITS, TAX_OPTIONS, UNIT_LABEL, ItemType, TaxTreatment, isAmount, type ItemFormValues } from './item-form';
import { FIXED_HINT, toOptions, usePurchaseLists } from './usePurchaseLists';

/** The select cannot return to empty by itself, so this entry clears it. */
const NO_TDS = 'none';

/** A unit without its symbol: a label is put in title case, which would make "mm" "Mm". */
const unitWord = (name: string) => name.replace(/ \([^()]*\)$/, '');

/** `isEditing`: a saved item keeps its base unit, as its quantities are counted in it. */
export default function UnitsTaxStep({ isEditing = false }: { isEditing?: boolean }) {
  const { control, getValues, setValue, clearErrors, formState } = useFormContext<ItemFormValues>();
  const lists = usePurchaseLists();
  const loading = lists.isPending;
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
  const chooseUnit = (next: string) => {
    if (unit && next !== unit) clearFactors();
    clearErrors('unit');
    setValue('unit', next, { shouldDirty: true });
  };
  const gstOptions = (lists.data?.gstRates ?? []).map((value) => ({ value, label: `${value}%` }));
  const unitsFor = (itemType: ItemType) =>
    (lists.data?.units ?? [])
      .filter((row) => row.types.includes(itemType))
      .map(({ name, group }) => ({ value: name, label: name, group }));
  const rowsError = formState.errors.otherUnits?.message ?? formState.errors.otherUnits?.root?.message;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <NewEntryField
        label="New Unit"
        dialog={(props) => <NewUnitDialog {...props} type={type} onChosen={(entry) => chooseUnit(entry.name)} />}
      >
        {(action) => <Controller
          control={control}
          name="unit"
          render={({ field, fieldState }) => (
            <SelectField
              action={isEditing ? undefined : action}
              disabled={isEditing}
              hint={isEditing ? FIXED_HINT : undefined}
              name={field.name}
              label={UNIT_LABEL[type]}
              required
              options={unitsFor(type)}
              loading={loading}
              value={field.value}
              onValueChange={(next) => {
                if (field.value && next !== field.value) clearFactors();
                field.onChange(next);
              }}
              error={fieldState.error}
            />
          )}
        />}
      </NewEntryField>
      <Controller
        control={control}
        name="taxTreatment"
        render={({ field, fieldState }) => (
          <SelectField
            name={field.name}
            error={fieldState.error}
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
              loading={loading}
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
                      options={unitsFor(ItemType.MATERIAL)}
                      loading={loading}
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
                      label={`Quantity in ${unitWord(unit) || 'Base Unit'}`}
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
          {rowsError && <p role="alert" className="text-sm text-destructive">{rowsError}</p>}
          {fields.length < MAX_OTHER_UNITS ? (
            <Button
              type="button"
              variant={ButtonVariant.OUTLINE}
              startIcon={<Plus />}
              onClick={() => append({ unit: '', factor: '' })}
            >
              Add Unit
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">You can add up to {MAX_OTHER_UNITS} other units</p>
          )}
        </div>
      )}

      {material && (
        <Controller
          control={control}
          name="purchaseUnit"
          render={({ field, fieldState }) => (
            <SelectField
              name={field.name}
              error={fieldState.error}
              loading={loading}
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
            label={`${type === ItemType.LABOUR ? 'Rate per Worker' : 'Purchase Rate'} per ${unitWord(unit) || 'Unit'}, excluding GST`}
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
          render={({ field, fieldState }) => (
            <SelectField
              name={field.name}
              error={fieldState.error}
              loading={loading}
              label="Type of Work for TDS"
              searchable={false}
              options={[{ value: NO_TDS, label: 'Not applicable' }, ...toOptions(lists.data?.tdsWorkTypes ?? [])]}
              value={field.value}
              onValueChange={(next) => field.onChange(next === NO_TDS ? '' : next)}
            />
          )}
        />
      )}
    </div>
  );
}
