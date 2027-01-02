import type { ReactNode, Ref } from "react"
import { X } from "lucide-react"
import { cn } from "@/ds/lib/utils"
import { Button } from "@/ds/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/ds/ui/dialog"
import "./fullscreen-wizard.css"

/**
 * Fullscreen wizard host for Lead / company / onboarding multi-step flows.
 *
 * Kit `Dialog` at viewport size. `modal={false}` lets nested config FormDialogs take
 * focus (same job as Bootstrap `enforceFocus={false}`). Outside click does not dismiss —
 * close is the header X (callers usually wire `useDiscardConfirm`).
 *
 * Prefer this over Patterns/Form Dialog when the flow needs the full viewport and its own
 * sticky wizard footer. Centred create/edit records stay on FormDialog.
 */
export interface FullscreenWizardProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Accessible name for the header close control. */
  closeLabel: string
  /** While work is in flight: the X is disabled and Escape does nothing. */
  closeDisabled?: boolean
  /** Optional visible/sr title; defaults from `closeLabel`. */
  title?: string
  children: ReactNode
  bodyRef?: Ref<HTMLDivElement>
  /** Extra class on the dialog surface (e.g. `lead-wizard-modal`, `onboarding-wizard-modal`). */
  className?: string
}

export function FullscreenWizard({
  open,
  onOpenChange,
  closeLabel,
  closeDisabled = false,
  title,
  children,
  bodyRef,
  className,
}: FullscreenWizardProps) {
  const heading =
    title ??
    (closeLabel.replace(/^Close\s+/i, "").replace(/\s+form$/i, "").trim() || "Wizard")

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next || !closeDisabled) onOpenChange(next)
      }}
      modal={false}
      disablePointerDismissal
    >
      <DialogContent
        showCloseButton={false}
        className={cn(
          "wt-wizard-modal",
          "fixed inset-0 m-0 flex h-dvh max-h-dvh w-screen max-w-none translate-none flex-col gap-0 rounded-none border-0 bg-background p-0 ring-0 sm:max-w-none",
          className,
        )}
      >
        <DialogTitle className="sr-only">{heading}</DialogTitle>
        <DialogDescription className="sr-only">
          Fullscreen form. Use the close control or Cancel in the wizard footer to leave.
        </DialogDescription>
        <div className="ob-wizard-shell">
          <Button
            variant="ghost"
            size="icon-sm"
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={closeDisabled}
            aria-label={closeLabel}
            className="ob-wizard-close"
          >
            <X className="size-5" aria-hidden />
          </Button>
          <div
            ref={bodyRef}
            className="wt-wizard-body"
            style={{ padding: 0, height: "100%", overflow: "hidden" }}
          >
            {children}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/**
 * App-facing alias — same props as the historical `FullscreenWizardModal`
 * (`show` / `onClose`) so call sites migrate without a prop rename megapatch.
 */
export interface FullscreenWizardModalProps {
  show: boolean
  onClose: () => void
  closeLabel: string
  closeDisabled?: boolean
  children: ReactNode
  bodyRef?: Ref<HTMLDivElement>
  className?: string
}

export function FullscreenWizardModal({
  show,
  onClose,
  closeLabel,
  closeDisabled,
  children,
  bodyRef,
  className,
}: FullscreenWizardModalProps) {
  return (
    <FullscreenWizard
      open={show}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      closeLabel={closeLabel}
      closeDisabled={closeDisabled}
      bodyRef={bodyRef}
      className={className}
    >
      {children}
    </FullscreenWizard>
  )
}

export default FullscreenWizardModal
