import { Button as ButtonPrimitive } from "@base-ui/react/button";
import type { ComponentProps, ReactNode } from "react";

import { buttonVariants } from "@/ds/ui/button";
import { Spinner } from "@/ds/ui/spinner";

import { ButtonSize, ButtonVariant } from "./button-variants";
import { titleCaseChildren } from "@/ds/lib/text";
import { cn } from "@/lib/utils";

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
  loading?: boolean;
}

function Button({
  variant = ButtonVariant.PRIMARY,
  size = ButtonSize.MD,
  startIcon,
  endIcon,
  loading = false,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  const centredSpinner = loading && !startIcon;

  return (
    <ButtonPrimitive
      data-slot="button"
      data-variant={variant}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonVariants({ variant, size, className: cn("relative", className) })}
      {...props}
    >
      {startIcon && (
        <span data-icon="inline-start" className="inline-flex">
          {loading ? <Spinner aria-hidden /> : startIcon}
        </span>
      )}
      <span className={cn(centredSpinner && "opacity-0")}>{titleCaseChildren(children)}</span>
      {endIcon && (
        <span data-icon="inline-end" className={cn("inline-flex", centredSpinner && "opacity-0")}>
          {endIcon}
        </span>
      )}
      {centredSpinner && <Spinner aria-hidden className="absolute inset-0 m-auto" />}
    </ButtonPrimitive>
  );
}

export default Button;
