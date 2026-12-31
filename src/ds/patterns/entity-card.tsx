import * as React from "react"
import { ChevronRight } from "lucide-react"

import { Button } from "@/ds/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardLink } from "@/ds/ui/card"
import { IconBox } from "./icon-box"

import { titleCase } from "@/ds/lib/text"
import type { Tone } from "@/ds/lib/tone"
import { cn } from "@/ds/lib/utils"

export interface EntityCardProps {
  title: string
  /** Show a long title in full over several lines instead of cutting it to one. */
  wrapTitle?: boolean
  /**
   * Show the title exactly as typed. Use it for a name someone entered (a branch, a person), which Title Case
   * would otherwise recase: "ASS JOGESHWARI bhai" must not read "ASS JOGESHWARI Bhai" here and "bhai" elsewhere.
   */
  titleAsWritten?: boolean
  subtitle?: React.ReactNode
  /** A picture in front of the title, such as an avatar. */
  leading?: React.ReactNode
  /** A control in the top corner, such as a checkbox. It never triggers `href` or `onOpen`. */
  trailing?: React.ReactNode
  description?: React.ReactNode
  icon?: React.ReactNode
  tone?: Tone | (string & {})
  status?: React.ReactNode
  meta?: React.ReactNode
  /** Buttons on the bottom row. They never trigger `href` or `onOpen`. */
  actions?: React.ReactNode
  footer?: React.ReactNode
  /** Makes the whole card one link. */
  href?: string
  /** Makes the whole card one button. Ignored when `href` is set. */
  onOpen?: () => void
  /** Accessible name for `onOpen`. Defaults to the title. */
  openLabel?: string
  disabled?: boolean
  /** Hover lift, glow and accent bar. Defaults to on for a clickable card, off for a static one. */
  hoverable?: boolean
  children?: React.ReactNode
  className?: string
}

/** A record or info card. Static by default; `href` or `onOpen` makes the whole card clickable. */
export function EntityCard({
  title,
  wrapTitle = false,
  titleAsWritten = false,
  subtitle,
  leading,
  trailing,
  description,
  icon,
  tone = "brand",
  status,
  meta,
  actions,
  footer,
  href,
  onOpen,
  openLabel,
  disabled = false,
  hoverable,
  children,
  className,
}: EntityCardProps) {
  const isLink = !!href && !disabled
  const isButton = !isLink && !!onOpen && !disabled
  const isClickable = isLink || isButton
  const isHoverable = hoverable ?? isClickable
  // An element, so Button (which title-cases plain text children) shows it as given.
  const shownTitle = <span>{titleAsWritten ? title : titleCase(title)}</span>

  return (
    <Card
      data-slot="entity-card"
      variant={isClickable || isHoverable ? "tile" : "panel"}
      tone={tone}
      interactive={isClickable || disabled}
      hoverable={isHoverable}
      aria-disabled={disabled || undefined}
      className={cn("h-full gap-3", className)}
    >
      <CardHeader className="flex items-start gap-3">
        {leading && <span className="flex shrink-0">{leading}</span>}
        <div className="min-w-0 flex-1">
          <h3 data-slot="entity-title" className="flex items-center gap-1 text-base leading-snug">
            <span className={wrapTitle ? "min-w-0 font-semibold wrap-break-word" : "truncate"}>
              {isLink ? (
                <CardLink href={href}>{shownTitle}</CardLink>
              ) : isButton ? (
                <Button
                  variant="link"
                  aria-label={openLabel}
                  onClick={onOpen}
                  // scale-none!/translate-none!: Button's press effect sets `scale`/`translate`, and either makes the button
                  // the containing block of its own ::after — the tile-wide click area shrank to the title on press, so
                  // a click anywhere else on the tile never landed.
                  className={cn(
                    "h-auto p-0 text-base leading-snug font-semibold text-foreground outline-none scale-none! translate-none! after:absolute after:inset-0 hover:no-underline",
                    wrapTitle && "shrink border-0 text-start whitespace-normal",
                  )}
                >
                  {shownTitle}
                </Button>
              ) : (
                shownTitle
              )}
            </span>
            {isLink && <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
          </h3>
          {subtitle && <p className="truncate text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {icon && <IconBox icon={icon} tone={tone} size="lg" />}
        {trailing && <span className="relative z-10 flex shrink-0">{trailing}</span>}
      </CardHeader>
      {(status || meta || description || children) && (
        <CardContent className="space-y-2">
          {(status || meta) && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              {status}
              {meta}
            </div>
          )}
          {description && <p className="line-clamp-2 text-sm text-muted-foreground">{description}</p>}
          {children}
        </CardContent>
      )}
      {(footer || actions) && (
        <CardFooter className="relative z-10 mt-auto flex-wrap gap-2">
          {footer && <div className="w-full truncate text-xs text-muted-foreground">{footer}</div>}
          {actions}
        </CardFooter>
      )}
    </Card>
  )
}
