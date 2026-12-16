import Button, { type ButtonProps } from "@/components/common/button/Button";

import { ButtonVariant } from "@/components/common/button/button-variants";
import { cn } from "@/lib/utils";

/** A day of `CalendarMonthGrid`: the common Button as wide as its column, which stays still when pressed. */
export function CalendarDayButton({ className, children, ...props }: ButtonProps) {
  return (
    <Button
      variant={ButtonVariant.GHOST}
      className={cn(
        "h-auto w-full min-w-0 rounded-2xl border-0 px-0 pt-2 pb-1.5 focus-visible:z-10",
        "motion-safe:active:not-aria-[haspopup]:scale-100",
        className,
      )}
      {...props}
    >
      <span className="flex flex-col items-center gap-1.5">{children}</span>
    </Button>
  );
}
