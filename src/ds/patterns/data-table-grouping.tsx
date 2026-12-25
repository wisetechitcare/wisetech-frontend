import * as React from "react"
import { ListTree } from "lucide-react"

import Button from "@/components/common/button/Button"
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants"
import IconButton from "@/components/common/button/IconButton"
import { Badge } from "@/ds/ui/badge"
import { Label } from "@/ds/ui/label"
import { Popover, PopoverDescription, PopoverHeader, PopoverTitle } from "@/ds/ui/popover"
import { Switch } from "@/ds/ui/switch"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip"

import { cn } from "@/ds/lib/utils"

/** One column the rows can be grouped by. `level` is its place in the grouping (1 = outermost), or null. */
export interface GroupingPanelItem {
  id: string
  label: string
  level: number | null
}

/**
 * The DataTable's "Group rows" tool (the live table's Group by): one switch per column that rows can be grouped by.
 * Switching several on nests the groups in the order they were switched on — the level number says which is
 * outermost. Same shape as the Columns panel (switches, not menu items: the panel stays open for the next pick),
 * with Expand All / Collapse All and Clear underneath.
 */
export function GroupingPanel({
  items,
  onToggle,
  onClear,
  onExpandAll,
  allExpanded,
}: {
  items: GroupingPanelItem[]
  onToggle: (id: string, on: boolean) => void
  onClear: () => void
  onExpandAll: (expanded: boolean) => void
  allExpanded: boolean
}) {
  const baseId = React.useId()
  const levels = items.filter((i) => i.level !== null).length
  // The count is visible text, so it is also the accessible name (the ToolButton rule).
  const name = levels ? `Group rows ${levels} applied` : "Group rows"
  return (
    <Tooltip>
      <Popover
        align="end"
        className="w-72 gap-0 p-0"
        content={
          <>
            <PopoverHeader className="px-4 pt-4 pb-2">
              <PopoverTitle>Group rows</PopoverTitle>
              <PopoverDescription className="text-xs">Turn on a column to group rows by its value. Several nest in order.</PopoverDescription>
            </PopoverHeader>
            <ul data-slot="grouping-panel-list" aria-label="Group by" className="max-h-[min(60vh,420px)] overflow-y-auto px-2 pb-2">
              {items.map((c) => {
                const id = `${baseId}-${c.id}`
                return (
                  <li key={c.id} data-slot="grouping-panel-item" className="flex min-h-9 items-center gap-2.5 rounded-lg px-2 hover:bg-muted/60">
                    <Switch id={id} size="sm" checked={c.level !== null} onCheckedChange={(on) => onToggle(c.id, !!on)} />
                    <Label htmlFor={id} className={cn("min-w-0 flex-1 truncate font-normal", c.level === null && "text-muted-foreground")}>
                      {c.label}
                    </Label>
                    {c.level !== null && levels > 1 && (
                      <Badge variant="neutral" className="shrink-0">Level {c.level}</Badge>
                    )}
                  </li>
                )
              })}
            </ul>
            <div className="flex items-center justify-between gap-2 border-t border-border px-2 py-2">
              <Button variant={ButtonVariant.GHOST} size={ButtonSize.SM} disabled={!levels} onClick={() => onExpandAll(!allExpanded)}>
                {allExpanded ? "Collapse All" : "Expand All"}
              </Button>
              <Button variant={ButtonVariant.GHOST} size={ButtonSize.SM} disabled={!levels} onClick={onClear}>
                Clear
              </Button>
            </div>
          </>
        }
      >
        <TooltipTrigger
          render={
            <IconButton
              variant={levels ? ButtonVariant.TINTED : ButtonVariant.OUTLINE}
              label={name}
              className={cn(levels > 0 && "relative")}
              icon={
                <>
                  <ListTree aria-hidden />
                  {levels > 0 && (
                    <Badge variant="brand" className="absolute -top-1.5 -right-1.5 h-4 min-w-4 px-1 text-2xs">
                      {levels}
                    </Badge>
                  )}
                </>
              }
            />
          }
        />
      </Popover>
      <TooltipContent>{name}</TooltipContent>
    </Tooltip>
  )
}
