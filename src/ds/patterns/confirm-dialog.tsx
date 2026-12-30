import * as React from "react"
import { CircleAlert, CircleCheck, CircleHelp, Info, Trash2, TriangleAlert, Undo2 } from "lucide-react"

import Button from "@/components/common/button/Button"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/ds/ui/alert-dialog"
import { IconBox } from "./icon-box"
import { CLOSE_REASONS, type ModalCloseReason } from "./modal"

import { ButtonVariant } from "@/components/common/button/button-variants"
import type { Tone } from "@/ds/lib/tone"

/** How it was closed without confirming: the Cancel button, the ✕, Escape, or a click outside. */
export type ConfirmDismissReason = "cancel" | `${ModalCloseReason}`

export enum ConfirmDialogKind {
  CONFIRM = "confirm",
  DELETE = "delete",
  DISCARD = "discard",
  WARNING = "warning",
  INFO = "info",
  SUCCESS = "success",
  ERROR = "error",
}

export type ConfirmVariant = `${ConfirmDialogKind}`

export interface ConfirmVariantDefaults {
  icon: React.ReactNode
  tone: Tone
  button: ButtonVariant
  confirm: string
}

export const CONFIRM_VARIANTS: Record<ConfirmVariant, ConfirmVariantDefaults> = {
  confirm: { icon: <CircleHelp />, tone: "brand", button: ButtonVariant.PRIMARY, confirm: "Confirm" },
  delete: { icon: <Trash2 />, tone: "danger", button: ButtonVariant.DESTRUCTIVE, confirm: "Delete" },
  discard: { icon: <Undo2 />, tone: "warning", button: ButtonVariant.DESTRUCTIVE, confirm: "Discard changes" },
  warning: { icon: <TriangleAlert />, tone: "warning", button: ButtonVariant.PRIMARY, confirm: "Continue" },
  info: { icon: <Info />, tone: "info", button: ButtonVariant.PRIMARY, confirm: "OK" },
  success: { icon: <CircleCheck />, tone: "success", button: ButtonVariant.SUCCESS, confirm: "OK" },
  error: { icon: <CircleAlert />, tone: "danger", button: ButtonVariant.PRIMARY, confirm: "OK" },
}

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  variant?: ConfirmVariant
  title: React.ReactNode
  description?: React.ReactNode
  /** Extra content under the description (a reason field, a list of what will be affected). */
  children?: React.ReactNode
  confirmLabel?: string
  cancelLabel?: string
  onConfirm?: () => void | Promise<unknown>
  showCancel?: boolean
  confirmDisabled?: boolean
  /** A third choice, e.g. "Save as draft" beside "Discard". */
  secondaryAction?: { label: string; onClick: () => void }
  /** A destructive confirm button whatever the variant (e.g. a warning that deletes). */
  danger?: boolean
  /** Told HOW it was dismissed (Cancel / Escape / outside click), before onOpenChange(false). */
  onDismiss?: (reason: ConfirmDismissReason) => void
  /** `alert`: above every other modal — for the imperative dialog service only. */
  layer?: "modal" | "alert"
}

/**
 * `onConfirm` may return a promise: the button shows a spinner and the dialog stays open until it settles
 * (closed on success, kept open on failure so the user can retry).
 *
 * @deprecated Use `ConfirmDialog` from `@/components/common/modal/ConfirmDialog`. This one goes away once its
 * callers have moved.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  variant = "confirm",
  title,
  description,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  onConfirm,
  showCancel = true,
  confirmDisabled,
  secondaryAction,
  danger = false,
  onDismiss,
  layer = "modal",
}: ConfirmDialogProps) {
  const v = CONFIRM_VARIANTS[variant]
  const [busy, setBusy] = React.useState<boolean>(false)

  async function confirm() {
    if (!onConfirm) return onOpenChange(false)
    setBusy(true)
    try {
      await onConfirm()
      onOpenChange(false)
    } catch {
      // Stay open so the user can retry; the caller reports the failure (toast or inline message).
    } finally {
      setBusy(false)
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next, details) => {
        if (busy) return
        if (!next) onDismiss?.(CLOSE_REASONS[details.reason] ?? "cancel")
        onOpenChange(next)
      }}
    >
      <AlertDialogContent layer={layer}>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-transparent">
            <IconBox icon={v.icon} tone={v.tone} size="lg" />
          </AlertDialogMedia>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          {showCancel && <AlertDialogCancel disabled={busy}>{cancelLabel}</AlertDialogCancel>}
          {secondaryAction && (
            <Button variant={ButtonVariant.OUTLINE} disabled={busy} onClick={secondaryAction.onClick}>
              {secondaryAction.label}
            </Button>
          )}
          <Button variant={danger ? ButtonVariant.DESTRUCTIVE : v.button} loading={busy} disabled={confirmDisabled} onClick={confirm}>
            {confirmLabel ?? v.confirm}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
