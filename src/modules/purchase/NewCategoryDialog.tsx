import { useState } from 'react';
import * as z from 'zod';

import Input from '@/components/form/input/Input';
import NewEntryDialog, { type NewEntryProps } from './NewEntryDialog';

import type { ItemType } from './item-form';
import { createCategory, type PurchaseCategory } from '@/services/purchase';

const NAME_LENGTH = 60;
const nameSchema = z.string().trim().min(1, { error: 'Enter a category name' });

interface NewCategoryDialogProps extends NewEntryProps<PurchaseCategory> {
  type: ItemType;
}

export default function NewCategoryDialog({ type, ...props }: NewCategoryDialogProps) {
  const [name, setName] = useState<string>('');

  return (
    <NewEntryDialog<PurchaseCategory>
      {...props}
      title="New Category"
      formId="new-category"
      name={name}
      check={() => {
        const error = nameSchema.safeParse(name).error?.issues[0].message;
        return error ? { name: error } : undefined;
      }}
      create={() => createCategory({ type, name: name.trim() })}
      append={(lists, entry) => ({ ...lists, categories: [...lists.categories, entry] })}
      find={(lists, id) => lists.categories.find((row) => row.id === id)}
      savedMessage={(entry) => `Category ${entry.name} added`}
    >
      {(errors) => (
        <Input
          id="new-category-name"
          label="Category Name"
          required
          autoComplete="off"
          maxLength={NAME_LENGTH}
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={!!errors.name}
          hint={errors.name}
        />
      )}
    </NewEntryDialog>
  );
}
