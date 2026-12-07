import { useId } from "react";
import type { FieldError } from "react-hook-form";
import type { CountryIso2 } from "react-international-phone";

import { PhoneField as KitPhoneField } from "@/ds/patterns/phone-field";
import { FieldShell } from "@/ds/ui/field";

import { shellErrorProps } from "@/components/form/common";

export enum DefaultPhoneCountry {
  IN = "in",
}

export interface PhoneFieldProps {
  id?: string;
  name?: string;
  label?: string;
  required?: boolean;
  labelClassName?: string;
  error?: boolean | FieldError;
  hint?: string;
  disabled?: boolean;
  className?: string;
  value?: string;
  defaultCountry?: CountryIso2;
  onChange?: (
    phone: string,
    country: { iso2: string; dialCode: string; name: string }
  ) => void;
  onBlur?: () => void;
}

/** Form adapter over the kit: FieldShell + kit PhoneField. `onChange` receives E.164 (`+919800000210`). */
const PhoneField = ({
  id,
  name,
  label,
  labelClassName,
  error,
  hint,
  disabled,
  className,
  value,
  defaultCountry = DefaultPhoneCountry.IN,
  onChange,
  onBlur,
}: PhoneFieldProps) => {
  const generatedId = useId();
  const controlId = id ?? name ?? generatedId;

  return (
    <FieldShell
      label={label}
      htmlFor={controlId}
      labelClassName={labelClassName}
      hint={hint}
      disabled={disabled}
      // The country code always fills the start of the field, so the label stays floated.
      filled
      className={className}
      onBlur={onBlur}
      {...shellErrorProps(error)}
    >
      {(a11y) => (
        <KitPhoneField
          id={controlId}
          value={value}
          defaultCountry={defaultCountry}
          disabled={disabled}
          invalid={a11y["aria-invalid"]}
          aria-describedby={a11y["aria-describedby"]}
          onChange={onChange}
        />
      )}
    </FieldShell>
  );
};

PhoneField.displayName = "PhoneField";

export default PhoneField;
