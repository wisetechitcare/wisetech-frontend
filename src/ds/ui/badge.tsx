import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { titleCaseChildren } from "@/ds/lib/text"

const badgeVariants = cva(
  // Visible by default: h-6 / 13px semibold / larger status dot — readable in tables and on soft row tints.
  "group/badge inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-4xl border border-transparent px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3.5!",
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
        // WiseTech status set — one meaning per colour, soft fill + readable text, both themes.
        success: "bg-success-soft text-success-foreground",
        warning: "bg-warning-soft text-warning-foreground",
        danger: "bg-destructive-soft text-destructive-foreground",
        info: "bg-info-soft text-info-foreground",
        // Solid counterparts for counts and "needs action" chips that sit ON a same-tone soft panel: the
        // -foreground token as the fill (dark in light mode, light in dark mode), the page background as ink.
        "success-solid": "bg-success-foreground text-background",
        "warning-solid": "bg-warning-foreground text-background",
        "danger-solid": "bg-destructive-foreground text-background",
        "info-solid": "bg-info-foreground text-background",
        brand: "bg-accent text-accent-foreground",
        neutral: "bg-muted text-muted-foreground",
        // WiseTech category hues — identity (leave type, department), never a status.
        blue: "bg-tone-blue-soft text-tone-blue-foreground",
        green: "bg-tone-green-soft text-tone-green-foreground",
        amber: "bg-tone-amber-soft text-tone-amber-foreground",
        rose: "bg-tone-rose-soft text-tone-rose-foreground",
        purple: "bg-tone-purple-soft text-tone-purple-foreground",
        indigo: "bg-tone-indigo-soft text-tone-indigo-foreground",
        cyan: "bg-tone-cyan-soft text-tone-cyan-foreground",
        slate: "bg-tone-slate-soft text-tone-slate-foreground",
        // An admin-configured colour (e.g. a leave type's): pass it as style={{ "--tone": hex }}.
        // Stronger mix than the CLI default so custom chips stay visible on soft row tints.
        custom:
          "bg-[color-mix(in_oklch,var(--tone)_28%,transparent)] text-[color-mix(in_oklch,var(--tone)_72%,var(--foreground))]",
      },
      dot: {
        true: "before:size-2 before:rounded-full before:bg-current before:content-['']",
        false: "",
      },
    },
    defaultVariants: {
      variant: "default",
      dot: false,
    },
  }
)

function Badge({
  className,
  variant = "default",
  dot = false,
  render,
  children,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant, dot }), className),
        // Title Case like other kit labels (CardTitle, Button) — plain string children only.
        children: titleCaseChildren(children),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
