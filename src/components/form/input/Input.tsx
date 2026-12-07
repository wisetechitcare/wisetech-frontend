import { forwardRef, useId } from "react";
import type { InputHTMLAttributes } from "react";
import type { FieldError } from "react-hook-form";

import { FieldShell } from "@/ds/ui/field";
import { Input as KitInput } from "@/ds/ui/input";
import { PasswordField } from "@/ds/patterns/password-field";

import { shellErrorProps } from "@/components/form/common";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label?: string;
  required?: boolean;
  labelClassName?: string;
  error?: boolean | FieldError;
  hint?: string;
}

/**
 * Form adapter over the kit: FieldShell + kit Input (kit PasswordField for `type="password"`).
 * Works uncontrolled (`register`, `defaultValue`) and controlled (`value` + `onChange`). No look of its own.
 */
const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, labelClassName, error, hint, id, name, type = "text", disabled, className, ...rest }, ref) => {
    const generatedId = useId();
    const controlId = id ?? name ?? generatedId;

    return (
      <FieldShell
        label={label}
        htmlFor={controlId}
        labelClassName={labelClassName}
        hint={hint}
        disabled={disabled}
        {...shellErrorProps(error)}
      >
        {(a11y) =>
          type === "password" ? (
            <PasswordField
              id={controlId}
              name={name}
              inputRef={ref}
              value={rest.value as string | undefined}
              defaultValue={rest.defaultValue as string | undefined}
              onChange={rest.onChange}
              onBlur={rest.onBlur}
              autoComplete={rest.autoComplete === "current-password" ? "current-password" : "new-password"}
              required={rest.required}
              disabled={disabled}
              invalid={a11y["aria-invalid"]}
              aria-describedby={a11y["aria-describedby"]}
              className={className}
            />
          ) : (
            <KitInput
              ref={ref}
              id={controlId}
              name={name}
              type={type}
              disabled={disabled}
              className={className}
              {...rest}
              {...a11y}
            />
          )
        }
      </FieldShell>
    );
  }
);

Input.displayName = "Input";

export default Input;
