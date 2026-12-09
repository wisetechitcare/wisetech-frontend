import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        secondary:
          "bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80",
        destructive:
          "bg-destructive/10 text-destructive focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:focus-visible:ring-destructive/40 [a]:hover:bg-destructive/20",
        outline:
          "border-border bg-input/30 text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground",
        ghost:
          "hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50",
        link: "text-primary underline-offset-4 hover:underline",
        // WiseTech status set — one meaning per colour, solid fill + white text, both themes.
        success: "bg-success-strong text-white",
        warning: "bg-warning-strong text-white",
        danger: "bg-destructive-strong text-white",
        info: "bg-info-strong text-white",
        // Soft-tint variants: 18% alpha background, solid text, 40% alpha border. Matches ToneChip
        // default mode (soft-tint) for colour-accurate migration. Use these instead of the solid
        // variants when the chip is a metadata/state label (not a status).
        "success-soft": "bg-success-strong/18 text-success-strong border-success-strong/40",
        "warning-soft": "bg-warning-strong/18 text-warning-strong border-warning-strong/40",
        "danger-soft": "bg-destructive-strong/18 text-destructive-strong border-destructive-strong/40",
        "info-soft": "bg-info-strong/18 text-info-strong border-info-strong/40",
        // For counts and "needs action" chips that sit ON a same-tone soft panel: the -foreground
        // token as the fill (dark in light mode, light in dark mode), the page background as ink.
        "success-solid": "bg-success-foreground text-background",
        "warning-solid": "bg-warning-foreground text-background",
        "danger-solid": "bg-destructive-foreground text-background",
        "info-solid": "bg-info-foreground text-background",
        brand: "bg-accent-strong text-white",
        neutral: "bg-muted-strong text-white",
        // WiseTech category hues — identity (leave type, department), never a status.
        blue: "bg-tone-blue-strong text-white",
        green: "bg-tone-green-strong text-white",
        amber: "bg-tone-amber-strong text-white",
        rose: "bg-tone-rose-strong text-white",
        purple: "bg-tone-purple-strong text-white",
        indigo: "bg-tone-indigo-strong text-white",
        cyan: "bg-tone-cyan-strong text-white",
        slate: "bg-tone-slate-strong text-white",
        // Category hue soft-tint variants: 18% alpha background, solid tone text, 40% alpha border.
        "blue-soft": "bg-tone-blue-strong/18 text-tone-blue-strong border-tone-blue-strong/40",
        "green-soft": "bg-tone-green-strong/18 text-tone-green-strong border-tone-green-strong/40",
        "amber-soft": "bg-tone-amber-strong/18 text-tone-amber-strong border-tone-amber-strong/40",
        "rose-soft": "bg-tone-rose-strong/18 text-tone-rose-strong border-tone-rose-strong/40",
        "purple-soft": "bg-tone-purple-strong/18 text-tone-purple-strong border-tone-purple-strong/40",
        "indigo-soft": "bg-tone-indigo-strong/18 text-tone-indigo-strong border-tone-indigo-strong/40",
        "cyan-soft": "bg-tone-cyan-strong/18 text-tone-cyan-strong border-tone-cyan-strong/40",
        "slate-soft": "bg-tone-slate-strong/18 text-tone-slate-strong border-tone-slate-strong/40",
        // An admin-configured colour (e.g. a leave type's): pass it as style={{ "--tone": hex }}.
        // Rendered exactly as given (tokens.css: --color-tone-strong = var(--tone)) — no
        // auto-darkening/tinting. Legibility of the white label against it is the admin's call.
        custom: "bg-tone-strong text-white",
      },
      dot: {
        true: "before:size-1.5 before:rounded-full before:bg-current before:content-['']",
        false: "",
      },
    },
    defaultVariants: {
      variant: "default",
      dot: false,
    },
  },
);

function Badge({
  className,
  variant = "default",
  dot = false,
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant, dot }), className),
      },
      props,
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  });
}

export { Badge, badgeVariants };
