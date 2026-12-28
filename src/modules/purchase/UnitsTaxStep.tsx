import { Controller, useFormContext, useWatch } from 'react-hook-form';

import Input from '@/components/form/input/Input';
import NumberField from '@/components/form/number-field/NumberField';
import SelectField from '@/components/form/select-field/SelectField';
import NewEntryField from './NewEntryField';
import NewUnitDialog from './NewUnitDialog';

import { formatCurrency } from '@utils/currency';
import { ITEM_LABELS, UNIT_LABEL, ItemType, isAmount, listsFor, type ItemFormValues } from './item-form';
import { hasGstRate } from './tax-settings';
import { FIXED_HINT, toOptions, usePurchaseLists } from './usePurchaseLists';
import type { ItemDetail } from '@/services/purchase';

/** The select cannot return to empty by itself, so this entry clears it. */
const NO_TDS = 'none';

/** A unit without its symbol: a label is put in title case, which would make "mm" "Mm". */
const unitWord = (name: string) => name.replace(/ \([^()]*\)$/, '');

interface UnitsTaxStepProps {
  /** The saved item being edited. It keeps its base unit, as its quantities are counted in it. */
  item?: ItemDetail;
}

export default function UnitsTaxStep({ item }: UnitsTaxStepProps) {
  const { control, setValue, clearErrors } = useFormContext<ItemFormValues>();
  const lists = usePurchaseLists();
  const loading = lists.isPending;
  const [type, unit, rate, taxTreatment] = useWatch({ control, name: ['type', 'unit', 'rate', 'taxTreatment'] });
  const material = type === ItemType.MATERIAL;
  const chooseUnit = (next: string) => {
    clearErrors('unit');
    setValue('unit', next, { shouldDirty: true });
  };
  const ownLists = listsFor(lists.data, item);
  const units = (lists.data?.units ?? [])
    .filter((row) => row.types.includes(type))
    .map(({ name, group }) => ({ value: name, label: name, group }));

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
              action={item ? undefined : action}
              disabled={!!item}
              hint={item ? FIXED_HINT : undefined}
              name={field.name}
              label={UNIT_LABEL[type]}
              required
              options={units}
              loading={loading}
              value={field.value}
              onValueChange={field.onChange}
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
            options={ownLists?.taxTreatments.map(({ id, name }) => ({ value: id, label: name })) ?? []}
            loading={loading}
            value={field.value}
            onValueChange={field.onChange}
          />
        )}
      />
      {hasGstRate(taxTreatment, ownLists) && (
        <Controller
          control={control}
          name="gstRate"
          render={({ field, fieldState }) => (
            <SelectField
              name={field.name}
              label="GST Rate"
              required
              searchable={false}
              options={ownLists?.gstRates.map((entry) => ({ value: entry.rate, label: `${entry.rate}%` })) ?? []}
              loading={loading}
              value={field.value}
              onValueChange={field.onChange}
              error={fieldState.error}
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
            label={`${ITEM_LABELS[type].rate} per ${unitWord(unit) || 'Unit'}, excluding GST`}
            showSteppers={false}
            hint={isAmount(rate) ? formatCurrency(rate.trim(), 'INR') : undefined}
            error={fieldState.error}
          />
        )}
      />
      {material ? (
        <Controller
          control={control}
          name="barcode"
          render={({ field, fieldState }) => <Input {...field} label="Barcode" error={fieldState.error} />}
        />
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
