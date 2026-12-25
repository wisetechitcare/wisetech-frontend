import { Controller, useFormContext, useWatch, type Path } from 'react-hook-form';

import Input from '@/components/form/input/Input';
import SelectField from '@/components/form/select-field/SelectField';
import TextArea from '@/components/form/text-area/TextArea';
import ItemImageField from './ItemImageField';
import NewCategoryDialog from './NewCategoryDialog';
import NewEntryField from './NewEntryField';

import { ITEM_LABELS, ITEM_TYPE_OPTIONS, ItemType, valuesForType, type ItemFormValues } from './item-form';
import { FIXED_HINT, toOptions, usePurchaseLists, useSimilarItems } from './usePurchaseLists';
import type { ItemDetail } from '@/services/purchase';

const ATTRIBUTES = [
  { name: 'brand', label: 'Brand' },
  { name: 'size', label: 'Size' },
  { name: 'finish', label: 'Finish' },
] as const;

interface ItemDetailsStepProps {
  /** The saved item being edited. Its type and code stay as they are. */
  item?: Pick<ItemDetail, 'id' | 'code'>;
}

export default function ItemDetailsStep({ item }: ItemDetailsStepProps) {
  const { control, getValues, setValue, clearErrors } = useFormContext<ItemFormValues>();
  const [type, category, subCategory, name] = useWatch({
    control,
    name: ['type', 'category', 'subCategory', 'name'],
  });
  const labels = ITEM_LABELS[type];
  const lists = usePurchaseLists();
  const categories = lists.data?.categories.filter((row) => row.type === type) ?? [];
  const parentId = categories.find((row) => !row.parentId && row.name === category)?.id;
  const subCategories = categories.filter((row) => parentId && row.parentId === parentId).map((row) => row.name);
  const similar = useSimilarItems(type, name).filter((row) => row.id !== item?.id);

  const chooseType = (next: ItemType) => {
    const changes = Object.entries(valuesForType(getValues(), next, lists.data));
    changes.forEach(([field, value]) => setValue(field as Path<ItemFormValues>, value, { shouldDirty: true }));
    // They were about the old type's values.
    clearErrors(changes.map(([field]) => field as Path<ItemFormValues>));
  };

  const chooseCategory = (next: string) => {
    clearErrors('category');
    setValue('category', next, { shouldDirty: true });
    // A sub-category belongs to one category; keeping it would save a wrong pair.
    if (next !== category) setValue('subCategory', '', { shouldDirty: true });
  };

  const fields = (
    <div className="grid min-w-0 flex-1 content-start gap-4 sm:grid-cols-2">
      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <SelectField
            name={field.name}
            label="Type"
            required
            searchable={false}
            disabled={!!item}
            hint={item && FIXED_HINT}
            options={ITEM_TYPE_OPTIONS}
            value={field.value}
            onValueChange={(next) => chooseType(next as ItemType)}
          />
        )}
      />
      <NewEntryField
        label="New Category"
        dialog={(props) => (
          <NewCategoryDialog {...props} type={type} onChosen={(entry) => chooseCategory(entry.name)} />
        )}
      >
        {(action) => <Controller
          control={control}
          name="category"
          render={({ field, fieldState }) => (
            <SelectField
              action={action}
              name={field.name}
              label={labels.category}
              required
              options={toOptions(categories.filter((row) => !row.parentId).map((row) => row.name))}
              loading={lists.isPending}
              value={field.value}
              onValueChange={(next) => {
                field.onChange(next);
                // A sub-category belongs to one category; keeping it would save a wrong pair.
                if (next !== field.value) setValue('subCategory', '', { shouldDirty: true });
              }}
              error={fieldState.error}
            />
          )}
        />}
      </NewEntryField>
      {type === ItemType.MATERIAL && (
        <Controller
          control={control}
          name="subCategory"
          render={({ field, fieldState }) => (
            <SelectField
              creatable
              loading={lists.isPending}
              error={fieldState.error}
              name={field.name}
              label="Sub-Category"
              placeholder="Choose or add a sub-category"
              options={toOptions(
                subCategory && !subCategories.includes(subCategory) ? [...subCategories, subCategory] : subCategories,
              )}
              value={field.value}
              onValueChange={field.onChange}
            />
          )}
        />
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
      {type === ItemType.MATERIAL && ATTRIBUTES.map(({ name, label }) => (
        <Controller
          key={name}
          control={control}
          name={name}
          render={({ field, fieldState }) => <Input {...field} label={label} error={fieldState.error} />}
        />
      ))}
      {item ? (
        <Input name="code" label={labels.code} value={item.code} disabled hint={FIXED_HINT} />
      ) : (
        <Controller
          control={control}
          name="code"
          render={({ field, fieldState }) => (
            <Input {...field} label={labels.code} hint="Assigned on save if left blank" error={fieldState.error} />
          )}
        />
      )}
      <Controller
        control={control}
        name="taxCode"
        render={({ field, fieldState }) => (
          <Input {...field} label={labels.taxCode} inputMode="numeric" error={fieldState.error} />
        )}
      />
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

  // Only a material has a picture. It leads on a phone and stands beside the fields on a wide screen.
  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      {type === ItemType.MATERIAL && <ItemImageField className="mx-auto w-full max-w-80 shrink-0 content-start lg:mx-0" />}
      {fields}
    </div>
  );
}
