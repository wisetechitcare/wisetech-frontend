import * as React from "react"

import { RevealToggle } from "@/ds/patterns/reveal-toggle"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/ds/ui/input-group"

import { applyMaskedEdit, maskText } from "@/lib/utils/common/mask"
import type { InputSize } from "@/ds/ui/input"

interface SecretFieldProps {
  id: string
  value: string
  onValueChange: (value: string) => void
  onBlur?: React.FocusEventHandler<HTMLInputElement>
  placeholder?: string
  invalid?: boolean
  disabled?: boolean
  required?: boolean
  autoFocus?: boolean
  "aria-describedby"?: string
  className?: string
  size?: InputSize
}

/**
 * A one-time secret that is not a password (MFA recovery code). The control only — wrap it in `Field` +
 * `FieldLabel`. Shows `MASK_CHAR` per character while typing, with the shared Reveal Toggle. A text input,
 * so password managers never fill the login password into it, and paste works. The input only ever holds
 * the mask, so the value comes from `value` and goes out through `onValueChange`. Copy / cut / drag are
 * blocked while masked.
 */
export function SecretField({
  id,
  value,
  onValueChange,
  onBlur,
  placeholder,
  invalid,
  disabled,
  required,
  autoFocus,
  "aria-describedby": describedBy,
  className,
  size = "default",
}: SecretFieldProps) {
  const [revealed, setRevealed] = React.useState<boolean>(false)
  const selectionStartBeforeEdit = React.useRef<number>(0)

  // React's onBeforeInput skips deletions; the native event fires before every edit, with the old selection.
  const trackSelectionBeforeEdit = React.useCallback((input: HTMLInputElement | null) => {
    if (!input) return
    const record = () => {
      selectionStartBeforeEdit.current = input.selectionStart ?? 0
    }
    input.addEventListener("beforeinput", record)
    return () => input.removeEventListener("beforeinput", record)
  }, [])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget
    const caret = input.selectionEnd ?? input.value.length
    const next = revealed
      ? input.value
      : applyMaskedEdit(value, input.value, selectionStartBeforeEdit.current, caret)
    if (!revealed) {
      // Mask the typed characters in place, so the re-render finds nothing to change and the caret stays put.
      input.value = maskText(next)
      input.setSelectionRange(caret, caret)
    }
    onValueChange(next)
  }

  // Copy, cut or drag of masked text would carry `*`s, and a drag inside the field would write them in.
  const blockWhileMasked = (e: React.SyntheticEvent<HTMLInputElement>) => {
    if (!revealed) e.preventDefault()
  }

  return (
    <InputGroup className={className} size={size} data-disabled={disabled || undefined}>
      <InputGroupInput
        id={id}
        ref={trackSelectionBeforeEdit}
        size={size}
        type="text"
        value={revealed ? value : maskText(value)}
        onChange={handleChange}
        onBlur={onBlur}
        onCopy={blockWhileMasked}
        onCut={blockWhileMasked}
        onDragStart={blockWhileMasked}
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
