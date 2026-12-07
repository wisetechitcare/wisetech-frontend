import { Eye, EyeOff } from "lucide-react"

import { InputGroupButton } from "@/ds/ui/input-group"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip"

/**
 * Show / hide for a masked field (Password Field, Secret Field). Goes inside an `InputGroupAddon`.
 * Kit Tooltip, a 32px target (WCAG 2.5.8), `aria-pressed` + `aria-controls` so assistive tech hears the state.
 */
export function RevealToggle({
  controls,
  revealed,
  onRevealedChange,
  noun,
  disabled,
}: {
  /** The input's id. */
  controls: string
  revealed: boolean
  onRevealedChange: (revealed: boolean) => void
  /** What is hidden, for the label: "password" → "Show password". */
  noun: string
  disabled?: boolean
}) {
  const label = `${revealed ? "Hide" : "Show"} ${noun}`
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <InputGroupButton
            size="icon-sm"
            aria-label={label}
            aria-pressed={revealed}
            aria-controls={controls}
            disabled={disabled}
            onClick={() => onRevealedChange(!revealed)}
          />
        }
      >
        {revealed ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
