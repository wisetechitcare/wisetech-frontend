import { Controller, useFormContext, useWatch } from 'react-hook-form';

import NumberField from '@/components/form/number-field/NumberField';
import SelectField from '@/components/form/select-field/SelectField';
import NewEntryField from './NewEntryField';
import NewUnitDialog from './NewUnitDialog';

import { formatCurrency } from '@utils/currency';
import { ITEM_LABELS, UNIT_LABEL, isAmount, type ItemFormValues } from './item-form';
import { FIXED_HINT, usePurchaseLists } from './usePurchaseLists';

/** A unit without its symbol: a label is put in title case, which would make "mm" "Mm". */
const unitWord = (name: string) => name.replace(/ \([^()]*\)$/, '');

interface UnitFieldsProps {
  /** Of a saved item: it keeps its base unit, as its quantities are counted in it. */
  isUnitFixed: boolean;
}

/** The unit and the rate for one of it, as two cells of the form's grid. */
export default function UnitFields({ isUnitFixed }: UnitFieldsProps) {
  const { control, setValue, clearErrors } = useFormContext<ItemFormValues>();
  const lists = usePurchaseLists();
  const [type, unit, rate] = useWatch({ control, name: ['type', 'unit', 'rate'] });
  const chooseUnit = (next: string) => {
    clearErrors('unit');
    setValue('unit', next, { shouldDirty: true });
  };
  const units = (lists.data?.units ?? [])
    .filter((row) => row.types.includes(type))
    .map(({ name, group }) => ({ value: name, label: name, group }));

  return (
    <>
      <NewEntryField
        label="New Unit"
        dialog={(props) => <NewUnitDialog {...props} type={type} onChosen={(entry) => chooseUnit(entry.name)} />}
      >
        {(action) => <Controller
          control={control}
          name="unit"
          render={({ field, fieldState }) => (
            <SelectField
              action={isUnitFixed ? undefined : action}
              disabled={isUnitFixed}
              hint={isUnitFixed ? FIXED_HINT : undefined}
              name={field.name}
              label={UNIT_LABEL[type]}
              required
              options={units}
              loading={lists.isPending}
              value={field.value}
              onValueChange={field.onChange}
              error={fieldState.error}
            />
          )}
        />}
      </NewEntryField>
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
    </>
  );
}
