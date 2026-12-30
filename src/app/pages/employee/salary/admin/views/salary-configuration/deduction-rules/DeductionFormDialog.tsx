import { useEffect, useId, useState, type ReactNode } from "react";
import { Form, Formik, type FormikValues } from "formik";
import type { AnyObjectSchema } from "yup";

import { FormDialog } from "@/ds/patterns/form-dialog";

interface DeductionFormDialogProps<T extends FormikValues> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  icon: ReactNode;
  size?: "default" | "lg" | "xl";
  initialValues: T;
  validationSchema: AnyObjectSchema;
  saving: boolean;
  onSubmit: (values: T) => void;
  children: ReactNode;
}

/**
 * The Formik form inside a kit Form Dialog, shared by the deduction settings. Each opening starts from
 * the saved values, so a cancelled edit never reappears the next time.
 */
export default function DeductionFormDialog<T extends FormikValues>({
  open,
  onOpenChange,
  title,
  description,
  icon,
  size,
  initialValues,
  validationSchema,
  saving,
  onSubmit,
  children,
}: DeductionFormDialogProps<T>) {
  const formId = useId();
  const [session, setSession] = useState<number>(0);

  useEffect(() => {
    if (open) setSession((current) => current + 1);
  }, [open]);

  return (
    <Formik<T>
      key={session}
      initialValues={initialValues}
      validationSchema={validationSchema}
      onSubmit={onSubmit}
    >
      {({ dirty }) => (
        <FormDialog
          open={open}
          onOpenChange={onOpenChange}
          title={title}
          description={description}
          icon={icon}
          size={size}
          formId={formId}
          submitLabel="Save"
          submitting={saving}
          hasUnsavedChanges={dirty}
        >
          <Form id={formId} noValidate className="flex flex-col gap-5">
            {children}
          </Form>
        </FormDialog>
      )}
    </Formik>
  );
}
