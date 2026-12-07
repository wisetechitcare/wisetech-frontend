import { useId } from "react";
import type { FieldError } from "react-hook-form";

import { FieldShell } from "@/ds/ui/field";
import { PersonPicker, type PersonOption } from "@/ds/patterns/person-picker";

import { shellErrorProps } from "@/components/form/common";

export type { PersonOption };

export interface PersonPickerFieldProps {
  id?: string;
  name?: string;
  label?: string;
  required?: boolean;
  labelClassName?: string;
  error?: boolean | FieldError;
  hint?: string;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  people: PersonOption[];
  /** Chosen person ids. */
  value?: string[];
  onChange?: (ids: string[]) => void;
  multiple?: boolean;
  onBlur?: () => void;
}

/** Form adapter over the kit Person Picker: FieldShell + kit PersonPicker. No look or logic of its own. */
const PersonPickerField = ({
  id,
  name,
  label,
  required,
  labelClassName,
  error,
  hint,
  disabled,
  className,
  placeholder,
  people,
  value = [],
  onChange,
  multiple = false,
  onBlur,
}: PersonPickerFieldProps) => {
  const generatedId = useId();
  const controlId = id ?? name ?? generatedId;
  const labelId = `${controlId}-label`;

  return (
    <FieldShell
      label={label}
      htmlFor={multiple ? undefined : controlId}
      labelId={labelId}
      labelClassName={labelClassName}
      hint={hint}
      disabled={disabled}
      filled={value.length > 0}
      className={className}
      onBlur={onBlur}
      {...shellErrorProps(error)}
    >
      {(a11y) => (
        <PersonPicker
          id={controlId}
          people={people}
          value={value}
          onChange={(ids) => onChange?.(ids)}
          multiple={multiple}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          invalid={a11y["aria-invalid"]}
          aria-labelledby={label ? labelId : undefined}
          aria-describedby={a11y["aria-describedby"]}
        />
      )}
    </FieldShell>
  );
};

PersonPickerField.displayName = "PersonPickerField";

export default PersonPickerField;
