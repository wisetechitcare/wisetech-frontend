import * as React from "react"
import { Popover as PopoverPrimitive } from "@animate-ui/react/primitives/base-ui/popover"
import { cn } from "cn"

import { useSettledRef } from "@/ds/lib/motion"
import { titleCaseChildren } from "@/ds/lib/text"

// Exported so the React Aria date pickers' popovers share the surface.
export const popoverSurfaceClassName =
  "rounded-2xl bg-popover text-sm text-popover-foreground shadow-2xl ring-1 ring-foreground/5 outline-hidden"

type PopoverPositionProps = Pick<
  PopoverPrimitive.Positioner.Props,
  | "side"
  | "align"
  | "sideOffset"
  | "alignOffset"
  | "collisionAvoidance"
  | "collisionPadding"
>

export interface PopoverProps
  extends
    PopoverPositionProps,
    Omit<PopoverPrimitive.Popup.Props, "children" | "content" | "className"> {
  /** The trigger: one element that takes a ref and button props. */
  children?: React.ReactElement
  content: React.ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
  /** Replaces `children` when another library draws the trigger (a calendar's "+3 more" link). Control `open` with it. */
  anchor?: PopoverPrimitive.Positioner.Props["anchor"]
}

export function Popover({
  children,
  content,
  open,
  defaultOpen,
  onOpenChange,
  anchor,
  side = "bottom",
  align = "center",
  sideOffset = 4,
  alignOffset = 0,
  collisionAvoidance,
  collisionPadding,
  className,
  ...props
}: PopoverProps) {
  // Crisp at rest: see useSettledWhenOpen (src/ds/lib/motion.ts).
  const settledRef = useSettledRef()
  return (
    <PopoverPrimitive.Root
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
    >
      {children && (
        <PopoverPrimitive.Trigger
          data-slot="popover-trigger"
          render={children}
        />
      )}
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner
          anchor={anchor}
          side={side}
          align={align}
          sideOffset={sideOffset}
          alignOffset={alignOffset}
          collisionAvoidance={collisionAvoidance}
          collisionPadding={collisionPadding}
          className="isolate z-(--z-popover)"
        >
          <PopoverPrimitive.Popup
            ref={settledRef}
            data-slot="popover-content"
            className={cn(
              popoverSurfaceClassName,
              "z-(--z-popover) flex w-72 origin-(--transform-origin) flex-col gap-4 p-4",
              className
            )}
            {...props}
          >
            {content}
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

export function PopoverHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="popover-header"
      className={cn("flex flex-col gap-1 text-sm", className)}
      {...props}
    />
  )
}

/** Also names the popover for screen readers. Without it, pass `aria-label` to `Popover`. */
export function PopoverTitle({
  className,
  children,
  ...props
}: PopoverPrimitive.Title.Props) {
  return (
    <PopoverPrimitive.Title
      data-slot="popover-title"
      className={cn("text-base font-medium", className)}
      {...props}
    >
      {titleCaseChildren(children)}
    </PopoverPrimitive.Title>
  )
}

export function PopoverDescription({
  className,
  ...props
}: PopoverPrimitive.Description.Props) {
  return (
    <PopoverPrimitive.Description
      data-slot="popover-description"
      className={cn("text-muted-foreground", className)}
      {...props}
    />
  )
}

export default Popover
