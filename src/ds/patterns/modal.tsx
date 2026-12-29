import * as React from "react"
import { cva } from "class-variance-authority"
import { XIcon } from "lucide-react"

import IconButton from "@/components/common/button/IconButton"
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@/ds/ui/dialog"
import { BrandHeader } from "./brand-header"

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants"
import { onBrandCloseButtonClass } from "@/ds/ui/button"

export enum ModalSize {
  SM = "sm",
  MD = "md",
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
    },
  },
})

const hideFocusFromMuiFocusTrap = (event: React.FocusEvent) => event.stopPropagation()

export interface ModalProps {
  open: boolean
  onClose: (reason: ModalCloseReason) => void
  /** Leave it out only when the content renders its own `DialogTitle`: that names the modal for screen readers. */
  title?: React.ReactNode
  children: React.ReactNode
  /** Buttons, pinned under the scrolling content. They share the width equally. */
  footer?: React.ReactNode
  size?: ModalSize
  /** Blocks every way of closing, e.g. while saving. */
  closeDisabled?: boolean
  /** Only for a modal that opens above another raised modal. */
  zIndex?: number
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = ModalSize.MD,
  closeDisabled = false,
  zIndex,
}: ModalProps) {
  const contentRef = React.useRef<HTMLDivElement>(null)

  React.useLayoutEffect(() => {
    if (document.activeElement?.matches(":disabled")) contentRef.current?.focus()
  }, [closeDisabled])

  const requestClose = (reason: ModalCloseReason) => {
    if (!closeDisabled) onClose(reason)
  }

  const closeButton = (
    <IconButton
      icon={<XIcon />}
      label="Close"
      variant={ButtonVariant.TINTED}
      size={ButtonSize.SM}
      disabled={closeDisabled}
      onClick={() => requestClose(ModalCloseReason.CLOSE)}
      className={title ? onBrandCloseButtonClass : "absolute top-3 right-3 [--tint:var(--muted-foreground)]"}
    />
  )

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen, { reason }) => {
        if (!nextOpen) requestClose(CLOSE_REASONS[reason] ?? ModalCloseReason.CLOSE)
      }}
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
        {title && <BrandHeader titleAs={DialogTitle} title={title} action={closeButton} />}
        <div
          ref={contentRef}
          tabIndex={-1}
          className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5 outline-none"
        >
          {!title && closeButton}
          {children}
        </div>
        {footer && (
          <DialogFooter className="flex-wrap border-t border-border px-5 py-4 *:basis-24">{footer}</DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
