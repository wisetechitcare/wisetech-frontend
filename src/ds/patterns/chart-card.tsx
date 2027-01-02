import * as React from "react"

import Button from "@/components/common/button/Button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/ds/ui/card"
import { Skeleton } from "@/ds/ui/skeleton"
import { EmptyState } from "./empty-state"

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants"
import { cn } from "@/ds/lib/utils"

/** What the card shows in the chart's place. Leave it out when there is data to draw. */
export enum ChartCardStatus {
  LOADING = "loading",
  EMPTY = "empty",
  ERROR = "error",
}

export interface ChartCardProps {
  title: React.ReactNode
  description?: React.ReactNode
  /** Header controls, e.g. a filter: beside the title, and below it on phones. */
  action?: React.ReactNode
  /** A one-line insight or total under the chart. */
  footer?: React.ReactNode
  status?: ChartCardStatus
  /** The next step in the empty or error state, e.g. "Create a lead to see the breakdown." */
  message?: React.ReactNode
  /** Shows Retry in the error state. */
  onRetry?: () => void
  className?: string
  children?: React.ReactNode
}

/**
 * The frame around one chart: title, description and header action, the chart, an optional footer, and the
 * loading, empty and error states in the chart's place. The body keeps one height in every state, so switching
 * a period never makes the row jump. A `panel` Card: a frame around data stays still (no glow or lift).
 */
export function ChartCard({ title, description, action, footer, status, message, onRetry, className, children }: ChartCardProps) {
  return (
    <Card size="sm" variant="panel" className={cn("min-w-0", className)}>
      <CardHeader className="max-sm:flex max-sm:flex-col">
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className="flex min-h-64 flex-1 flex-col justify-center" aria-busy={status === ChartCardStatus.LOADING || undefined}>
        {status === ChartCardStatus.LOADING && <Skeleton className="flex-1 rounded-xl" />}
        {status === ChartCardStatus.EMPTY && (
          <EmptyState size="sm" title="Nothing to show here" description={message} className="flex-1" />
        )}
        {status === ChartCardStatus.ERROR && (
          <EmptyState
            size="sm"
            variant="error"
            title="Couldn't load this chart"
            description={message}
            action={onRetry && <Button variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} onClick={onRetry}>Retry</Button>}
            className="flex-1"
          />
        )}
        {!status && children}
      </CardContent>
      {footer && <CardFooter className="border-t text-muted-foreground">{footer}</CardFooter>}
    </Card>
  )
}
