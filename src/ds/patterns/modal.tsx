import * as React from "react"
import { cva } from "class-variance-authority"
import { XIcon } from "lucide-react"

import IconButton from "@/components/common/button/IconButton"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/ds/ui/dialog"
import { BrandHeader } from "./brand-header"

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants"
import { cn } from "@/ds/lib/utils"

export enum ModalSize {
  SM = "sm",
  MD = "md",
  LG = "lg",
  XL = "xl",
  XXL = "2xl",
}

export enum ModalCloseReason {
  CLOSE = "close",
  BACKDROP = "backdrop",
  ESC = "esc",
}

export const CLOSE_REASONS: Partial<Record<string, ModalCloseReason>> = {
  "escape-key": ModalCloseReason.ESC,
  "outside-press": ModalCloseReason.BACKDROP,
}

const modalVariants = cva("flex max-h-11/12 flex-col gap-0 overflow-hidden p-0", {
  variants: {
    size: {
      [ModalSize.SM]: "sm:max-w-md",
      [ModalSize.MD]: "sm:max-w-xl",
      [ModalSize.LG]: "sm:max-w-3xl",
      [ModalSize.XL]: "sm:max-w-5xl",
      [ModalSize.XXL]: "sm:max-w-7xl",
    },
  },
})

const WIDE_SIZES = [ModalSize.LG, ModalSize.XL, ModalSize.XXL]

const hideFocusFromMuiFocusTrap = (event: React.FocusEvent) => event.stopPropagation()

export interface ModalProps {
  open: boolean
  onClose: (reason: ModalCloseReason) => void
  /** Leave it out only when the content renders its own `DialogTitle`: that names the modal for screen readers. */
  title?: React.ReactNode
  description?: React.ReactNode
  icon?: React.ReactNode
  subheader?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
  size?: ModalSize
  closeDisabled?: boolean
  modal?: boolean
  zIndex?: number
}

export function Modal({
  open,
  onClose,
  title,
  description,
  icon,
  subheader,
  children,
  footer,
  size = ModalSize.MD,
  closeDisabled = false,
  modal = true,
  zIndex,
}: ModalProps) {
  const contentRef = React.useRef<HTMLDivElement>(null)
  const hasHeader = title !== undefined

  React.useLayoutEffect(() => {
    if (document.activeElement?.matches(":disabled")) contentRef.current?.focus()
  }, [closeDisabled])

  const requestClose = (reason: ModalCloseReason) => {
    if (!closeDisabled) onClose(reason)
  }

  const closeFromButton = () => requestClose(ModalCloseReason.CLOSE)

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen, { reason }) => {
        if (!nextOpen) requestClose(CLOSE_REASONS[reason] ?? ModalCloseReason.CLOSE)
      }}
      modal={modal}
      disablePointerDismissal={!modal}
    >
      <DialogContent
        showCloseButton={false}
        initialFocus={contentRef}
        className={modalVariants({ size })}
        portalProps={{
          onFocus: hideFocusFromMuiFocusTrap,
          style: zIndex === undefined ? undefined : ({ "--z-modal": zIndex } as React.CSSProperties),
        }}
      >
        {hasHeader && (
          <BrandHeader
            title={title}
            titleAs={DialogTitle}
            subtitle={description}
            subtitleAs={DialogDescription}
            icon={icon}
            onClose={closeFromButton}
            closeDisabled={closeDisabled}
            closeTooltip={false}
          />
        )}
        {subheader && <div className="border-b border-border px-6 py-3">{subheader}</div>}
        <div
          ref={contentRef}
          tabIndex={hasHeader ? 0 : -1}
          className={cn(
            "relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5 outline-none",
            hasHeader && "focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset",
          )}
        >
          {!hasHeader && (
            <IconButton
              icon={<XIcon />}
              label="Close"
              variant={ButtonVariant.TINTED}
              size={ButtonSize.SM}
              disabled={closeDisabled}
              onClick={closeFromButton}
              className="absolute top-3 right-3 [--tint:var(--muted-foreground)]"
            />
          )}
          {children}
        </div>
        {footer && (
          <DialogFooter
            className={cn(
              "flex-wrap border-t border-border px-5 py-4 *:min-w-fit *:basis-24",
              WIDE_SIZES.includes(size) && "sm:justify-end sm:px-6 sm:*:min-w-36 sm:*:flex-none",
            )}
          >
            {footer}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
