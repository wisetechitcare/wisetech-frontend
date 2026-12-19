import * as React from "react"

import { Button } from "@/ds/ui/button"
import { CardLink } from "@/ds/ui/card"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/ds/ui/item"

import { titleCaseChildren } from "@/ds/lib/text"
import { cn } from "@/ds/lib/utils"

export interface ItemCardProps {
  /** Shown instead of `icon` when both are passed. */
  avatar?: React.ReactNode
  icon?: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
  /** Stay separate buttons: never inside the `href` link or `onClick` button. */
  actions?: React.ReactNode
  trailing?: React.ReactNode
  href?: string
  /** Makes the whole row one button; with `href`, runs when the link is followed. */
  onClick?: (event: React.MouseEvent<HTMLElement>) => void
  /** Hover tint. Defaults to on for a clickable row, off for a static one. */
  hoverable?: boolean
  className?: string
}

export function ItemCard({
  avatar,
  icon,
  title,
  description,
  actions,
  trailing,
  href,
  onClick,
  hoverable,
  className,
}: ItemCardProps) {
  const isClickable = Boolean(href || onClick)

  return (
    <Item
      variant="outline"
      className={cn(
        isClickable && "relative has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
        (hoverable ?? isClickable) && "hover:bg-muted",
        className
      )}
    >
      {avatar ? <ItemMedia>{avatar}</ItemMedia> : icon && <ItemMedia variant="icon">{icon}</ItemMedia>}
      <ItemContent>
        <ItemTitle>
          {href ? (
            <CardLink href={href} onClick={onClick}>
              {titleCaseChildren(title)}
            </CardLink>
          ) : onClick ? (
            <Button
              variant="link"
              onClick={onClick}
              // No press scale/translate: either makes the button the box its full-card ::after is sized to,
              // so a press outside the title shrinks the target away from the cursor and the click is lost.
              className="h-auto shrink border-0 p-0 text-left text-sm leading-snug tracking-normal whitespace-normal text-foreground after:absolute after:inset-0 hover:no-underline focus-visible:outline-none motion-safe:active:not-aria-[haspopup]:translate-none motion-safe:active:not-aria-[haspopup]:scale-none"
            >
              {title}
            </Button>
          ) : (
            title
          )}
        </ItemTitle>
        {description && <ItemDescription>{description}</ItemDescription>}
      </ItemContent>
      {trailing && <ItemContent className="text-xs text-muted-foreground">{trailing}</ItemContent>}
      {actions && <ItemActions className="relative z-10">{actions}</ItemActions>}
    </Item>
  )
}
