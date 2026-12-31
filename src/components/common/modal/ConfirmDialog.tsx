import { useId, type ReactNode } from "react";
import { CircleCheck, CircleX, TriangleAlert } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import * as z from "zod";

import Button from "@/components/common/button/Button";
import TextArea from "@/components/form/text-area/TextArea";
import {
  CONFIRM_VARIANTS,
  ConfirmDialogKind,
  type ConfirmDismissReason,
  type ConfirmVariant,
  type ConfirmVariantDefaults,
} from "@/ds/patterns/confirm-dialog";
import { IconBox } from "@/ds/patterns/icon-box";
import { Modal, ModalSize } from "@/ds/patterns/modal";
import { DialogDescription, DialogTitle } from "@/ds/ui/dialog";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";
import { Spinner } from "@/ds/ui/spinner";

import { ButtonVariant } from "@/components/common/button/button-variants";

export { ConfirmDialogKind };
export type ConfirmDialogVariant = ConfirmVariant;
export type ConfirmDialogDismissReason = ConfirmDismissReason;

interface VariantOverrides extends Partial<ConfirmVariantDefaults> {
  title: string;
  cancel?: string;
}

const VARIANT_OVERRIDES: Record<ConfirmDialogVariant, VariantOverrides> = {
  confirm: { title: "Confirm", icon: <CircleCheck /> },
  delete: { title: "Confirm Deletion" },
  discard: {
    title: "Discard unsaved changes?",
    icon: <TriangleAlert />,
    confirm: "Discard",
    cancel: "Keep editing",
  },
  success: { title: "Done" },
  error: {
    title: "That Didn't Work",
    icon: <CircleX />,
    button: ButtonVariant.DESTRUCTIVE,
    confirm: "Close",
  },
  info: { title: "Notice" },
  warning: { title: "Warning", confirm: "OK" },
};

const REASON_MAX_LENGTH = 250;

const reasonSchema = z
  .string()
  .trim()
  .min(1, "Enter a reason.")
  .max(
    REASON_MAX_LENGTH,
    `Keep the reason within ${REASON_MAX_LENGTH} characters.`,
  );

interface ReasonFormProps {
  id: string;
  disabled: boolean;
  onSubmit: (reason: string) => void;
}

function ReasonForm({ id, disabled, onSubmit }: ReasonFormProps) {
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { reason: "" } });
  const { length } = useWatch({ control, name: "reason" });
  const submit = handleSubmit(({ reason }) =>
    onSubmit(reasonSchema.parse(reason)),
  );

  return (
    <form
      id={id}
      noValidate
      className="w-full text-left"
      onSubmit={(event) => {
        // React passes a portal's submit on to a form around the dialog.
        event.stopPropagation();
        void submit(event);
      }}
    >
      <TextArea
        {...register("reason", {
          validate: (reason) =>
            reasonSchema.safeParse(reason).error?.issues[0].message,
        })}
        id={`${id}-reason`}
        label="Reason"
        placeholder="Enter the reason"
        hint={`${length}/${REASON_MAX_LENGTH} characters`}
        error={errors.reason}
        required
        maxLength={REASON_MAX_LENGTH}
        disabled={disabled}
        className="max-h-32"
      />
    </form>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  /** Gets the typed reason with `requireReason`, otherwise an empty string. */
  onConfirm: (reason: string) => void;
  /** `confirm` = the default CTA; `delete` = danger CTA + trash media. */
  variant?: ConfirmDialogVariant;
  /** Overrides variant default title. */
  title?: string;
  /** Main body copy. */
  message: string;
  /** A registry icon name, or a custom node. Defaults from variant. */
  icon?: string | ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  /** Shown on the confirm CTA while `loading` is true. */
  loadingLabel?: string;
  confirmDisabled?: boolean;
  /** Extra content under the message (lists, hints). For a reason use `requireReason`. */
  children?: ReactNode;
  /** Asks for a reason (up to 250 characters) before confirming. */
  requireReason?: boolean;
  /**
   * Rich body rendered in place of `message` (sanitised HTML from the dialog service, or any
   * node). `message` is ignored when this is set.
   */
  messageNode?: ReactNode;
  /** `false` = a single acknowledge button (notices). Default true. */
  showCancel?: boolean;
  /** A third, outlined action between Cancel and Confirm (e.g. "Update Only"). */
  secondaryAction?: { label: string; onClick: () => void };
  /**
   * Told HOW the dialog was dismissed. When set it is called INSTEAD of `onClose` for the
   * Cancel button, the corner X, a backdrop click and Escape.
   */
  onDismiss?: (reason: ConfirmDialogDismissReason) => void;
  /** Stacking override — the dialog service lifts itself above already-open modals. */
  zIndex?: number;
}

/**
 * Small alert-style dialog (icon, title, message, equal buttons) on the design system's Modal.
 *
 * @example
 * <ConfirmDialog
 *   open={open}
 *   variant="delete"
 *   message={`Delete “${name}”?`}
 *   onClose={() => setOpen(false)}
 *   onConfirm={doDelete}
 * />
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  variant = "confirm",
  title,
  message,
  icon,
  confirmLabel,
  cancelLabel,
  loading = false,
  loadingLabel = "Please wait…",
  confirmDisabled = false,
  children,
  requireReason = false,
  messageNode,
  showCancel = true,
  secondaryAction,
  onDismiss,
  zIndex,
}: ConfirmDialogProps) {
  const reasonFormId = useId();
  const defaults = {
    cancel: "Cancel",
    ...CONFIRM_VARIANTS[variant],
    ...VARIANT_OVERRIDES[variant],
  };
  const dismiss = (reason: ConfirmDialogDismissReason) => {
    if (onDismiss) onDismiss(reason);
    else onClose();
  };

  const media =
    typeof icon === "string" ? (
      <DynamicIcon name={icon} className="size-6" aria-hidden />
    ) : (
      (icon ?? defaults.icon)
    );

  return (
    <Modal
      open={open}
      onClose={dismiss}
      closeDisabled={loading}
      size={ModalSize.SM}
      zIndex={zIndex}
      footer={
        <>
          {showCancel && (
            <Button
              variant={ButtonVariant.OUTLINE}
              onClick={() => dismiss("cancel")}
              disabled={loading}
            >
              {cancelLabel ?? defaults.cancel}
            </Button>
          )}
          {secondaryAction && (
            <Button
              variant={ButtonVariant.INVERTED}
              onClick={secondaryAction.onClick}
              disabled={loading}
            >
              {secondaryAction.label}
            </Button>
          )}
          <Button
            variant={defaults.button}
            type={requireReason ? "submit" : "button"}
            form={requireReason ? reasonFormId : undefined}
            onClick={requireReason ? undefined : () => onConfirm("")}
            startIcon={loading && <Spinner aria-hidden />}
            disabled={loading || confirmDisabled}
          >
            {loading ? loadingLabel : (confirmLabel ?? defaults.confirm)}
          </Button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <IconBox icon={media} tone={defaults.tone} size="xl" />
        <div className="space-y-1.5 px-2">
          <DialogTitle className="text-2xl leading-8 font-bold tracking-normal normal-case">
            <span>{title ?? defaults.title}</span>
          </DialogTitle>
          <DialogDescription
            render={messageNode ? <div /> : undefined}
            className="text-base wrap-anywhere"
          >
            {messageNode ?? message}
          </DialogDescription>
        </div>
        {children && <div className="w-full text-left">{children}</div>}
        {requireReason && (
          <ReasonForm
            id={reasonFormId}
            disabled={loading}
            onSubmit={onConfirm}
          />
        )}
      </div>
    </Modal>
  );
}

export default ConfirmDialog;
