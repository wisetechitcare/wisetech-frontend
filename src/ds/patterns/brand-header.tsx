import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/ds/lib/utils"

const brandHeaderVariants = cva(
  "flex shrink-0 items-center justify-between gap-3 px-4 py-3 text-white sm:px-5 sm:py-3.5",
  {
    variants: {
      tone: {
        /** Darker brand into brand, crimson rule. The live GlassHeader. */
        brand:
          "border-b-[3px] border-b-(--brand-rule) bg-linear-135/srgb from-(--brand-deep) to-(--brand)",
        /** Email-code step: success gradient, a light rule so it still closes the band. */
        success:
          "border-b-[3px] border-b-white/40 bg-linear-135/srgb from-(--cta-success) to-(--cta-success-deep)",
      },
    },
    defaultVariants: { tone: "brand" },
  },
)

const titleClassName =
  "heading-case m-0 text-balance text-[15.5px] leading-snug font-bold text-white sm:text-[17px]"

const subtitleClassName = "m-0 line-clamp-2 text-[12.5px] leading-snug text-white/70"

/**
 * The branded band: frosted icon, uppercase title, quiet subtitle, optional action on the right.
 * Replaces `GlassHeader`. Form Dialog and the security-PIN lock card both use it, so the navy
 * gradient and the crimson rule stay one recipe.
 */
export function BrandHeader({
  title,
  subtitle,
  icon,
  action,
  tone,
  className,
  titleAs: Title = "h2",
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  icon?: React.ReactNode
  /** Close, step count, or another control. Sits in the row so a long title cannot run under it. */
  action?: React.ReactNode
  className?: string
  /**
   * Element for the title. A dialog passes `DialogTitle` so the dialog keeps its accessible name.
   * Anything else is a heading (the lock card uses `h2`).
   */
  titleAs?: React.ElementType
} & VariantProps<typeof brandHeaderVariants>) {
  const subtitleNode =
    subtitle == null ? null : React.isValidElement(subtitle) ? (
      subtitle
    ) : (
      <p className={subtitleClassName}>{subtitle}</p>
    )

  return (
    <div data-slot="brand-header" className={cn(brandHeaderVariants({ tone }), className)}>
      <div className="flex min-w-0 items-center gap-3">
        {icon && (
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-[10px] border border-white/20 bg-white/15 text-white sm:size-[46px] [&>svg]:size-5"
          >
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <Title className={titleClassName}>{title}</Title>
          {subtitleNode}
        </div>
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  )
}
