"use client";

import * as React from "react";
import { Tooltip as TooltipPrimitive } from "@animate-ui/react/primitives/base-ui/tooltip";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cn } from "cn";
import { InfoIcon } from "lucide-react";

import {
  ButtonSize,
  ButtonVariant,
  iconButtonVariants,
} from "@/components/common/button/button-variants";

function TooltipProvider({
  delay = 0,
  ...props
}: TooltipPrimitive.Provider.Props) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delay={delay}
      {...props}
    />
  );
}

interface TooltipProps extends Omit<
  React.ComponentProps<typeof TooltipContent>,
  "children" | "content"
> {
  /** The trigger: one element that takes a ref and button props. */
  children: React.ReactElement;
  /** Nothing shows when it is empty. */
  content: React.ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** Pass `content` for the short form. Without it, compose TooltipTrigger and TooltipContent yourself. */
function Tooltip(props: TooltipProps | TooltipPrimitive.Root.Props) {
  if (!("content" in props)) {
    return <TooltipPrimitive.Root data-slot="tooltip" {...props} />;
  }

  const { children, content, open, defaultOpen, onOpenChange, ...popupProps } =
    props;
  return (
    <TooltipPrimitive.Root
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      disabled={!content}
    >
      <TooltipTrigger render={children} />
      <TooltipContent {...popupProps}>{content}</TooltipContent>
    </TooltipPrimitive.Root>
  );
}

function TooltipTrigger({ ...props }: TooltipPrimitive.Trigger.Props) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />;
}

function TooltipContent({
  className,
  side = "top",
  sideOffset = 4,
  align = "center",
  alignOffset = 0,
  children,
  ...props
}: TooltipPrimitive.Popup.Props &
  Pick<
    TooltipPrimitive.Positioner.Props,
    "align" | "alignOffset" | "side" | "sideOffset"
  >) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        className="isolate z-(--z-popover)"
      >
        <TooltipPrimitive.Popup
          data-slot="tooltip-content"
          className={cn(
            "z-(--z-popover) inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 rounded-2xl bg-foreground px-3 py-1.5 text-xs text-background has-data-[slot=kbd]:pr-1.5 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-(--z-popover) **:data-[slot=kbd]:rounded-4xl",
            className,
          )}
          {...props}
        >
          {children}
          <TooltipPrimitive.Arrow className="z-(--z-popover) size-2.5 translate-y-[calc(-50%-2px)] rotate-45 rounded-xs bg-foreground fill-foreground data-[side=bottom]:top-1 data-[side=inline-end]:top-1/2! data-[side=inline-end]:-left-1 data-[side=inline-end]:translate-x-[1.5px] data-[side=inline-end]:-translate-y-1/2 data-[side=inline-start]:top-1/2! data-[side=inline-start]:-right-1 data-[side=inline-start]:translate-x-[-1.5px] data-[side=inline-start]:-translate-y-1/2 data-[side=left]:top-1/2! data-[side=left]:-right-1 data-[side=left]:translate-x-[-1.5px] data-[side=left]:-translate-y-1/2 data-[side=right]:top-1/2! data-[side=right]:-left-1 data-[side=right]:translate-x-[1.5px] data-[side=right]:-translate-y-1/2 data-[side=top]:-bottom-2.5" />
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  );
}

interface InfoTooltipProps extends Omit<TooltipProps, "children"> {
  label?: string;
}

/** An info icon that explains the thing next to it. `label` names that thing. */
function InfoTooltip({ label, content, ...props }: InfoTooltipProps) {
  return (
    <Tooltip content={content} {...props}>
      <ButtonPrimitive
        className={cn(
          iconButtonVariants({
            variant: ButtonVariant.GHOST,
            size: ButtonSize.XS,
          }),
          "cursor-help text-muted-foreground",
        )}
      >
        <InfoIcon aria-hidden className="size-3.5" />
        {/* Base UI hides the tooltip from screen readers, so the button says the text itself. */}
        <span className="sr-only">
          {label ? `About ${label}: ` : "More information: "}
          {content}
        </span>
      </ButtonPrimitive>
    </Tooltip>
  );
}

export {
  Tooltip,
  InfoTooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
};
