import { Check } from 'lucide-react';

import { DatePickerField } from '@/ds/ui/date-picker-field';
import { Field, FieldError, FieldLabel } from '@/ds/ui/field';
import { Input } from '@/ds/ui/input';
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/ds/ui/input-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ds/ui/select';
import { Textarea } from '@/ds/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/ds/ui/toggle-group';

import { unitOf } from './format';

import type { AreaUnit, FieldDef, Option } from './types';

interface SpecFieldProps {
  field: FieldDef;
  id: string;
  value: string | string[];
  onChange: (value: string | string[]) => void;
  areaUnit: AreaUnit;
  error?: string;
}

const NOT_SET: Option = { value: '', label: 'Not set' };
const YES_NO: Option[] = [{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }];

export function SpecField({ field, id, value, onChange, areaUnit, error }: SpecFieldProps) {
  const text = typeof value === 'string' ? value : '';
  const label = field.required ? `${field.label} *` : field.label;
  const unit = unitOf(field, areaUnit);
  const errorId = error ? `${id}-error` : undefined;
  const invalid = { 'aria-invalid': !!error, 'aria-describedby': errorId };

  if (field.type === 'date') {
    return (
      <div data-invalid={!!error || undefined}>
        <DatePickerField label={label} value={text} onChange={onChange} />
        {error && <FieldError id={errorId}>{error}</FieldError>}
      </div>
    );
  }

  const control = () => {
    if (field.type === 'multi') {
      const selected = Array.isArray(value) ? value : [];
      return (
        <ToggleGroup id={id} multiple variant="outline" value={selected} onValueChange={(v) => onChange(v.map(String))} className="flex-wrap" aria-label={field.label}>
          {(field.options ?? []).map((o) => (
            <ToggleGroupItem key={o.value} value={o.value}>
              {selected.includes(o.value) && <Check aria-hidden />}
              {o.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      );
    }
    if (field.type === 'select' || field.type === 'bool') {
      const items = [...(field.required ? [] : [NOT_SET]), ...(field.type === 'bool' ? YES_NO : field.options ?? [])];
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
    if (field.type === 'notes') {
      return <Textarea id={id} rows={2} maxLength={500} value={text} onChange={(e) => onChange(e.target.value)} {...invalid} />;
    }
    if (field.type === 'number') {
      return (
        <InputGroup>
          <InputGroupInput
            id={id}
            // The decimal keypad has no minus sign, so levels keep the full keyboard.
            inputMode={field.signed ? 'text' : field.integer ? 'numeric' : 'decimal'}
            value={text}
            onChange={(e) => onChange(e.target.value.replace(/,/g, ''))}
            {...invalid}
          />
          {unit && (
            <InputGroupAddon align="inline-end">
              <InputGroupText>{unit}</InputGroupText>
            </InputGroupAddon>
          )}
        </InputGroup>
      );
    }
    return (
      <>
        <Input
          id={id}
          list={field.suggestions ? `${id}-list` : undefined}
          maxLength={field.level ? 4 : field.max ?? 200}
          value={text}
          onChange={(e) => onChange(field.level ? e.target.value.toUpperCase() : e.target.value)}
          {...invalid}
        />
        {field.suggestions && (
          <datalist id={`${id}-list`}>
            {field.suggestions.map((s) => <option key={s} value={s} />)}
          </datalist>
        )}
      </>
    );
  };

  return (
    <Field data-invalid={!!error || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {control()}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </Field>
  );
}
