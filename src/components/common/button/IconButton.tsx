import { Button as ButtonPrimitive } from "@base-ui/react/button";
import type { ComponentProps, ReactNode } from "react";

import { buttonVariants } from "@/ds/ui/button";
import { Spinner } from "@/ds/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip";

import { ButtonSize, ButtonVariant } from "./button-variants";

const ICON_SIZES = {
  [ButtonSize.XS]: "icon-xs",
  [ButtonSize.SM]: "icon-sm",
  [ButtonSize.MD]: "icon",
  [ButtonSize.LG]: "icon-lg",
} as const;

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
    className: buttonVariants({ variant, size: ICON_SIZES[size], className }),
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
