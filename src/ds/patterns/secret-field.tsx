import * as React from "react"

import { RevealToggle } from "@/ds/patterns/reveal-toggle"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/ds/ui/input-group"

import { cn } from "@/ds/lib/utils"
import type { InputSize } from "@/ds/ui/input"

/**
 * A one-time secret that is not a password (MFA recovery code). The control only — wrap it in `Field` +
 * `FieldLabel`. Dots while typing, the shared Reveal Toggle. A text input, so password managers never fill
 * the login password into it, and paste works. Copy / cut are blocked while masked.
 */
export function SecretField({
  id,
  name,
  value,
  defaultValue,
  onChange,
  onBlur,
  placeholder,
  invalid,
  disabled,
  required,
  autoFocus,
  "aria-describedby": describedBy,
  className,
  size = "default",
}: {
  id: string
  name?: string
  value?: string
  defaultValue?: string
  onChange?: React.ChangeEventHandler<HTMLInputElement>
  onBlur?: React.FocusEventHandler<HTMLInputElement>
  placeholder?: string
  invalid?: boolean
  disabled?: boolean
  required?: boolean
  autoFocus?: boolean
  "aria-describedby"?: string
  className?: string
  size?: InputSize
}) {
  const [revealed, setRevealed] = React.useState(false)
  const blockWhileMasked = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (!revealed) e.preventDefault()
  }

  return (
    <InputGroup className={className} size={size} data-disabled={disabled || undefined}>
      <InputGroupInput
        id={id}
        size={size}
        name={name}
        type="text"
        className={cn(!revealed && "text-masked")}
        value={value}
        defaultValue={defaultValue}
        onChange={onChange}
        onBlur={onBlur}
        onCopy={blockWhileMasked}
        onCut={blockWhileMasked}
        placeholder={placeholder}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        autoFocus={autoFocus}
        required={required}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
      />
      <InputGroupAddon align="inline-end">
        <RevealToggle controls={id} revealed={revealed} onRevealedChange={setRevealed} noun="code" disabled={disabled} />
      </InputGroupAddon>
    </InputGroup>
  )
}
