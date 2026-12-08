import type { FieldError } from "react-hook-form";

import { NumberField as KitNumberField } from "@/ds/ui/number-field";

import { shellErrorProps } from "@/components/form/common";

export interface NumberFieldProps {
  id?: string;
  name?: string;
  label?: string;
  hint?: string;
  error?: boolean | FieldError;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  placeholder?: string;
  /** The number, or `null` while the field is empty. */
  value?: number | null;
  defaultValue?: number;
  /** Called with the parsed number (`null` when cleared) when the edit is committed — blur, Enter or a stepper. */
  onChange?: (value: number | null) => void;
  onBlur?: () => void;
  min?: number;
  max?: number;
  step?: number;
  showSteppers?: boolean;
  /** Intl number format, e.g. `{ style: "currency", currency: "INR" }` for money. */
  formatOptions?: Intl.NumberFormatOptions;
  className?: string;
}

/**
 * Form adapter over the kit Number Field (React Aria): locale grouping, currency formatting, steppers,
 * min/max clamping and partial-input validation all come from the kit. Use React Hook Form's `Controller`
 * — the value is a number, never a change event.
 */
const NumberField = ({
  label,
  hint,
  error,
  required,
  disabled,
  readOnly,
  value,
  defaultValue,
  onChange,
  min,
  max,
  showSteppers = true,
  ...rest
}: NumberFieldProps) => {
  const { invalid, error: message } = shellErrorProps(error);

  return (
    <KitNumberField
      {...rest}
      label={label}
      description={invalid && message ? undefined : hint}
      errorMessage={message ?? hint}
      isInvalid={invalid}
      isRequired={required}
      isDisabled={disabled}
      isReadOnly={readOnly}
      value={value === undefined ? undefined : (value ?? Number.NaN)}
      defaultValue={defaultValue}
      onChange={(next) => onChange?.(Number.isNaN(next) ? null : next)}
      minValue={min}
      maxValue={max}
      steppers={showSteppers}
    />
  );
};

NumberField.displayName = "NumberField";

export default NumberField;
