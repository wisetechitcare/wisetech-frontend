import { useState } from 'react';
import * as z from 'zod';

import CheckboxField from '@/components/form/checkbox-field/CheckboxField';
import Input from '@/components/form/input/Input';
import SelectField from '@/components/form/select-field/SelectField';
import { FieldError, FieldLegend, FieldSet } from '@/ds/ui/field';
import NewEntryDialog, { type NewEntryProps } from './NewEntryDialog';

import { ItemType } from './item-form';
import { toOptions, usePurchaseLists } from './usePurchaseLists';
import { createUnit, type PurchaseUnit } from '@/services/purchase';

const NAME_LENGTH = 30;
const DECIMALS = ['0', '1', '2', '3'];
const TYPES = [
  { value: ItemType.MATERIAL, label: 'Material', plural: 'materials' },
  { value: ItemType.SERVICE, label: 'Service', plural: 'services' },
  { value: ItemType.LABOUR, label: 'Labour', plural: 'labour' },
];

const unitSchema = z.object({
  name: z.string().trim().min(1, { error: 'Enter a unit name' }),
  types: z.array(z.enum(ItemType)).min(1, { error: 'Choose at least one item type' }),
});

interface NewUnitDialogProps extends NewEntryProps<PurchaseUnit> {
  /** The type of the item being added: a unit that is not for it is saved but not selected. */
  type: ItemType;
}

export default function NewUnitDialog({ type, onChosen, ...props }: NewUnitDialogProps) {
  const [name, setName] = useState<string>('');
  const [decimals, setDecimals] = useState<string>('0');
  const [uqc, setUqc] = useState<string>('');
  const lists = usePurchaseLists();
  const [types, setTypes] = useState<ItemType[]>([type]);
  const notFor = `not used for ${TYPES.find((row) => row.value === type)?.plural}`;

  return (
    <NewEntryDialog<PurchaseUnit>
      {...props}
      onChosen={(entry) => entry.types.includes(type) && onChosen(entry)}
      title="New Unit"
      formId="new-unit"
      name={name}
      check={() => {
        const issues = unitSchema.safeParse({ name, types }).error?.issues;
        return issues && Object.fromEntries(issues.map((issue) => [String(issue.path[0]), issue.message]));
      }}
      create={() => createUnit({ name: name.trim(), decimals: Number(decimals), types, ...(uqc && { uqc }) })}
      append={(lists, entry) => ({ ...lists, units: [...lists.units, entry] })}
      find={(lists, id) => lists.units.find((row) => row.id === id)}
      refusal={(entry) => (entry.types.includes(type) ? undefined : `It is ${notFor}.`)}
      savedMessage={(entry) =>
        entry.types.includes(type) ? `Unit ${entry.name} added` : `Unit ${entry.name} added. It is ${notFor}.`
      }
    >
      {(errors) => (
        <>
          <Input
            id="new-unit-name"
            label="Unit Name"
            required
            autoComplete="off"
            maxLength={NAME_LENGTH}
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={!!errors.name}
            hint={errors.name}
          />
          <SelectField
            id="new-unit-decimals"
            label="Decimal Places"
            searchable={false}
            options={toOptions(DECIMALS)}
            value={decimals}
            onValueChange={setDecimals}
            error={!!errors.decimals}
            hint={errors.decimals}
          />
          <SelectField
            id="new-unit-uqc"
            label="GST Unit Code"
            options={toOptions(lists.data?.uqcCodes ?? [])}
            value={uqc}
            onValueChange={setUqc}
            error={!!errors.uqc}
            hint={errors.uqc ?? 'For GST returns and e-invoices. Leave blank for time or job units.'}
          />
          <FieldSet className="grid gap-2" aria-describedby={errors.types ? 'new-unit-types-error' : undefined}>
            <FieldLegend variant="label">Used For</FieldLegend>
            {TYPES.map((row) => (
              <CheckboxField
                key={row.value}
                id={`new-unit-${row.value}`}
                label={row.label}
                error={!!errors.types}
                checked={types.includes(row.value)}
                onCheckedChange={(checked) =>
                  setTypes((now) => (checked ? [...now, row.value] : now.filter((value) => value !== row.value)))
                }
              />
            ))}
            {errors.types && (
              <FieldError id="new-unit-types-error">{errors.types}</FieldError>
            )}
          </FieldSet>
        </>
      )}
    </NewEntryDialog>
  );
}
