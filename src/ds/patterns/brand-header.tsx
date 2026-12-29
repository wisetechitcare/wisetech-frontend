import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { ChevronLeftIcon, XIcon } from "lucide-react"

import IconButton from "@/components/common/button/IconButton"

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants"
import { cn } from "@/ds/lib/utils"

const brandHeaderVariants = cva("flex shrink-0 items-center justify-between gap-3", {
  variants: {
    tone: {
      brand: "bg-linear-135/srgb from-(--brand-deep) to-(--brand) text-white",
      success: "bg-linear-135/srgb from-(--cta-success) to-(--cta-success-deep) text-white",
      plain: "border-b border-border bg-transparent text-foreground",
    },
    size: {
      default: "px-4 py-3 sm:px-5 sm:py-3.5",
      compact: "px-2.5 py-1.5",
      workspace: "px-4 py-3.5 sm:px-5 sm:py-4.5",
    },
  },
  defaultVariants: { tone: "brand", size: "default" },
})

type BrandHeaderVariants = VariantProps<typeof brandHeaderVariants>
type BrandHeaderRule = "accent" | "divider"

const ON_BRAND_BUTTON_CLASS =
  "size-8! shrink-0! rounded-full! border-white/40! bg-white/15! p-0! text-white! shadow-none! hover:bg-white/25! [--tint:white]! [--tint-ink:white]!"

function ruleClassName(tone: BrandHeaderVariants["tone"], rule: BrandHeaderRule) {
  if (tone === "plain") return undefined
  if (rule === "divider") return "border-b border-white/15"
  return cn("border-b-3", tone === "success" ? "border-b-white/40" : "border-b-(--brand-rule)")
}

export interface BrandHeaderProps extends BrandHeaderVariants {
  title: React.ReactNode
  /** Inside a dialog pass `DialogTitle`: it names the dialog for screen readers. */
  titleAs?: React.ElementType
  subtitle?: React.ReactNode
  /** Inside a dialog pass `DialogDescription`: screen readers then read it with the title. */
  subtitleAs?: React.ElementType
  icon?: React.ReactNode
  action?: React.ReactNode
  onBack?: () => void
  backLabel?: string
  onClose?: () => void
  closeLabel?: string
  closeDisabled?: boolean
  /** Turn off when the close button gets focus as the dialog opens: Escape would close the tooltip, not the dialog. */
  closeTooltip?: boolean
  rule?: BrandHeaderRule
  className?: string
}

export function BrandHeader({
  title,
  titleAs: Title = "h2",
  subtitle,
  subtitleAs,
  icon,
  action,
  onBack,
  backLabel = "Back",
  onClose,
  closeLabel = "Close",
  closeDisabled = false,
  closeTooltip = true,
  tone,
  size,
  rule = "accent",
  className,
}: BrandHeaderProps) {
  const plain = tone === "plain"
  const compact = size === "compact"
  const buttonClassName = plain ? "shrink-0" : ON_BRAND_BUTTON_CLASS
  const Subtitle = subtitleAs ?? "p"
  const isReadySubtitle = !subtitleAs && React.isValidElement(subtitle)

  return (
    <div
      data-slot="brand-header"
      className={cn(brandHeaderVariants({ tone, size }), ruleClassName(tone, rule), className)}
    >
      <div className="flex min-w-0 items-center gap-3">
        {onBack && (
          <IconButton
            icon={<ChevronLeftIcon />}
            label={backLabel}
            tooltip
            variant={ButtonVariant.TINTED}
            size={ButtonSize.SM}
            onClick={onBack}
            className={buttonClassName}
          />
        )}
        {icon && !onBack && !plain && (
          <span
            aria-hidden
            className={cn(
              "grid shrink-0 place-items-center rounded-lg border border-white/20 bg-white/15 [&>svg]:size-5",
              compact ? "size-9" : "size-10 sm:size-11.5",
            )}
          >
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <Title className="heading-case m-0 text-base font-bold text-balance">{title}</Title>
          {isReadySubtitle
            ? subtitle
            : subtitle && (
                <Subtitle className="m-0 line-clamp-2 text-xs leading-snug text-inherit opacity-70">{subtitle}</Subtitle>
              )}
        </div>
      </div>
      {(action || onClose) && (
        <div className="flex shrink-0 items-center gap-2">
          {action}
          {onClose && (
            <IconButton
              icon={<XIcon />}
              label={closeLabel}
              tooltip={closeTooltip}
              variant={ButtonVariant.TINTED}
              size={ButtonSize.SM}
              disabled={closeDisabled}
              onClick={onClose}
              className={buttonClassName}
            />
          )}
        </div>
      )}
    </div>
  )
}
