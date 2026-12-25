import { Controller, useFormContext, useWatch } from 'react-hook-form';

import Input from '@/components/form/input/Input';
import RadioField from '@/components/form/radio-field/RadioField';
import SelectField from '@/components/form/select-field/SelectField';
import TextArea from '@/components/form/text-area/TextArea';
import NewCategoryDialog from './NewCategoryDialog';
import NewEntryField from './NewEntryField';

import { ItemType, type ItemFormValues } from './item-form';
import { toOptions, usePurchaseLists, useSimilarItems } from './usePurchaseLists';

const TYPE_OPTIONS = [
  { value: ItemType.MATERIAL, label: 'Material' },
  { value: ItemType.SERVICE, label: 'Service' },
  { value: ItemType.LABOUR, label: 'Labour' },
];

const LABELS: Record<ItemType, Record<'category' | 'name' | 'code' | 'taxCode' | 'description', string>> = {
  [ItemType.MATERIAL]: {
    category: 'Category', name: 'Item Name', code: 'Item Code', taxCode: 'HSN', description: 'Specification',
  },
  [ItemType.SERVICE]: {
    category: 'Category', name: 'Service Name', code: 'Service Code', taxCode: 'SAC', description: 'Scope of Work',
  },
  [ItemType.LABOUR]: {
    category: 'Trade', name: 'Work Title', code: 'Labour Code', taxCode: 'SAC', description: 'Work Description',
  },
};

const ATTRIBUTES = [
  { name: 'brand', label: 'Brand' },
  { name: 'size', label: 'Size' },
  { name: 'finish', label: 'Finish' },
] as const;

export default function ItemDetailsStep() {
  const { control, setValue, clearErrors } = useFormContext<ItemFormValues>();
  const [type, category, subCategory, name] = useWatch({
    control,
    name: ['type', 'category', 'subCategory', 'name'],
  });
  const labels = LABELS[type];
  const lists = usePurchaseLists();
  const categories = lists.data?.categories.filter((row) => row.type === type) ?? [];
  const parentId = categories.find((row) => !row.parentId && row.name === category)?.id;
  const subCategories = categories.filter((row) => parentId && row.parentId === parentId).map((row) => row.name);
  const similar = useSimilarItems(type, name);

  const chooseCategory = (next: string) => {
    clearErrors('category');
    setValue('category', next, { shouldDirty: true });
    // A sub-category belongs to one category; keeping it would save a wrong pair.
    if (next !== category) setValue('subCategory', '', { shouldDirty: true });
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <RadioField
              label="Type"
              name={field.name}
              options={TYPE_OPTIONS}
              value={field.value}
              onValueChange={field.onChange}
            />
          )}
        />
      </div>
      <NewEntryField
        label="New Category"
        dialog={(props) => (
          <NewCategoryDialog {...props} type={type} onChosen={(entry) => chooseCategory(entry.name)} />
        )}
      >
        <Controller
          control={control}
          name="category"
          render={({ field, fieldState }) => (
            <SelectField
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
        />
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
      <div className="grid min-w-0 content-start gap-2">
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
              <p>Similar items already saved:</p>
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
      <Controller
        control={control}
        name="code"
        render={({ field, fieldState }) => (
          <Input {...field} label={labels.code} hint="Assigned on save if left blank" error={fieldState.error} />
        )}
      />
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
}
