import * as React from "react"

import { ButtonVariant } from "@/components/common/button/button-variants"
import IconButton from "@/components/common/button/IconButton"
import { Badge } from "@/ds/ui/badge"

import { cn } from "@/ds/lib/utils"

/**
 * One icon tool in a toolbar's tool group (the Tooltip + ButtonGroup story recipes): `outline` at rest, `tinted`
 * while ON, the label in a tooltip and as the accessible name. The Data Table's tools and the Filter Sheet's
 * icon-only trigger are both this button — one recipe for every table toolbar.
 *
 * `count` adds a number badge (filters applied). The number is visible text, so it is also part of the
 * accessible name ("Filters 3 applied") — what you see is what a screen reader says.
 */
export function ToolButton({
  label,
  active,
  pressed,
  count,
  onClick,
  children,
}: {
  label: string
  active?: boolean
  /** For on/off tools: exposes aria-pressed. */
  pressed?: boolean
  count?: number
  onClick: () => void
  children: React.ReactNode
}) {
  const shown = count && count > 0 ? count : 0
  const name = shown ? `${label} ${shown} applied` : label
  return (
    <IconButton
      tooltip
      variant={active ? ButtonVariant.TINTED : ButtonVariant.OUTLINE}
      label={name}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(shown > 0 && "relative")}
      icon={
        <>
          {children}
          {shown > 0 && (
            <Badge variant="brand" className="absolute -top-1.5 -right-1.5 h-4 min-w-4 px-1 text-2xs">
              {shown}
            </Badge>
          )}
        </>
      }
    />
  )
}
