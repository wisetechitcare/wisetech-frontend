import * as React from "react";

import { ConfirmDialog } from "@/components/common/modal/ConfirmDialog";
import Button from "@/components/common/button/Button";
import { Modal, ModalSize } from "./modal";

import { ButtonVariant } from "@/components/common/button/button-variants";

const MODAL_SIZES = {
  sm: ModalSize.SM,
  default: ModalSize.MD,
  lg: ModalSize.LG,
  xl: ModalSize.XL,
  "2xl": ModalSize.XXL,
};

interface FormDialogActionsProps {
  onCancel: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}

export function FormDialogActions({
  onCancel,
  disabled,
  children,
}: FormDialogActionsProps) {
  return (
    <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
      <Button
        type="button"
        variant={ButtonVariant.OUTLINE}
        disabled={disabled}
        onClick={onCancel}
        className="w-full sm:w-auto"
      >
        Cancel
      </Button>
      <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:justify-end">
        {children}
      </div>
    </div>
  );
}

interface FormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  size?: keyof typeof MODAL_SIZES;
  children: React.ReactNode;
  formId?: string;
  submitLabel?: string;
  submitVariant?: "default" | "destructive";
  submitting?: boolean;
  submitDisabled?: boolean;
  hasUnsavedChanges?: boolean;
  subheader?: React.ReactNode;
  footerStart?: React.ReactNode;
  footer?: (requestClose: () => void) => React.ReactNode;
  modal?: boolean;
}

export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  icon,
  size = "default",
  children,
  formId,
  submitLabel = "Save",
  submitVariant = "default",
  submitting = false,
  submitDisabled = false,
  hasUnsavedChanges = false,
  subheader,
  footerStart,
  footer,
  modal = true,
}: FormDialogProps) {
  const [askDiscard, setAskDiscard] = React.useState<boolean>(false);

  const requestClose = () => {
    if (submitting) return;
    if (hasUnsavedChanges) setAskDiscard(true);
    else onOpenChange(false);
  };

  const renderFooter = () => {
    if (footer)
      return (
        <div className="flex w-full items-center gap-3 *:min-w-0 *:flex-none">
          {footer(requestClose)}
        </div>
      );
    if (!formId) return null;
    return (
      <>
        {footerStart && (
          <div className="hidden sm:mr-auto sm:block sm:flex-none">
            {footerStart}
          </div>
        )}
        <Button
          variant={ButtonVariant.OUTLINE}
          disabled={submitting}
          onClick={requestClose}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          form={formId}
          variant={
            submitVariant === "destructive"
              ? ButtonVariant.DESTRUCTIVE
              : ButtonVariant.PRIMARY
          }
          loading={submitting}
          disabled={submitDisabled}
        >
          {submitLabel}
        </Button>
      </>
    );
  };

  return (
    <>
      <Modal
        open={open}
        onClose={requestClose}
        closeDisabled={submitting}
        title={title ?? ""}
        description={description}
        icon={icon}
        subheader={subheader}
        size={MODAL_SIZES[size]}
        footer={renderFooter()}
        modal={modal}
      >
        {children}
      </Modal>
      <ConfirmDialog
        open={askDiscard}
        variant="discard"
        message="What you've entered in this form will be lost."
        onClose={() => setAskDiscard(false)}
        onConfirm={() => {
          setAskDiscard(false);
          onOpenChange(false);
        }}
      />
    </>
  );
}
