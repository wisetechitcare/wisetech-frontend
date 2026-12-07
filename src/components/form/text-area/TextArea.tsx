import { forwardRef, useId } from "react";
import type { TextareaHTMLAttributes } from "react";
import type { FieldError } from "react-hook-form";

import { FieldShell } from "@/ds/ui/field";
import { Textarea as KitTextarea } from "@/ds/ui/textarea";

import { shellErrorProps } from "@/components/form/common";

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  required?: boolean;
  labelClassName?: string;
  error?: boolean | FieldError;
  hint?: string;
}

/** Form adapter over the kit: FieldShell + kit Textarea. No look of its own. */
const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(
  ({ label, labelClassName, error, hint, id, name, rows = 3, disabled, ...rest }, ref) => {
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
        {(a11y) => (
          <KitTextarea ref={ref} id={controlId} name={name} rows={rows} disabled={disabled} {...rest} {...a11y} />
        )}
      </FieldShell>
    );
  }
);

TextArea.displayName = "TextArea";

export default TextArea;
