import { forwardRef, useId } from "react";
import type { TextareaHTMLAttributes } from "react";
import type { FieldError } from "react-hook-form";

import { Textarea as KitTextarea } from "@/ds/ui/textarea";
import { FieldShell } from "@/ds/ui/field";

import { FIELD_CONTROL_SURFACE, FIELD_TEXTAREA_RADIUS, hasFieldError, resolveFieldHint } from "@/components/form/common";
import { cn } from "@/lib/utils";

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  required?: boolean;
  labelClassName?: string;
  error?: boolean | FieldError;
  hint?: string;
}

const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(
  (
    {
      placeholder = "Enter your message",
      rows = 3,
      value,
      onChange,
      className,
      disabled = false,
      label,
      required = false,
      labelClassName,
      error,
      hint,
      id,
      name,
      ...rest
    },
    ref
  ) => {
    const generatedId = useId();
    const isError = hasFieldError(error);
    const resolvedHint = resolveFieldHint(hint, error);
    const controlId = id ?? name ?? generatedId;

    return (
      <FieldShell
        label={label}
        htmlFor={controlId}
        labelClassName={labelClassName}
        hint={resolvedHint}
        invalid={isError}
        disabled={disabled}
      >
        {(a11y) => (
          <KitTextarea
            ref={ref}
            id={controlId}
            name={name}
            placeholder={placeholder}
            rows={rows}
            value={value}
            onChange={onChange}
            disabled={disabled}
            required={required}
            {...a11y}
            className={cn("min-h-24 resize-y px-4", FIELD_CONTROL_SURFACE, FIELD_TEXTAREA_RADIUS, className)}
            {...rest}
          />
        )}
      </FieldShell>
    );
  }
);

TextArea.displayName = "TextArea";

export default TextArea;
