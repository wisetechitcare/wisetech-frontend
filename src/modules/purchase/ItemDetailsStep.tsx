import { Controller, useFormContext, useWatch } from 'react-hook-form';

import Input from '@/components/form/input/Input';
import SelectField from '@/components/form/select-field/SelectField';
import TextArea from '@/components/form/text-area/TextArea';
import { Alert, AlertDescription } from '@/ds/ui/alert';
import ItemImageField from './ItemImageField';
import ItemLabel from './ItemLabel';
import UnitFields from './UnitFields';

import { categoryChoices } from './item-categories';
import { ITEM_LABELS, ItemType, listsFor, nextCodeOf, type ItemFormValues } from './item-form';
import { toOptions, usePurchaseLists, useSimilarItems } from './usePurchaseLists';
import type { ItemDetail } from '@/services/purchase';

/** The select cannot return to empty by itself, so this entry clears it. */
const NONE = 'none';
const optional = (names: string[]) => [{ value: NONE, label: 'None' }, ...toOptions(names)];

/** Of a material. */
const ATTRIBUTES = [['modelNumber', 'Model Number'], ['size', 'Size / Specification']] as const;

interface ItemDetailsStepProps {
  /** The saved item being edited. Its code stays as it is. */
  item?: ItemDetail;
}

export default function ItemDetailsStep({ item }: ItemDetailsStepProps) {
  const { control, setValue, clearErrors } = useFormContext<ItemFormValues>();
  const [type, category, subCategory, subService, name, parent] = useWatch({
    control,
    name: ['type', 'category', 'subCategory', 'subService', 'name', 'parent'],
  });
  const labels = ITEM_LABELS[type];
  const lists = usePurchaseLists();
  const isMaterial = type === ItemType.MATERIAL;
  const { categories, subCategories, subServices } = categoryChoices(listsFor(lists.data, item)?.categories, {
    type, category, subCategory, subService,
  });
  const department = lists.data?.departments?.find((row) => row.name === category);
  // A variant starts from a saved item, but is a new one.
  const saved = parent ? undefined : item;
  const nextCode = saved ? undefined : nextCodeOf({ category, parent }, lists.data);
  const codeHint = nextCode ? 'Expected code, confirmed on save' : department ? `Given on save: ${department.code}- and the next number` : 'Given on save, by the category';
  const similar = useSimilarItems(type, name).filter((row) => row.id !== item?.id);

  /** What stands under a choice goes with it: keeping it would save a wrong pair. */
  const choose = (field: 'category' | 'subCategory' | 'subService', next: string) => {
    if (next === { category, subCategory, subService }[field]) return;
    clearErrors(field);
    setValue(field, next, { shouldDirty: true });
    if (field === 'category') choose('subCategory', '');
    if (field !== 'subService') choose('subService', '');
  };

  const fields = (
    <div className="grid min-w-0 flex-1 content-start gap-4 sm:grid-cols-2">
      {parent && (
        <Alert className="sm:col-span-2">
          <AlertDescription>
            Variant of <strong>{parent.name}</strong> ({parent.code})
          </AlertDescription>
        </Alert>
      )}
      <div className="min-w-0">
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState }) => (
            <Input {...field} label={labels.name} required error={fieldState.error} />
          )}
        />
        <div role="status" className="text-sm text-muted-foreground">
          {similar.length > 0 && (
            <>
              <p className="mt-2">Similar items already saved:</p>
              <ul>
                {similar.map((item) => (
                  <li key={item.id} className="break-words">
                    {[item.name, item.brand, item.size, item.finish].filter(Boolean).join(' · ')} ({item.code})
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
      <Controller
        control={control}
        name="category"
        render={({ field, fieldState }) => (
          <SelectField
            name={field.name}
            label="Category"
            required
            options={toOptions(categories)}
            hint={lists.data && !categories.length ? 'Add company types in Companies → Configure first' : undefined}
            loading={lists.isPending}
            value={field.value}
            onValueChange={(next) => choose('category', next)}
            error={fieldState.error}
          />
        )}
      />
      <Controller
        control={control}
        name="subCategory"
        render={({ field, fieldState }) => (
          <SelectField
            loading={lists.isPending}
            disabled={!subCategories.length}
            error={fieldState.error}
            name={field.name}
            label="Sub-Category"
            hint={category ? undefined : 'Choose a category first'}
            options={optional(subCategories)}
            value={field.value}
            onValueChange={(next) => choose('subCategory', next === NONE ? '' : next)}
          />
        )}
      />
      <Controller
        control={control}
        name="subService"
        render={({ field, fieldState }) => (
          <SelectField
            loading={lists.isPending}
            disabled={!subServices.length}
            error={fieldState.error}
            name={field.name}
            label="Sub-Service"
            hint={!subServices.length && subCategories.length && !subCategory ? 'Choose a sub-category first' : undefined}
            options={optional(subServices)}
            value={field.value}
            onValueChange={(next) => choose('subService', next === NONE ? '' : next)}
          />
        )}
      />
      {isMaterial && ATTRIBUTES.map(([attribute, label]) => (
        <Controller
          key={attribute}
          control={control}
          name={attribute}
          render={({ field, fieldState }) => <Input {...field} label={label} error={fieldState.error} />}
        />
      ))}
      <UnitFields isUnitFixed={!!saved} />
      {!parent && !item && (
        <div className="sm:col-span-2">
          <Input name="code" label={labels.code} value={nextCode ?? 'Automatic'} disabled hint={codeHint} />
        </div>
      )}
      <div className="sm:col-span-2">
        <Controller
          control={control}
          name="description"
          render={({ field, fieldState }) => (
            <TextArea {...field} label={labels.description} rows={3} error={fieldState.error} />
          )}
        />
      </div>
    </div>
  );

  // The picture leads on a phone and stands beside the fields on a wide screen.
  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <div className="mx-auto w-full max-w-80 shrink-0 space-y-4 lg:mx-0">
        <ItemImageField className="w-full content-start" />
        {isMaterial && (saved ? (
          <ItemLabel item={saved} className="w-full rounded-xl border" />
        ) : (
          <Input name="qrCode" label="QR Code" value="Automatic" disabled hint="Ready after saving" />
        ))}
      </div>
      {fields}
    </div>
  );
}
