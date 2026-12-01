import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils";

export enum ButtonVariant {
  PRIMARY = "default",
  SECONDARY = "secondary",
  OUTLINE = "outline",
  GHOST = "ghost",
  TINTED = "tinted",
  INVERTED = "inverted",
  DESTRUCTIVE = "destructive",
  SUCCESS = "success",
  LINK = "link",
}

export enum ButtonSize {
  XS = "xs",
  SM = "sm",
  MD = "default",
  LG = "lg",
}

const BASE_CLASSES =
  "group/button inline-flex shrink-0 items-center justify-center rounded-4xl border border-transparent bg-clip-padding text-sm leading-[1.2] font-medium tracking-[-0.01em] whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform,filter] duration-160 ease-spring outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--glow,var(--ring)) motion-safe:active:not-aria-[haspopup]:translate-y-0 motion-safe:active:not-aria-[haspopup]:scale-[.975] disabled:pointer-events-none aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4";

const CTA_CLASSES =
  "bg-linear-135/srgb font-bold text-white hover:brightness-[1.04] motion-safe:hover:-translate-y-[1.5px] disabled:bg-none disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none dark:disabled:bg-white/10 dark:disabled:text-white/40 shadow-cta hover:shadow-cta-hover";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  [ButtonVariant.PRIMARY]: cn(CTA_CLASSES, "bg-(--brand) from-(--brand-bright) to-(--brand) [--glow:var(--brand-bright)]"),
  [ButtonVariant.DESTRUCTIVE]: cn(
    CTA_CLASSES,
    "bg-(--cta-danger) from-(--cta-danger) to-(--cta-danger-deep) [--glow:var(--cta-danger)]",
  ),
  [ButtonVariant.SUCCESS]: cn(
    CTA_CLASSES,
    "bg-(--cta-success) from-(--cta-success) to-(--cta-success-deep) [--glow:var(--cta-success)]",
  ),
  [ButtonVariant.OUTLINE]:
    "border-slate-300 bg-white font-[650] text-slate-700 [--glow:var(--color-slate-400)] hover:border-slate-400 hover:bg-slate-200 hover:text-slate-900 hover:shadow-[0_4px_10px_rgb(16_24_40/0.1)] motion-safe:hover:-translate-y-px aria-expanded:bg-slate-200 aria-expanded:text-slate-900 disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-300 dark:border-white/16 dark:bg-white/6 dark:text-white/78 dark:[--glow:var(--color-slate-400)] dark:hover:border-white/26 dark:hover:bg-white/11 dark:hover:text-white dark:hover:shadow-[0_4px_10px_rgb(0_0_0/0.35)] dark:aria-expanded:bg-white/11 dark:aria-expanded:text-white dark:disabled:border-white/10 dark:disabled:bg-white/4 dark:disabled:text-white/30",
  [ButtonVariant.INVERTED]:
    "border-[color-mix(in_oklch,var(--brand)_15%,white)] bg-white font-bold text-(--brand) shadow-[0_1px_2px_rgb(16_24_40/0.06)] [--glow:var(--brand)] hover:border-[color-mix(in_oklch,var(--brand)_25%,white)] hover:bg-[color-mix(in_oklch,var(--brand)_8%,white)] hover:shadow-[0_8px_18px_color-mix(in_oklch,var(--brand)_18%,transparent)] motion-safe:hover:-translate-y-[1.5px] disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:shadow-none dark:border-primary/30 dark:bg-white/10 dark:text-primary dark:[--glow:var(--primary)] dark:hover:border-primary/50 dark:hover:bg-white/16 dark:disabled:border-white/10 dark:disabled:bg-white/5 dark:disabled:text-white/30",
  [ButtonVariant.SECONDARY]:
    "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground disabled:opacity-50",
  [ButtonVariant.GHOST]:
    "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground disabled:opacity-50 dark:hover:bg-muted/50",
  [ButtonVariant.LINK]: "text-primary underline-offset-4 hover:underline disabled:opacity-50",
  [ButtonVariant.TINTED]:
    "border-[color-mix(in_oklch,var(--tint)_28%,transparent)] bg-[color-mix(in_oklch,var(--tint)_12%,transparent)] text-(--tint-ink) [--glow:var(--tint)] [--tint:var(--primary)] [--tint-ink:oklch(from_var(--tint)_min(l,0.5)_c_h)] dark:[--tint-ink:oklch(from_var(--tint)_max(l,0.8)_c_h)] hover:border-[color-mix(in_oklch,var(--tint)_45%,transparent)] hover:bg-[color-mix(in_oklch,var(--tint)_28%,transparent)] hover:shadow-[0_5px_12px_color-mix(in_oklch,var(--tint)_28%,transparent)] motion-safe:hover:-translate-y-px motion-safe:active:not-aria-[haspopup]:scale-[.93] disabled:opacity-50 dark:border-[color-mix(in_oklch,var(--tint)_40%,transparent)] dark:bg-[color-mix(in_oklch,var(--tint)_22%,transparent)] dark:hover:border-[color-mix(in_oklch,var(--tint)_62%,transparent)] dark:hover:bg-[color-mix(in_oklch,var(--tint)_40%,transparent)]",
};

export const buttonVariants = cva(BASE_CLASSES, {
  variants: {
    variant: VARIANT_CLASSES,
    size: {
      [ButtonSize.XS]:
        "h-6 gap-1 px-2.5 text-xs has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3",
      [ButtonSize.SM]:
        "h-8 gap-1 px-3 text-[13px] has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
      [ButtonSize.MD]:
        "h-10 gap-[7px] px-4 text-[13.5px] has-data-[icon=inline-end]:pr-3.5 has-data-[icon=inline-start]:pl-3.5",
      [ButtonSize.LG]: "h-11 gap-[7px] px-5 has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4",
    },
  },
});

export const iconButtonVariants = cva(BASE_CLASSES, {
  variants: {
    variant: VARIANT_CLASSES,
    size: {
      [ButtonSize.XS]: "size-6 [&_svg:not([class*='size-'])]:size-3",
      [ButtonSize.SM]: "size-8",
      [ButtonSize.MD]: "size-10",
      [ButtonSize.LG]: "size-11",
    },
  },
});
