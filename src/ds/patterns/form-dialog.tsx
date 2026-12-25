import * as React from "react"
import { titleCase } from "@/ds/lib/text"
import { cva, type VariantProps } from "class-variance-authority"
import type { Tone } from "@/ds/lib/tone"
import { cn } from "@/ds/lib/utils"
import { Button, onBrandCloseButtonClass } from "@/ds/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/ds/ui/dialog"
import { XIcon } from "lucide-react"
import { BrandHeader } from "./brand-header"
import { ConfirmDialog } from "./confirm-dialog"

const formDialogVariants = cva("flex max-h-[calc(100dvh-32px)] flex-col gap-0 overflow-hidden p-0", {
  variants: {
    size: {
      sm: "sm:max-w-md",
      default: "sm:max-w-xl",
      lg: "sm:max-w-3xl",
      xl: "sm:max-w-5xl",
      // Long forms with a section rail on wide screens: fields sit two or three across (AutoGrid) instead of
      // one long column. Full width on a phone, like every size.
      "2xl": "sm:max-w-7xl",
    },
  },
  defaultVariants: { size: "default" },
})

/**
 * Wizard / custom FormDialog footer layout (Fitts + Hick):
 * quiet Cancel on the left (content-sized), primary actions clustered on the right.
 * Never put Cancel and Next as bare DialogFooter children — `DialogFooter`'s `*:flex-1`
 * stretches Cancel into a huge hit target and makes the primary look secondary.
 */
export function FormDialogActions({
  onCancel,
  cancelLabel = "Cancel",
  disabled,
  children,
  className,
}: {
  onCancel: () => void
  cancelLabel?: string
  disabled?: boolean
  /** Right cluster — Back / Next / Finish (primary last). */
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <Button
        type="button"
        variant="outline"
        disabled={disabled}
        onClick={onCancel}
        className="w-full sm:w-auto"
      >
        {cancelLabel}
      </Button>
      <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:justify-end">{children}</div>
    </div>
  )
}

/**
 * The dialog shell for creating or editing a record: `BrandHeader` (the GlassHeader band), a scrolling body, and a sticky
 * Cancel / Save footer. Replaces the live kit's `GlassDialog` + `GlassHeader` + `GlassDialogActions`, and
 * `UnsavedChangesModal`: while `dirty`, every way of closing (Esc, ✕, Cancel, backdrop) asks to discard first.
 *
 * Wrap the body in your own `<form>` and give it the `formId`; the Save button submits that form, so Enter
 * works and validation runs the normal way.
 *
 * Without `formId` it is a read-only dialog with one Close button — the live `DrillDownDialog` (use `xl`).
 * With `subheader` + `footer` it is a wizard (Stepper above, Back / Next / Finish below) — the live
 * `WtWizardDialog`. Use `FormDialogActions` inside `footer` so Cancel stays secondary.
 */
export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  icon,
  size,
  children,
  formId,
  submitLabel = "Save",
  submitVariant = "default",
  cancelLabel = "Cancel",
  submitting = false,
  submitDisabled = false,
  dirty = false,
  footerStart,
  sections,
  subheader,
  footer,
  modal = true,
  finalFocus,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: React.ReactNode
  description?: React.ReactNode
  icon?: React.ReactNode
  /**
   * Kept so existing callers still compile. The band icon is always the frosted white tile;
   * colour lives in the navy gradient and the crimson rule (`BrandHeader`).
   */
  tone?: Tone | (string & {})
  children: React.ReactNode
  /** id of the <form> inside the body; the Save button submits it. Omit for a read-only dialog (no Save). */
  formId?: string
  submitLabel?: string
  /** `destructive` when saving ends something (Reject, Delete): the Button story's red CTA. */
  submitVariant?: "default" | "destructive"
  cancelLabel?: string
  submitting?: boolean
  submitDisabled?: boolean
  /** The form has unsaved changes: closing asks to discard first. */
  dirty?: boolean
  /** Left side of the footer — e.g. a "Delete" link on an edit dialog. */
  footerStart?: React.ReactNode
  /**
   * Long forms: a nav rail (wide screens) that jumps to each part. Give each part an element with the
   * matching `id`. Replaces the live `WtFormDialog` section nav.
   */
  sections?: Array<{
    id: string
    label: string
    icon?: React.ReactNode
    /** The part has validation errors: flagged in the nav so an off-screen error is not missed. */
    invalid?: boolean
  }>
  /** Under the title — a wizard's Stepper. */
  subheader?: React.ReactNode
  /**
   * Replace the Cancel / Save buttons (a wizard's Back / Next / Finish). `requestClose` is the guarded
   * close: it asks to discard while `dirty`. `null` leaves the footer out: the ✕ is then the only close button.
   */
  footer?: ((requestClose: () => void) => React.ReactNode) | null
  /**
   * `false` for a body that hosts legacy MUI pickers: their popups portal outside the dialog, which a
   * modal dialog makes unclickable and treats as an outside press. Same host settings as FullscreenWizard.
   */
  modal?: boolean
  /** Where focus goes on closing, when it is not the control that opened the dialog. */
  finalFocus?: React.ComponentProps<typeof DialogContent>["finalFocus"]
} & VariantProps<typeof formDialogVariants>) {
  const [askDiscard, setAskDiscard] = React.useState(false)

  const requestClose = React.useCallback(() => {
    if (submitting) return
    if (dirty) setAskDiscard(true)
    else onOpenChange(false)
  }, [dirty, submitting, onOpenChange])

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}
        modal={modal}
        disablePointerDismissal={!modal}
      >
        <DialogContent
          showCloseButton={false}
          className={cn(formDialogVariants({ size }))}
          finalFocus={finalFocus}
        >
          <BrandHeader
            titleAs={DialogTitle}
            title={title}
            icon={icon}
            subtitle={
              description ? (
                <DialogDescription className="line-clamp-2 text-[12.5px]! leading-snug text-white/70!">
                  {description}
                </DialogDescription>
              ) : undefined
            }
            action={
              <DialogClose
                render={
                  <Button
                    variant="tinted"
                    size="icon-sm"
                    aria-label="Close"
                    className={onBrandCloseButtonClass}
                  />
                }
              >
                <XIcon />
                <span className="sr-only">Close</span>
              </DialogClose>
            }
          />
          {subheader && <div className="border-b border-border px-6 py-3">{subheader}</div>}
          <div className="flex min-h-0 flex-1">
            {sections && sections.length > 0 && (
              <nav aria-label="Form sections" className="hidden w-52 shrink-0 overflow-y-auto border-r border-border p-3 lg:block">
                <ul className="space-y-0.5">
                  {sections.map((sec) => (
                    <li key={sec.id}>
                      <a
                        href={`#${sec.id}`}
                        data-invalid={sec.invalid || undefined}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-invalid:text-destructive [&>svg]:size-4"
                      >
                        {sec.icon}
                        {titleCase(sec.label)}
                        {/* A part with errors: a dot, red ink AND words — never colour alone. */}
                        {sec.invalid && (
                          <>
                            <span aria-hidden className="ml-auto size-2 shrink-0 rounded-full bg-destructive" />
                            <span className="sr-only"> (has errors)</span>
                          </>
                        )}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
            <div className="min-h-0 flex-1 scroll-smooth overflow-y-auto px-6 py-5">{children}</div>
          </div>
          {/*
            Override DialogFooter `*:flex-1` — equal stretch makes Cancel dominate wizards (Fitts inverted).
            One full-width child owns the row; buttons stay content-sized (full-width only on phone).
          */}
          {footer !== null && (
            <DialogFooter className="items-center border-t border-border px-6 py-4 *:flex-none">
              {footer ? (
                footer(requestClose)
              ) : (
                <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="hidden sm:block">{footerStart}</div>
                  <div className="flex w-full flex-col-reverse gap-2 sm:ml-auto sm:w-auto sm:flex-row sm:justify-end">
                    <Button
                      variant="outline"
                      disabled={submitting}
                      onClick={requestClose}
                      className="w-full sm:w-auto"
                    >
                      {formId ? cancelLabel : "Close"}
                    </Button>
                    {formId && (
                      <Button
                        type="submit"
                        form={formId}
                        variant={submitVariant}
                        loading={submitting}
                        disabled={submitDisabled}
                        className="w-full sm:min-w-28 sm:w-auto"
                      >
                        {submitLabel}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={askDiscard}
        onOpenChange={setAskDiscard}
        variant="discard"
        title="Discard unsaved changes?"
        description="What you've entered in this form will be lost."
        cancelLabel="Keep editing"
        onConfirm={() => onOpenChange(false)}
      />
    </>
  )
}
