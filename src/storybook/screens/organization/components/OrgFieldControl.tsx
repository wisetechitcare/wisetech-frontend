import { FiscalYearRangeField } from "@/app/modules/common/components/ui/FiscalYearRangeField"
import { PhoneField } from "@/ds/patterns/phone-field"
import { Button } from "@/ds/ui/button"
import { DatePickerField } from "@/ds/ui/date-picker-field"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/ds/ui/field"
import { Input } from "@/ds/ui/input"
import { Textarea } from "@/ds/ui/textarea"

import { cn } from "@/ds/lib/utils"
import { composeFiscalYearRange, splitFiscalYearRange } from "@/utils/fiscalYearRange"
import type { IFormField } from "@/models/company"
import { BuiltinFieldId, ProfileFieldType, ProfileInputKind, type FiscalYear } from "@/storybook/screens/organization/types/organization"
import { aprilToMarchContaining } from "@/storybook/screens/organization/utils/organization"

interface OrgFieldControlProps {
  field: IFormField
  value: string
  onChange: (value: string) => void
  fiscalYear: FiscalYear
  onFiscalYearChange: (fiscalYear: FiscalYear) => void
  error?: string
}

/** One profile field, drawn by what it holds: built-ins by their own widget, custom fields by their type. */
export function OrgFieldControl({ field, value, onChange, fiscalYear, onFiscalYearChange, error }: OrgFieldControlProps) {
  const id = `org-field-${field.id}`
  const label = field.required ? `${field.label} *` : field.label
  const errorId = error ? `${id}-error` : undefined
  const invalid = error ? true : undefined
  const longText = field.inputKind === ProfileInputKind.LONG_TEXT

  if (field.id === BuiltinFieldId.FISCAL_YEAR) {
    return (
      <div className="space-y-1.5 sm:col-span-2">
        <FiscalYearRangeField
          label={field.label}
          required={field.required}
          error={!!error}
          helperText={error}
          value={composeFiscalYearRange(fiscalYear.start, fiscalYear.end)}
          onChange={(next) => {
            const { from, to } = splitFiscalYearRange(next)
            if (from && to) onFiscalYearChange({ start: from, end: to })
          }}
        />
        <Button type="button" variant="link" size="xs" className="px-0" onClick={() => onFiscalYearChange(aprilToMarchContaining(new Date()))}>
          Use this April – March
        </Button>
      </div>
    )
  }

  if (field.type === ProfileFieldType.DATE) {
    return (
      <DatePickerField
        label={label}
        isRequired={field.required}
        isInvalid={!!error}
        errorMessage={error}
        value={value.slice(0, 10)}
        onChange={onChange}
      />
    )
  }

  const control = (() => {
    if (field.inputKind === ProfileInputKind.PHONE) return <PhoneField id={id} value={value} onChange={(phone) => onChange(phone)} invalid={!!error} />
    if (longText) {
      return <Textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid} aria-describedby={errorId} rows={2} />
    }
    if (field.type === ProfileFieldType.FILE) {
      return <Input id={id} type="file" aria-describedby={value ? `${id}-current` : errorId} onChange={(e) => onChange(e.target.files?.[0]?.name ?? value)} />
    }
    const htmlType = field.inputKind === ProfileInputKind.EMAIL ? "email" : field.inputKind === ProfileInputKind.URL ? "url" : "text"
    return (
      <Input
        id={id}
        type={htmlType}
        inputMode={field.type === ProfileFieldType.NUMBER ? "numeric" : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={invalid}
        aria-required={field.required || undefined}
        aria-describedby={errorId}
      />
    )
  })()

  return (
    <Field data-invalid={invalid} className={cn(longText && "sm:col-span-2")}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {control}
      {field.type === ProfileFieldType.FILE && value && <FieldDescription id={`${id}-current`}>Current: {value}</FieldDescription>}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </Field>
  )
}
