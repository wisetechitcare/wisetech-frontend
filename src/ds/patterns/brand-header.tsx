import * as React from "react"
import { ChevronLeftIcon, XIcon } from "lucide-react"
import { cva, type VariantProps } from "class-variance-authority"

import IconButton from "@/components/common/button/IconButton"

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants"
import { cn } from "@/ds/lib/utils"
import { onBrandCloseButtonClass } from "@/ds/ui/button"

const brandHeaderVariants = cva(
  "flex shrink-0 items-center justify-between gap-3",
  {
    variants: {
      tone: {
        /** Darker brand into brand. The live GlassHeader. */
        brand: "bg-linear-135/srgb from-(--brand-deep) to-(--brand) text-white",
        /** Email-code step: success gradient. */
        success: "bg-linear-135/srgb from-(--cta-success) to-(--cta-success-deep) text-white",
        /**
         * Quiet chrome, no banner: the live `GlassHeader`'s `variant="plain"`. On the body's own
         * surface, ink-coloured text, a hairline instead of the accent rule. Never carries an icon
         * tile — a frosted glyph on a surface with no frost of its own reads as a mistake — except
         * the back control, which belongs to navigation, not decoration.
         */
        plain: "border-b border-border bg-transparent text-foreground",
      },
      size: {
        /** Banner height: a dialog's main header. */
        default: "px-4 py-3 sm:px-5 sm:py-3.5",
        /** Chrome height: the live `PlainDialogHeader` — a line of chrome above a simple editor,
         * not a banner. Same gradient and rule as `default`, just shorter. */
        compact: "px-2.5 py-1.5",
        /** Full-screen wizard shell: the live `WtWizardDialog`'s header. Same gradient and icon/
         * title sizing as `default`, just a touch more generous — a full window can afford it. */
        workspace: "px-4 py-3.5 sm:px-5 sm:py-4.5",
      },
    },
    defaultVariants: { tone: "brand", size: "default" },
  },
)

type BrandHeaderTone = VariantProps<typeof brandHeaderVariants>["tone"]
type BrandHeaderRule = "accent" | "divider"

/**
 * The line under the band — independent of `tone`: a `plain` header already carries its own
 * hairline. `accent` (default) is the crimson rule from `GlassHeader`'s gradient variant;
 * `divider` is the quiet one `GlassHeader`'s `rule="divider"` uses instead, for a header that
 * shouldn't read as the loudest line on the screen (the live `WtWizardDialog`).
 */
function ruleClassName(tone: BrandHeaderTone, rule: BrandHeaderRule) {
  if (tone === "plain") return undefined
  if (rule === "divider") return "border-b border-white/15"
  return tone === "success" ? "border-b-[3px] border-b-white/40" : "border-b-[3px] border-b-(--brand-rule)"
}

const titleClassName = "heading-case m-0 text-balance leading-snug font-bold"
const subtitleClassName = "m-0 line-clamp-2 text-[12.5px] leading-snug opacity-70"

/**
 * The branded band: frosted icon, uppercase title, quiet subtitle, optional action on the right.
 * Replaces `GlassHeader` and `PlainDialogHeader`. Form Dialog and the security-PIN lock card both
 * use it, so the navy gradient and the crimson rule stay one recipe.
 */
export function BrandHeader({
  title,
  subtitle,
  icon,
  action,
  tone,
  size,
  className,
  titleAs: Title = "h2",
  onBack,
  backLabel = "Back",
  onClose,
  closeLabel = "Close",
  rule = "accent",
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  icon?: React.ReactNode
  /** A menu or another extra control, before the close button. Sits in the row so a long title
   * cannot run under it. For a close button that needs its own wiring (a dialog's unsaved-changes
   * guard, say), build it here instead of `onClose` — the two are mutually exclusive in practice. */
  action?: React.ReactNode
  className?: string
  /**
   * Element for the title. A dialog passes `DialogTitle` so the dialog keeps its accessible name.
   * Anything else is a heading (the lock card uses `h2`).
   */
  titleAs?: React.ElementType
  /**
   * Drill-in navigation: when set, a back control replaces the icon tile and the dialog reads as
   * a second level rather than a different dialog. Prefer this over stacking a second Form
   * Dialog — nested scrims are unusable on a phone, where both dialogs are full-screen.
   */
  onBack?: () => void
  /** Accessible name for the back control. */
  backLabel?: string
  /**
   * Renders the frosted close control when set — the one control every `GlassHeader`/
   * `PlainDialogHeader` caller rebuilt by hand. Skip this and build one into `action` instead when
   * the close needs its own wiring, e.g. a dialog's own unsaved-changes-aware close.
   */
  onClose?: () => void
  /** Accessible name for the close control. */
  closeLabel?: string
  /** The line under the band, for a non-`plain` tone. Default `accent` (the crimson rule);
   * `divider` is the quiet line a full-screen wizard header uses instead. */
  rule?: BrandHeaderRule
} & VariantProps<typeof brandHeaderVariants>) {
  const plain = tone === "plain"
  const subtitleNode =
    subtitle == null ? null : React.isValidElement(subtitle) ? (
      subtitle
    ) : (
      <p className={subtitleClassName}>{subtitle}</p>
    )

  return (
    <div
      data-slot="brand-header"
      className={cn(brandHeaderVariants({ tone, size }), ruleClassName(tone, rule), className)}
    >
      <div className="flex min-w-0 items-center gap-3">
        {onBack ? (
          <IconButton
            icon={<ChevronLeftIcon />}
            label={backLabel}
            tooltip
            variant={ButtonVariant.TINTED}
            size={ButtonSize.SM}
            onClick={onBack}
            className={cn("shrink-0", !plain && onBrandCloseButtonClass)}
          />
        ) : (
          icon &&
          !plain && (
            <span
              aria-hidden
              className={cn(
                "grid shrink-0 place-items-center rounded-[10px] border border-white/20 bg-white/15 [&>svg]:size-5",
                size === "compact" ? "size-9" : "size-10 sm:size-[46px]",
              )}
            >
              {icon}
            </span>
          )
        )}
        <div className="min-w-0">
          <Title className={cn(titleClassName, size === "compact" ? "text-[16px]" : "text-[15.5px] sm:text-[17px]")}>
            {title}
          </Title>
          {subtitleNode}
        </div>
      </div>
      {(action || onClose) && (
        <div className="flex shrink-0 items-center gap-2">
          {action}
          {onClose && (
            <IconButton
              icon={<XIcon />}
              label={closeLabel}
              tooltip
              variant={ButtonVariant.TINTED}
              size={ButtonSize.SM}
              onClick={onClose}
              className={cn(!plain && onBrandCloseButtonClass)}
            />
          )}
        </div>
      )}
    </div>
  )
}
