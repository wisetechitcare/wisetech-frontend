import * as React from "react"
import { useField, useFormikContext } from "formik"
import { DIAL_CODE_TO_ISO, nationalNumber } from "@utils/dialCodes"
import { FieldShell } from "@/ds/ui/field"
import { Input } from "@/ds/ui/input"
import { Textarea } from "@/ds/ui/textarea"
import { PhoneField } from "./phone-field"

/** Shown only once the field has been visited (or the form submitted). */
const shownError = (meta: { touched: boolean; error?: string }) =>
  meta.touched && meta.error ? String(meta.error) : undefined

/** A kit text input bound to a Formik field by `name`: label, hint and the field's error in one frame. */
export function FormikTextField({
  name,
  label,
  hint,
  required,
  disabled,
  className,
  ...input
}: Omit<React.ComponentProps<typeof Input>, "name" | "value" | "onChange" | "id"> & {
  name: string
  label: string
  hint?: React.ReactNode
}) {
  const [field, meta] = useField<string | undefined>(name)
  const error = shownError(meta)
  return (
    <FieldShell label={label} htmlFor={name} hint={hint} error={error} disabled={disabled} className={className}>
      {(a11y) => (
        <Input
          {...input}
          {...a11y}
          {...field}
          id={name}
          value={field.value ?? ""}
          disabled={disabled}
          aria-required={required || undefined}
        />
      )}
    </FieldShell>
  )
}

/** `FormikTextField` for text that runs over several lines. */
export function FormikTextArea({
  name,
  label,
  hint,
  required,
  disabled,
  className,
  ...textarea
}: Omit<React.ComponentProps<typeof Textarea>, "name" | "value" | "onChange" | "id"> & {
  name: string
  label: string
  hint?: React.ReactNode
}) {
  const [field, meta] = useField<string | null | undefined>(name)
  const error = shownError(meta)
  return (
    <FieldShell label={label} htmlFor={name} hint={hint} error={error} disabled={disabled} className={className}>
      {(a11y) => (
        <Textarea
          {...textarea}
          {...a11y}
          {...field}
          id={name}
          value={field.value ?? ""}
          disabled={disabled}
          aria-required={required || undefined}
        />
      )}
    </FieldShell>
  )
}

/**
 * The kit phone field bound to Formik. The form holds the national number in `name`; the dial code goes to
 * `extensionName` when the record keeps one.
 */
export function FormikPhoneField({
  name,
  extensionName,
  label,
  required,
  disabled,
  defaultDialCode = "91",
}: {
  name: string
  extensionName?: string
  label: string
  required?: boolean
  disabled?: boolean
  defaultDialCode?: string
}) {
  const { getFieldProps, setFieldValue, setFieldTouched } = useFormikContext()
  const [field, meta] = useField<string | undefined>(name)
  const stored = extensionName ? (getFieldProps(extensionName).value as string | undefined) : undefined
  const [picked, setPicked] = React.useState<string>()
  const dialCode = picked ?? String(stored || defaultDialCode)
  const national = String(field.value ?? "").replace(/\D/g, "")
  const error = shownError(meta)
  return (
    <FieldShell label={label} htmlFor={name} error={error} disabled={disabled} filled>
      {(a11y) => (
        <div
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) void setFieldTouched(name, true)
          }}
        >
          <PhoneField
            {...a11y}
            id={name}
            value={national ? `+${dialCode}${national}` : ""}
            defaultCountry={DIAL_CODE_TO_ISO[dialCode] || "in"}
            disabled={disabled}
            required={required}
            invalid={!!error}
            onChange={(phone, country) => {
              const next = country?.dialCode || defaultDialCode
              setPicked(next)
              if (extensionName) void setFieldValue(extensionName, next)
              void setFieldValue(name, nationalNumber(phone, next))
            }}
          />
        </div>
      )}
    </FieldShell>
  )
}
