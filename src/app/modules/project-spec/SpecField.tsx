import { MultiSelectDropdown } from './MultiSelectDropdown';
import { DatePickerField } from '@/ds/ui/date-picker-field';
import { Field, FieldError, FieldLabel } from '@/ds/ui/field';
import { Input } from '@/ds/ui/input';
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/ds/ui/input-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ds/ui/select';

import type { Option, SpecInput, SpecItemType } from './types';

interface SpecFieldProps {
  id: string;
  label: string;
  type: SpecItemType;
  value: SpecInput;
  onChange: (value: SpecInput) => void;
  options?: Option[];
  unit?: string;
  error?: string;
  required?: boolean;
  placeholder?: string;
}

const NOT_SET: Option = { value: '', label: 'Not set' };
const YES_NO: Option[] = [{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }];

/** One labelled control for any kind of item. */
export function SpecField({ id, label, type, value, onChange, options = [], unit, error, required, placeholder }: SpecFieldProps) {
  const text = typeof value === 'string' ? value : '';
  const caption = required ? `${label} *` : label;
  const invalid = { 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-error` : undefined };

  if (type === 'date') return <DatePickerField label={caption} value={text} onChange={onChange} />;

  const control = () => {
    if (type === 'multi') {
      return <MultiSelectDropdown id={id} label={label} options={options} value={Array.isArray(value) ? value : []} onChange={onChange} />;
    }
    if (type === 'select' || type === 'bool') {
      const items = [...(required ? [] : [NOT_SET]), ...(type === 'bool' ? YES_NO : options)];
      return (
        <Select items={items} value={text} onValueChange={(v) => onChange(String(v ?? ''))}>
          <SelectTrigger id={id} className="w-full" {...invalid}>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            {items.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      );
    }
    if (type === 'number') {
      return (
        <InputGroup>
          <InputGroupInput id={id} inputMode="decimal" value={text} placeholder={placeholder}
            onChange={(e) => onChange(e.target.value.replace(/,/g, ''))} {...invalid} />
          {unit && (
            <InputGroupAddon align="inline-end">
              <InputGroupText>{unit}</InputGroupText>
            </InputGroupAddon>
          )}
        </InputGroup>
      );
    }
    return <Input id={id} value={text} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} {...invalid} />;
  };

  return (
    <Field data-invalid={!!error || undefined}>
      <FieldLabel htmlFor={id}>{caption}</FieldLabel>
      {control()}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  );
}
