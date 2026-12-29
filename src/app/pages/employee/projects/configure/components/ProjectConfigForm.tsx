import React, { useEffect, useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { CircleAlert, FolderKanban } from "lucide-react";

import { FormDialog } from "@/ds/patterns/form-dialog";
import { ColorPicker } from "@/ds/patterns/pickers";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import { Checkbox } from "@/ds/ui/checkbox";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/ds/ui/field";
import { Input } from "@/ds/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ds/ui/select";
import { toast } from "@/ds/ui/sonner";
import { confirmDialog } from "@app/modules/common/components/ui";
import {
  createProjectCategory,
  updateProjectCategory,
  createProjectSubcategory,
  updateProjectSubcategory,
  getAllProjectCategories,
  createProjectService,
  updateProjectService,
  createProjectStatus,
  updateProjectStatus,
  createStakeholder,
  updateStakeholderService,
} from "@services/projects";
import { EVENT_KEYS } from "@constants/eventKeys";
import eventBus from "@utils/EventBus";
import { ConfigItem, ProjectCategory } from "@models/clientProject";
import { apiErrorMessage } from '@utils/apiError';

interface ConfigFormProps {
  show: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialData?: ConfigItem | null;
  isEditing?: boolean;
  type: "category" | "subcategory" | "service" | "status" | "stakeholder";
  title: string;
  /** Status create only — append at end of the configured flow. */
  defaultSortOrder?: number;
}

const FORM_ID = "project-config-form";

const validationSchema = (type: string) => {
  const baseSchema = {
    name: Yup.string().required("Name is required"),
    color: Yup.string().required("Color is required"),
    isDefault: Yup.boolean().optional(),
    isActive: Yup.boolean().required(),
  };

  if (type === "subcategory") {
    return Yup.object().shape({
      ...baseSchema,
      categoryId: Yup.string().required("Category is required"),
    });
  }

  return Yup.object().shape(baseSchema);
};

const ProjectConfigForm: React.FC<ConfigFormProps> = ({
  show,
  onClose,
  onSuccess,
  initialData,
  isEditing = false,
  type,
  title,
  defaultSortOrder,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<ProjectCategory[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);

  const needsCategory = type === "subcategory";

  useEffect(() => {
    if (show && needsCategory) {
      void fetchCategories();
    }
  }, [show, needsCategory]);

  const fetchCategories = async () => {
    try {
      setLoadingCategories(true);
      const response = await getAllProjectCategories();
      if (response?.projectCategories) {
        setCategories(response.projectCategories);
      }
    } catch {
      setError("Failed to load categories");
    } finally {
      setLoadingCategories(false);
    }
  };

  const initialValues = {
    name: initialData?.name || "",
    color: initialData?.color || "#1E3A8A",
    isActive: initialData?.isActive ?? true,
    categoryId: initialData?.categoryId || "",
    ...(type === "status" && { isDefault: (initialData as any)?.isDefault ?? false }),
  };

  type ApiFunction = ((id: string, payload: any) => Promise<any>) | ((payload: any) => Promise<any>);

  const getApiFunction = (formType: string, editing: boolean): ApiFunction => {
    if (editing) {
      switch (formType) {
        case "category": return updateProjectCategory;
        case "subcategory": return updateProjectSubcategory;
        case "service": return updateProjectService;
        case "status": return updateProjectStatus;
        case "stakeholder": return updateStakeholderService;
        default: throw new Error(`Unknown type: ${formType}`);
      }
    }
    switch (formType) {
      case "category": return createProjectCategory;
      case "subcategory": return createProjectSubcategory;
      case "service": return createProjectService;
      case "status": return createProjectStatus;
      case "stakeholder": return createStakeholder;
      default: throw new Error(`Unknown type: ${formType}`);
    }
  };

  const getEventKey = (formType: string) => {
    switch (formType) {
      case "category": return EVENT_KEYS.projectCategoryCreated;
      case "subcategory": return EVENT_KEYS.projectSubcategoryCreated;
      case "service": return EVENT_KEYS.projectServiceCreated;
      case "status": return EVENT_KEYS.projectStatusCreated;
      case "stakeholder": return EVENT_KEYS.stakeholderCreated;
      default: throw new Error(`Unknown type: ${formType}`);
    }
  };

  const handleSubmit = async (values: typeof initialValues) => {
    setError(null);

    if (type === "status" && "isDefault" in values && (values as any).isDefault) {
      const confirmed = await confirmDialog({
        icon: "warning",
        title: "Set as Default Status?",
        text: "There can be only 1 default status. If any previous status is set as default, it will be overwritten and this status will be set as default.",
        confirmText: "Yes, Set as Default",
        cancelText: "Cancel",
      });
      if (!confirmed) return;
    }

    setIsSubmitting(true);

    try {
      const apiFunction = getApiFunction(type, isEditing);
      const payload = {
        name: values.name,
        color: values.color,
        isActive: values.isActive,
        ...(type === "subcategory" && values.categoryId ? { categoryId: values.categoryId } : {}),
        ...(type === "status" && "isDefault" in values ? { isDefault: (values as any).isDefault } : {}),
        ...(type === "status" && !isEditing && typeof defaultSortOrder === "number"
          ? { sortOrder: defaultSortOrder }
          : {}),
      };

      if (isEditing && initialData?.id) {
        await (apiFunction as (id: string, payload: any) => Promise<any>)(initialData.id, payload);
        toast.success(`${title} updated`);
      } else {
        await (apiFunction as (payload: any) => Promise<any>)(payload);
        toast.success(`${title} created`);
      }

      eventBus.emit(getEventKey(type), { id: isEditing ? "updated" : "created" });
      onSuccess?.();
      onClose();
    } catch (err: any) {
      const action = isEditing ? "update" : "create";
      setError(apiErrorMessage(err, `Failed to ${action} ${title.toLowerCase()}`));
    } finally {
      setIsSubmitting(false);
    }
  };

  const fieldLabel = (() => {
    switch (type) {
      case "category": return "Category Name";
      case "subcategory": return "Subcategory Name";
      case "service": return "Service Name";
      case "status": return "Status Name";
      case "stakeholder": return "Stakeholder Service Name";
      default: return "Name";
    }
  })();

  const fieldPlaceholder = (() => {
    switch (type) {
      case "category": return "Enter category name";
      case "subcategory": return "Enter subcategory name";
      case "service": return "Enter service name";
      case "status": return "Enter status name";
      case "stakeholder": return "Enter stakeholder service name";
      default: return "Enter name";
    }
  })();

  const categoryItems = categories
    .filter((cat) => cat.isActive)
    .map((category) => ({ value: category.id, label: category.name }));

  if (!show) return null;

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={validationSchema(type)}
      onSubmit={handleSubmit}
      enableReinitialize
    >
      {(fk) => {
        const nameError =
          fk.touched.name || fk.submitCount > 0
            ? (fk.errors.name as string | undefined)
            : undefined;
        const categoryError =
          fk.touched.categoryId || fk.submitCount > 0
            ? (fk.errors.categoryId as string | undefined)
            : undefined;
        const isDefaultLocked = Boolean((initialData as any)?.isDefault);

        return (
          <FormDialog
            open={show}
            onOpenChange={(open) => {
              if (!open) onClose();
            }}
            title={`${isEditing ? "Edit" : "New"} ${title}`}
            description="Shared label and colour used across project configuration"
            icon={<FolderKanban aria-hidden />}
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
                {needsCategory ? (
                  <Field data-invalid={categoryError ? true : undefined}>
                    <FieldLabel id="project-config-category-label">
                      Select Category <span className="text-destructive">*</span>
                    </FieldLabel>
                    {loadingCategories ? (
                      <p className="text-sm text-muted-foreground">Loading categories…</p>
                    ) : (
                      <Select
                        items={categoryItems}
                        value={fk.values.categoryId || undefined}
                        onValueChange={(next) => {
                          if (next) fk.setFieldValue("categoryId", next);
                        }}
                        disabled={isSubmitting}
                      >
                        <SelectTrigger
                          className="w-full"
                          aria-labelledby="project-config-category-label"
                          aria-invalid={categoryError ? true : undefined}
                        >
                          <SelectValue placeholder="Select a category" />
                        </SelectTrigger>
                        <SelectContent>
                          {categoryItems.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    {categoryError ? <FieldError>{categoryError}</FieldError> : null}
                  </Field>
                ) : null}

                <Field data-invalid={nameError ? true : undefined}>
                  <FieldLabel htmlFor="project-config-name">
                    {fieldLabel} <span className="text-destructive">*</span>
                  </FieldLabel>
                  <Input
                    id="project-config-name"
                    name="name"
                    required
                    autoFocus={!needsCategory}
                    placeholder={fieldPlaceholder}
                    disabled={isSubmitting}
                    value={fk.values.name}
                    onChange={fk.handleChange}
                    onBlur={fk.handleBlur}
                    aria-invalid={nameError ? true : undefined}
                    aria-describedby={nameError ? "project-config-name-error" : undefined}
                  />
                  {nameError ? (
                    <FieldError id="project-config-name-error">{nameError}</FieldError>
                  ) : null}
                </Field>

                {type === "status" ? (
                  <Field orientation="horizontal">
                    <Checkbox
                      id="project-config-is-default"
                      checked={Boolean((fk.values as any).isDefault)}
                      disabled={isDefaultLocked || isSubmitting}
                      title={
                        isDefaultLocked
                          ? "This is the default. To change it, set another one as the default instead."
                          : undefined
                      }
                      onCheckedChange={(checked) =>
                        fk.setFieldValue("isDefault", checked === true)
                      }
                    />
                    <FieldLabel htmlFor="project-config-is-default" className="font-normal">
                      Set as Default Status
                    </FieldLabel>
                  </Field>
                ) : null}

                <Field>
                  <ColorPicker
                    label="Choose Color"
                    value={fk.values.color}
                    onChange={(next) => fk.setFieldValue("color", next, true)}
                  />
                </Field>
              </FieldGroup>
            </Form>
          </FormDialog>
        );
      }}
    </Formik>
  );
};

export default ProjectConfigForm;
