import {
  Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger,
} from '@/ds/ui/combobox';
import Button from '@/components/common/button/Button';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';

import type { Option } from './types';

interface MultiSelectDropdownProps {
  id: string;
  label: string;
  options: Option[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
}

/** A searchable tick-list in a dropdown; the closed control says what is picked in one line. */
export function MultiSelectDropdown({ id, label, options, value, onChange, placeholder = 'Select' }: MultiSelectDropdownProps) {
  const labelOf = (v: string) => options.find((o) => o.value === v)?.label ?? v;
  const picked = options.filter((o) => value.includes(o.value));
  const everything = options.length > 2 && picked.length === options.length;
  let summary = picked.map((o) => o.label).join(', ');
  if (picked.length > 2) summary = everything ? `All ${options.length} selected` : `${picked.length} of ${options.length} selected`;

  return (
    <Combobox multiple items={options.map((o) => o.value)} itemToStringLabel={labelOf} value={value}
      onValueChange={(next: string[]) => onChange(next)}>
      <ComboboxTrigger
        id={id}
        aria-label={`${label}: ${summary || placeholder}`}
        className="flex h-10 w-full items-center justify-between gap-2 rounded-4xl border border-input bg-input/30 px-3.5 text-left text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <span className={summary ? 'truncate text-foreground' : 'truncate text-muted-foreground'}>{summary || placeholder}</span>
      </ComboboxTrigger>
      <ComboboxContent>
        <ComboboxInput showTrigger={false} placeholder="Search" aria-label={`Search ${label}`} />
        <div className="flex justify-between px-2 pt-1">
          <Button type="button" variant={ButtonVariant.GHOST} size={ButtonSize.XS} onClick={() => onChange(options.map((o) => o.value))}>Select all</Button>
          <Button type="button" variant={ButtonVariant.GHOST} size={ButtonSize.XS} disabled={!value.length} onClick={() => onChange([])}>Clear</Button>
        </div>
        <ComboboxEmpty>No match</ComboboxEmpty>
        <ComboboxList>
          {(option: string) => <ComboboxItem key={option} value={option}>{labelOf(option)}</ComboboxItem>}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
