import { Controller, useFormContext, useWatch } from 'react-hook-form';

import Input from '@/components/form/input/Input';
import SelectField from '@/components/form/select-field/SelectField';

import { ITEM_LABELS, ItemType, listsFor, type ItemFormValues } from './item-form';
import { hasGstRate } from './tax-settings';
import { toOptions, usePurchaseLists } from './usePurchaseLists';
import type { ItemDetail } from '@/services/purchase';

/** The select cannot return to empty by itself, so this entry clears it. */
const NO_TDS = 'none';

interface TaxStepProps {
  /** The saved item being edited. */
  item?: ItemDetail;
}

export default function TaxStep({ item }: TaxStepProps) {
  const { control } = useFormContext<ItemFormValues>();
  const lists = usePurchaseLists();
  const loading = lists.isPending;
  const [type, taxTreatment] = useWatch({ control, name: ['type', 'taxTreatment'] });
  const ownLists = listsFor(lists.data, item);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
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
      {/* Always starts a row, also when there is no GST rate. */}
      <div className="sm:col-start-1">
        <Controller
          control={control}
          name="taxCode"
          render={({ field, fieldState }) => (
            <Input {...field} label={ITEM_LABELS[type].taxCode} inputMode="numeric" error={fieldState.error} />
          )}
        />
      </div>
      {type !== ItemType.MATERIAL && (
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
