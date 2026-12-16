import { useId } from 'react';

import { SpecField } from './SpecField';

import type { SpecHeading, SpecInputs } from './types';

interface HeadingFieldsProps {
  heading: SpecHeading;
  inputs: SpecInputs;
  onChange: (inputs: SpecInputs) => void;
  errors: Record<string, string>;
}

/** The inputs for one heading's items. */
export function HeadingFields({ heading, inputs, onChange, errors }: HeadingFieldsProps) {
  const formId = useId();
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {heading.items.map((item) => (
        <SpecField
          key={item.id}
          id={`${formId}-${item.id}`}
          label={item.label}
          type={item.type}
          unit={item.unit}
          options={item.options.map((o) => ({ value: o, label: o }))}
          value={inputs[item.id] ?? (item.type === 'multi' ? [] : '')}
          error={errors[item.id]}
          onChange={(value) => onChange({ ...inputs, [item.id]: value })}
        />
      ))}
    </div>
  );
}
