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
        // For counts and "needs action" chips that sit ON a same-tone soft panel: the -foreground
        // token as the fill (dark in light mode, light in dark mode), the page background as ink.
        "success-solid": "bg-success-foreground text-background",
        "warning-solid": "bg-warning-foreground text-background",
        "danger-solid": "bg-destructive-foreground text-background",
        "info-solid": "bg-info-foreground text-background",
        brand: "bg-accent-strong text-white",
        // The look of a picked date range, for its legend entry. Brand unless style sets --tone, --tone-ink and --tone-ink-dark.
        tinted: "border-(--tone,var(--primary)) bg-(--tone,var(--primary))/20 text-(--tone-ink,var(--primary)) dark:text-(--tone-ink-dark,var(--primary))",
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
        // An admin-configured colour (e.g. a leave type's): pass it as style={{ "--tone": hex }}.
        // Rendered exactly as given (tokens.css: --color-tone-strong = var(--tone)) — no
        // auto-darkening/tinting. Legibility of the white label against it is the admin's call.
        custom: "bg-tone-strong text-white",
      },
      // The shapes match the attendance calendar's marks: a filled day, a mark under the date, a solid ring, a dashed ring.
      dot: {
        true: "before:size-1.5 before:rounded-full before:bg-current before:content-['']",
        small: "before:size-1 before:translate-y-0.5 before:rounded-full before:bg-current before:content-['']",
        ring: "before:size-2 before:rounded-full before:border-2 before:border-current before:content-['']",
        dashed: "before:size-2.5 before:rounded-full before:border-2 before:border-dashed before:border-current before:content-['']",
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
