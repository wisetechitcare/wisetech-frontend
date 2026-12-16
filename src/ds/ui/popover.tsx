import * as React from "react"
import { titleCaseChildren } from "@/ds/lib/text"
import { Popover as PopoverPrimitive } from "@animate-ui/react/primitives/base-ui/popover"
import { cn } from "cn"
import { useSettledRef } from "@/ds/lib/motion"

function Popover({ ...props }: PopoverPrimitive.Root.Props) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />
}

function PopoverTrigger({ ...props }: PopoverPrimitive.Trigger.Props) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

// WiseTech: the surface is exported so the React Aria date pickers' popover shares it; motion
// classes stay per engine (Base UI data-open/closed vs React Aria data-entering/exiting).
const popoverSurfaceClassName =
  "rounded-2xl bg-popover text-sm text-popover-foreground shadow-2xl ring-1 ring-foreground/5 outline-hidden"

function PopoverContent({
  className,
  align = "center",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 4,
  anchor,
  ...props
}: PopoverPrimitive.Popup.Props &
  Pick<
    PopoverPrimitive.Positioner.Props,
    "align" | "alignOffset" | "side" | "sideOffset" | "anchor"
  >) {
  // Crisp at rest: see useSettledWhenOpen (src/ds/lib/motion.ts).
  const settledRef = useSettledRef()
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        anchor={anchor}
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
        />
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  )
}

function PopoverHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="popover-header"
      className={cn("flex flex-col gap-1 text-sm", className)}
      {...props}
    />
  )
}

function PopoverTitle({ className, children, ...props }: PopoverPrimitive.Title.Props) {
  return (
    <PopoverPrimitive.Title
      data-slot="popover-title"
      className={cn("text-base font-medium", className)}
      {...props}
      children={titleCaseChildren(children)}
    />
  )
}

function PopoverDescription({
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

export {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
  popoverSurfaceClassName,
}
