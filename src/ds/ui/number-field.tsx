"use client"

import type * as React from "react"
import { cn } from "cn"
import { MinusIcon, PlusIcon } from "lucide-react"
import {
  Button,
  Group,
  Input,
  NumberField as AriaNumberField,
  composeRenderProps,
  type NumberFieldProps,
} from "react-aria-components"

import { AriaInputGroup, FieldChrome, type FieldChromeProps } from "@/ds/ui/aria-field"
import { buttonVariants } from "@/ds/ui/button"
import { fieldVariants } from "@/ds/ui/field"

const stepperClassName = buttonVariants({
  variant: "ghost",
  size: "icon-sm",
  className: "text-muted-foreground",
})

// Home/End move the caret, as in every text box. React Aria's spin-button handling would instead jump
// the value to minValue/maxValue — with minValue={0} one Home press silently wiped an amount to ₹0.
// Stopped in the capture phase, so React Aria's handler never sees them; the browser's caret move still runs.
function keepCaretKeys(event: React.KeyboardEvent<HTMLInputElement>) {
  if (event.key === "Home" || event.key === "End") event.stopPropagation()
}

// A click before the first digit (the empty left side of a right-aligned amount, or on "₹") left the caret
// in front of the symbol, where Backspace deletes nothing. Put it at the end, where editing starts.
function caretOutOfPrefix(event: React.MouseEvent<HTMLInputElement>) {
  const input = event.currentTarget
  if (input.selectionStart !== input.selectionEnd) return
  const firstDigit = input.value.search(/\d/)
  if (firstDigit > 0 && (input.selectionStart ?? 0) < firstDigit) {
    input.setSelectionRange(input.value.length, input.value.length)
  }
}

// Formats for the I18nProvider locale (en-IN groups 1,00,000). For money pass
// formatOptions={{ style: "currency", currency: "INR" }}; the value stays a plain number.
// Requires an ancestor I18nProvider (react-aria-components); without one React Aria uses
// navigator.language, so an en-US browser groups 100,000.
function NumberField({
  label,
  description,
  errorMessage,
  placeholder,
  steppers = true,
  inputClassName,
  className,
  ...props
}: NumberFieldProps & FieldChromeProps & {
  placeholder?: string
  /** The −/+ buttons. Off for money and other values nobody nudges by one (keyboard arrows still step). */
  steppers?: boolean
  /** Extra classes on the text input itself (alignment, width) — the frame stays the field's. */
  inputClassName?: string
}) {
  return (
    <AriaNumberField
      data-slot="number-field"
      className={composeRenderProps(className, (className) =>
        cn(fieldVariants(), className)
      )}
      {...props}
    >
      <FieldChrome
        label={label}
        description={description}
        errorMessage={errorMessage}
      >
        <AriaInputGroup>
          <Group data-slot="number-field-group" className="flex h-full w-full min-w-0 items-center">
            {/* React Aria's own Input (shadcn's Input is Base UI); the slot gives InputGroup its focus ring. */}
            <Input
              data-slot="input-group-control"
              placeholder={placeholder ?? " "}
              onKeyDownCapture={keepCaretKeys}
              onClick={caretOutOfPrefix}
              className={cn(
                "h-full min-w-0 flex-1 bg-transparent px-3 text-base tabular-nums outline-none placeholder:text-muted-foreground md:text-sm",
                inputClassName,
              )}
            />
            {steppers && (
              <>
                <Button
                  slot="decrement"
                  data-slot="number-field-decrement"
                  className={stepperClassName}
                >
                  <MinusIcon />
                </Button>
                <Button
                  slot="increment"
                  data-slot="number-field-increment"
                  className={cn(stepperClassName, "me-0.5")}
                >
                  <PlusIcon />
                </Button>
              </>
            )}
          </Group>
        </AriaInputGroup>
      </FieldChrome>
    </AriaNumberField>
  )
}

export { NumberField }
