import React, { useEffect, useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { Building2, CircleAlert } from "lucide-react";

import { FormDialog } from "@/ds/patterns/form-dialog";
import { ColorPicker } from "@/ds/patterns/pickers";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/ds/ui/field";
import { Input } from "@/ds/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ds/ui/select";

import {
  createCompanyType,
  updateCompanyType,
  createContactRoleType,
  updateContactRoleType,
  createRatingFactor,
  updateRatingFactor,
  createContactStatus,
  updateContactStatus,
  createCompanyService,
  updateCompanyService,
  getAllCompanyTypes,
} from "@services/companies";
import { sortOptionsAlphabetically } from "@utils/sortUtils";
import { EVENT_KEYS } from "@constants/eventKeys";
import eventBus from "@utils/EventBus";
import { apiErrorMessage } from '@utils/apiError';

export interface ConfigItem {
  id?: string;
  name: string;
  color: string;
  isActive: boolean;
  parentTypeId?: string | null;
  companyTypeId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

interface ConfigFormProps {
  show: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialData?: ConfigItem | null;
  isEditing?: boolean;
  type: "company-type" | "contact-role-type" | "rating-factor" | "contact-status" | "company-services";
  title: string;
  companyId?: string;
  /** Prefer passing the list the page already loaded so the parent/service picker is filled on first open. */
  companyTypes?: any[];
}

const FORM_ID = "company-config-form";
const NONE_VALUE = "__none__";

const CompanyConfigForm: React.FC<ConfigFormProps> = ({
  show,
  onClose,
  onSuccess,
  initialData,
  isEditing = false,
  type,
  title,
  companyTypes: companyTypesProp,
}) => {
  const validationSchema = Yup.object().shape({
    name: Yup.string().required("Name is required"),
    color: Yup.string().required("Color is required"),
    isActive: Yup.boolean().required(),
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchedCompanyTypes, setFetchedCompanyTypes] = useState<any[]>([]);
  const companyTypes = companyTypesProp || fetchedCompanyTypes;

  useEffect(() => {
    if (!companyTypesProp && show && (type === "company-type" || type === "company-services")) {
      getAllCompanyTypes()
        .then((res: any) => setFetchedCompanyTypes(res?.companyTypes || []))
        .catch(() => setFetchedCompanyTypes([]));
    }
  }, [show, type, companyTypesProp]);

  const parentTypeOptions = sortOptionsAlphabetically(
    companyTypes
      .filter((t) => !t.parentTypeId && t.id !== initialData?.id)
      .map((t) => ({ value: t.id, label: t.name })),
  );

  const editingTypeHasChildren =
    type === "company-type" &&
    !!initialData?.id &&
    companyTypes.some((t) => t.parentTypeId === initialData.id);

  const serviceTypeOptions = sortOptionsAlphabetically(
    companyTypes.map((t) => ({ value: t.id, label: t.name })),
  );

  const initialValues = {
    name: initialData?.name || "",
    color: initialData?.color || "#1E3A8A",
    isActive: initialData?.isActive ?? true,
    parentTypeId: initialData?.parentTypeId || "",
    companyTypeId: initialData?.companyTypeId || "",
  };

  const handleSubmit = async (values: typeof initialValues) => {
    setError(null);
    setIsSubmitting(true);
    try {
      const { parentTypeId, companyTypeId, ...rest } = values;
      const payload: any =
        type === "company-type"
          ? { ...rest, parentTypeId: parentTypeId || null }
          : type === "company-services"
            ? { ...rest, companyTypeId: companyTypeId || null }
            : rest;

      if (isEditing && initialData?.id) {
        const updateFn =
          type === "company-type"
            ? updateCompanyType
            : type === "contact-role-type"
              ? updateContactRoleType
              : type === "contact-status"
                ? updateContactStatus
                : type === "company-services"
                  ? (id: string, p: any) => updateCompanyService(id, p)
                  : updateRatingFactor;
        await updateFn(initialData.id, payload);
      } else {
        const createFn =
          type === "company-type"
            ? createCompanyType
            : type === "contact-role-type"
              ? createContactRoleType
              : type === "contact-status"
                ? createContactStatus
                : type === "company-services"
                  ? createCompanyService
                  : createRatingFactor;
        await createFn(payload);
      }

      const eventKey =
        type === "company-type"
          ? EVENT_KEYS.companyTypeCreated
          : type === "contact-role-type"
            ? EVENT_KEYS.contactRoleTypeCreated
            : type === "contact-status"
              ? EVENT_KEYS.contactStatusCreated
              : type === "company-services"
                ? EVENT_KEYS.companyServiceCreated
                : EVENT_KEYS.ratingFactorCreated;

      eventBus.emit(eventKey, { id: isEditing ? "updated" : "created" });
      onSuccess?.();
      onClose();
    } catch (err: any) {
      const action = isEditing ? "update" : "create";
      setError(apiErrorMessage(err, `Failed to ${action} ${title.toLowerCase()}`));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!show) return null;

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={validationSchema}
      onSubmit={handleSubmit}
      enableReinitialize
    >
      {(fk) => {
        const nameError =
          fk.touched.name || fk.submitCount > 0
            ? (fk.errors.name as string | undefined)
            : undefined;

        const parentItems = [
          { value: NONE_VALUE, label: "None — top-level type" },
          ...parentTypeOptions,
        ];
        const serviceItems = [
          { value: NONE_VALUE, label: "Unassigned — no service" },
          ...serviceTypeOptions,
        ];

        return (
          <FormDialog
            open={show}
            onOpenChange={(open) => {
              if (!open) onClose();
            }}
            title={`${isEditing ? "Edit" : "New"} ${title}`}
            description="Shared label and colour used in lists, filters, and charts"
            icon={<Building2 aria-hidden />}
            size="sm"
            formId={FORM_ID}
            submitLabel={isSubmitting ? "Saving…" : isEditing ? "Update" : "Save"}
            submitting={isSubmitting}
            hasUnsavedChanges={fk.dirty}
          >
            <Form id={FORM_ID} noValidate className="space-y-4">
              {error ? (
                <Alert variant="danger">
                  <CircleAlert aria-hidden />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

              <FieldGroup>
                <Field data-invalid={nameError ? true : undefined}>
                  <FieldLabel htmlFor="company-config-name">
                    {title} <span className="text-destructive">*</span>
                  </FieldLabel>
                  <Input
                    id="company-config-name"
                    name="name"
                    required
                    autoFocus
                    placeholder={`Enter ${title}`}
                    disabled={isSubmitting}
                    value={fk.values.name}
                    onChange={fk.handleChange}
                    onBlur={fk.handleBlur}
                    aria-invalid={nameError ? true : undefined}
                    aria-describedby={nameError ? "company-config-name-error" : undefined}
                  />
                  {nameError ? (
                    <FieldError id="company-config-name-error">{nameError}</FieldError>
                  ) : null}
                </Field>

                <Field>
                  <ColorPicker
                    label={`Choose ${title} Color`}
                    value={fk.values.color}
                    onChange={(next) => fk.setFieldValue("color", next, true)}
                  />
                </Field>

                {type === "company-type" ? (
                  <Field>
                    <FieldLabel id="company-config-parent-label">Parent Type</FieldLabel>
                    <Select
                      items={parentItems}
                      value={fk.values.parentTypeId || NONE_VALUE}
                      onValueChange={(next) => {
                        if (next == null) return;
                        fk.setFieldValue("parentTypeId", next === NONE_VALUE ? "" : next);
                      }}
                      disabled={editingTypeHasChildren || isSubmitting}
                    >
                      <SelectTrigger
                        className="w-full"
                        aria-labelledby="company-config-parent-label"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {parentItems.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldDescription>
                      {editingTypeHasChildren
                        ? "This type already has sub-types, so it can't be moved under another type (keeps the hierarchy one level deep)."
                        : "Leave as none for a main type. Sub-types group under their parent in the chart."}
                    </FieldDescription>
                  </Field>
                ) : null}

                {type === "company-services" ? (
                  <Field>
                    <FieldLabel id="company-config-service-label">Service</FieldLabel>
                    <Select
                      items={serviceItems}
                      value={fk.values.companyTypeId || NONE_VALUE}
                      onValueChange={(next) => {
                        if (next == null) return;
                        fk.setFieldValue("companyTypeId", next === NONE_VALUE ? "" : next);
                      }}
                      disabled={isSubmitting}
                    >
                      <SelectTrigger
                        className="w-full"
                        aria-labelledby="company-config-service-label"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {serviceItems.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldDescription>
                      Files this sub-service under a Service. Leave unassigned to keep it under
                      “Unassigned”.
                    </FieldDescription>
                  </Field>
                ) : null}
              </FieldGroup>
            </Form>
          </FormDialog>
        );
      }}
    </Formik>
  );
};

export default CompanyConfigForm;
