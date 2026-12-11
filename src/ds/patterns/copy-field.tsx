import * as React from "react"
import { Check, Copy } from "lucide-react"

import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/ds/ui/input-group"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip"

import type { InputSize } from "@/ds/ui/input"

/**
 * A value to copy, not to edit: a generated link or key shown once. The control only — wrap it in `Field` +
 * `FieldLabel`. Read-only but selectable (focus selects it all), so it can still be copied by hand when the
 * clipboard is blocked. The copy button follows the Reveal Toggle recipe: kit Tooltip, a 32px target, and a
 * label that says what it copies, then "Copied".
 */
export function CopyField({
  id,
  value,
  noun,
  onCopied,
  "aria-describedby": describedBy,
  className,
  size = "default",
}: {
  id: string
  value: string
  /** What is copied, for the label: "push link" → "Copy push link". */
  noun: string
  onCopied?: () => void
  "aria-describedby"?: string
  className?: string
  size?: InputSize
}) {
  const [copied, setCopied] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => setCopied(false), [value])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      onCopied?.()
    } catch {
      // Clipboard blocked (permissions, an insecure origin): select it so Ctrl+C still works.
      inputRef.current?.select()
    }
  }
  const label = copied ? "Copied" : `Copy ${noun}`

  return (
    <InputGroup className={className} size={size}>
      <InputGroupInput
        ref={inputRef}
        id={id}
        size={size}
        value={value}
        readOnly
        onFocus={(e) => e.currentTarget.select()}
        spellCheck={false}
        aria-describedby={describedBy}
      />
      <InputGroupAddon align="inline-end">
        <Tooltip>
          <TooltipTrigger render={<InputGroupButton size="icon-sm" aria-label={label} onClick={() => void copy()} />}>
            {copied ? <Check aria-hidden className="text-success" /> : <Copy aria-hidden />}
          </TooltipTrigger>
          <TooltipContent>{label}</TooltipContent>
        </Tooltip>
      </InputGroupAddon>
    </InputGroup>
  )
}
