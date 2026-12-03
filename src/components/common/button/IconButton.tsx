import { Button as ButtonPrimitive } from "@base-ui/react/button";
import type { ComponentProps, ReactNode } from "react";

import { Spinner } from "@/ds/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip";

import { ButtonSize, ButtonVariant, iconButtonVariants } from "./button-variants";
import { cn } from "@/lib/utils";

export interface IconButtonProps extends Omit<ComponentProps<"button">, "aria-label" | "children"> {
  icon: ReactNode;
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  tooltip?: boolean;
}

function IconButton({
  icon,
  label,
  variant = ButtonVariant.GHOST,
  size = ButtonSize.MD,
  loading = false,
  tooltip = false,
  disabled,
  className,
  ...props
}: IconButtonProps) {
  const buttonProps = {
    ...props,
    "data-slot": "button",
    "data-variant": variant,
    disabled: disabled || loading,
    "aria-busy": loading || undefined,
    "aria-label": label,
    className: cn(iconButtonVariants({ variant, size }), className),
  };
  const content = loading ? <Spinner aria-hidden /> : icon;

  if (!tooltip) return <ButtonPrimitive {...buttonProps}>{content}</ButtonPrimitive>;

  return (
    <Tooltip>
      <TooltipTrigger render={<ButtonPrimitive {...buttonProps} />}>{content}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export default IconButton;
