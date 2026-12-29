import React, { useEffect, useMemo, useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { CircleAlert, ListTodo, X } from "lucide-react";

import { FormDialog } from "@/ds/patterns/form-dialog";
import { ColorPicker } from "@/ds/patterns/pickers";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import { Button } from "@/ds/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/ds/ui/field";
import { Input } from "@/ds/ui/input";
import { Switch } from "@/ds/ui/switch";
import { toast } from "@/ds/ui/sonner";
import HierarchicalTaskSelect, {
  buildTaskOptions,
} from "@app/pages/employee/tasks/components/HierarchicalTaskSelect";
import {
  PATH_SEPARATOR,
  getPresetPath,
  getPresetSubtreeIds,
} from "@utils/presetTaskHierarchy";
import {
  createTasksStatus,
  updateTasksStatus,
  createPriority,
  updatePriority,
  createPresetTask,
  updatePresetTask,
  getAllPersetTasks,
  createTaskStage,
  updateTaskStage,
} from "@services/tasks";
import { EVENT_KEYS } from "@constants/eventKeys";
import eventBus from "@utils/EventBus";
import { ConfigItem } from "@models/clientProject";
import { useInvalidateTasks } from "@app/pages/employee/tasks/useTaskQueries";
import {
  CategoryLike,
  SubCategoryLike,
  buildCategoryNodes,
  nodeIdFromScope,
  scopeFromNodeId,
} from "@utils/categoryScope";
import StatusGlyph, {
  STATUS_ICONS,
  STATUS_ICON_LABELS,
} from "@app/pages/employee/tasks/components/StatusGlyph";
import { cn } from "@/ds/lib/utils";
import { apiErrorMessage } from '@utils/apiError';

interface ConfigFormProps {
  show: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  /** Create only: the row the server returned — lets a caller select what was just added. */
  onCreated?: (created: { id: string; name: string }) => void;
  initialData?: ConfigItem | null;
  isEditing?: boolean;
  type: "taskStatus" | "taskPriority" | "presetTask" | "stage";
  title: string;
  presetTasks?: ConfigItem[];
  categories?: CategoryLike[];
  subCategories?: SubCategoryLike[];
  scope?: "PROJECT" | "GENERAL";
}

const FORM_ID = "task-config-form";

const validationSchema = (type: string) => {
  const baseSchema = {
    name: Yup.string().required("Name is required"),
    color: type === "presetTask" ? Yup.string() : Yup.string().required("Color is required"),
    isActive: Yup.boolean().required(),
  };

  if (type === "stage") {
    return Yup.object().shape({
      ...baseSchema,
      presetTaskIds: Yup.array().of(Yup.string()),
      scopeNodeId: Yup.string().required("Project category is required"),
    });
  }

  return Yup.object().shape(baseSchema);
};

const TaskConfigForm: React.FC<ConfigFormProps> = ({
  show,
  onClose,
  onSuccess,
  onCreated,
  initialData,
  isEditing = false,
  type,
  title,
  presetTasks: presetTasksProp,
  categories = [],
  subCategories = [],
  scope = "PROJECT",
}) => {
  const invalidateTasks = useInvalidateTasks();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchedPresetTasks, setFetchedPresetTasks] = useState<ConfigItem[]>([]);
  const presetTasks = presetTasksProp || fetchedPresetTasks;

  useEffect(() => {
    if (!presetTasksProp && show && (type === "presetTask" || type === "stage")) {
      getAllPersetTasks(type === "presetTask" ? scope : "PROJECT")
        .then((res: any) => setFetchedPresetTasks(res?.presetTaskStatuses || []))
        .catch(() => setFetchedPresetTasks([]));
    }
  }, [show, type, presetTasksProp, scope]);

  const parentTaskOptions = useMemo(() => {
    const nodes = presetTasks.filter((t) => !!t.id) as {
      id: string;
      name: string;
      parentId?: string | null;
    }[];
    if (type === "stage") return buildTaskOptions(nodes);
    return buildTaskOptions(nodes, getPresetSubtreeIds(nodes, initialData?.id));
  }, [presetTasks, initialData?.id, type]);

  const categoryOptions = useMemo(
    () => buildTaskOptions(buildCategoryNodes(categories, subCategories)),
    [categories, subCategories],
  );

  const scopeLabel = (nodeId: string): string => {
    const nodes = buildCategoryNodes(categories, subCategories);
    return getPresetPath(nodes, nodeId).join(PATH_SEPARATOR);
  };

  const parentPathFor = (parentId?: string) =>
    parentId
      ? getPresetPath(
          presetTasks as { id: string; name: string; parentId?: string | null }[],
          parentId,
        )
      : [];

  const initialValues = {
    name: initialData?.name || "",
    color: initialData?.color || "#1E3A8A",
    isActive: initialData?.isActive ?? true,
    isFinal: initialData?.isFinal ?? false,
    icon: initialData?.icon ?? "",
    categoryId: initialData?.categoryId || "",
    parentId: initialData?.parentId || "",
    presetTaskIds:
      initialData?.presetTaskIds ||
      ((initialData?.tasks
        ?.map((t) => t.presetTaskId ?? t.presetTask?.id)
        .filter(Boolean) as string[]) ??
        []),
    taskPicker: "",
    scopeNodeId: nodeIdFromScope({
      categoryId: initialData?.categoryId,
      subCategoryId: initialData?.subCategoryId ?? null,
    }),
  };

  type ApiFunction = ((id: string, payload: any) => Promise<any>) | ((payload: any) => Promise<any>);

  const getApiFunction = (formType: string, editing: boolean): ApiFunction => {
    if (editing) {
      switch (formType) {
        case "taskStatus": return updateTasksStatus;
        case "taskPriority": return updatePriority;
        case "presetTask": return updatePresetTask;
        case "stage": return updateTaskStage;
        default: throw new Error(`Unknown type: ${formType}`);
      }
    }
    switch (formType) {
      case "taskStatus": return createTasksStatus;
      case "taskPriority": return createPriority;
      case "presetTask": return createPresetTask;
      case "stage": return createTaskStage;
      default: throw new Error(`Unknown type: ${formType}`);
    }
  };

  const getEventKey = (formType: string) => {
    switch (formType) {
      case "taskStatus": return EVENT_KEYS.taskPriorityCreated;
      case "taskPriority": return EVENT_KEYS.taskStatusCreated;
      case "presetTask": return EVENT_KEYS.presetTaskCreated;
      case "stage": return EVENT_KEYS.taskStageCreated;
      default: throw new Error(`Unknown type: ${formType}`);
    }
  };

  const handleSubmit = async (values: typeof initialValues) => {
    setError(null);
    setIsSubmitting(true);

    try {
      const apiFunction = getApiFunction(type, isEditing);
      const payload: any = {
        name: values.name,
        isActive: values.isActive,
      };
      if (type === "taskStatus") {
        payload.isFinal = values.isFinal;
        payload.icon = values.icon || null;
      }
      if (type !== "presetTask") {
        payload.color = values.color;
      } else {
        payload.parentId = values.parentId || null;
        if (!isEditing) payload.scope = scope;
      }

      if (type === "stage") {
        payload.presetTaskIds = values.presetTaskIds;
        const stageScope = scopeFromNodeId(values.scopeNodeId, subCategories);
        payload.categoryId = stageScope?.categoryId;
        payload.subCategoryId = stageScope?.subCategoryId ?? null;
      }

      if (isEditing && initialData?.id) {
        await (apiFunction as (id: string, payload: any) => Promise<any>)(initialData.id, payload);
        toast.success(`${title} updated`);
      } else {
        const created = await (apiFunction as (payload: any) => Promise<any>)(payload);
        toast.success(`${title} created`);
        const row = created?.presetTaskStatus;
        if (row?.id) onCreated?.(row);
      }

      eventBus.emit(getEventKey(type), { id: isEditing ? "updated" : "created" });
      invalidateTasks();
      onSuccess?.();
      onClose();
    } catch (err: any) {
      const action = isEditing ? "update" : "create";
      setError(
        apiErrorMessage(err, `Failed to ${action} ${title.toLowerCase()}`),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const fieldLabel = (() => {
    switch (type) {
      case "taskStatus": return "Task Status Name";
      case "taskPriority": return "Task Priority Name";
      case "presetTask": return "Task Name";
      case "stage": return "Stage Name";
      default: return "Name";
    }
  })();

  const fieldPlaceholder = (() => {
    switch (type) {
      case "taskStatus": return "Enter task status name";
      case "taskPriority": return "Enter task priority name";
      case "presetTask": return "Enter task name";
      case "stage": return "e.g. Design, Execution";
      default: return "Enter name";
    }
  })();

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
        const scopeError =
          fk.touched.scopeNodeId || fk.submitCount > 0
            ? (fk.errors.scopeNodeId as string | undefined)
            : undefined;

        return (
          <FormDialog
            open={show}
            onOpenChange={(open) => {
              if (!open) onClose();
            }}
            title={`${isEditing ? "Edit" : "New"} ${title}`}
            description="Task configuration used on boards, pickers, and stages"
            icon={<ListTodo aria-hidden />}
            size={type === "stage" ? "default" : "sm"}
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
                  <FieldLabel htmlFor="task-config-name">
                    {fieldLabel} <span className="text-destructive">*</span>
                  </FieldLabel>
                  <Input
                    id="task-config-name"
                    name="name"
                    required
                    autoFocus
                    placeholder={fieldPlaceholder}
                    disabled={isSubmitting}
                    value={fk.values.name}
                    onChange={fk.handleChange}
                    onBlur={fk.handleBlur}
                    aria-invalid={nameError ? true : undefined}
                    aria-describedby={nameError ? "task-config-name-error" : undefined}
                  />
                  {nameError ? (
                    <FieldError id="task-config-name-error">{nameError}</FieldError>
                  ) : null}
                </Field>

                {type === "presetTask" ? (
                  <Field>
                    <HierarchicalTaskSelect
                      formikField="parentId"
                      inputLabel={
                        <>
                          Parent Task{" "}
                          <span className="font-normal text-muted-foreground">(optional)</span>
                        </>
                      }
                      options={parentTaskOptions}
                      placeholder="None — top-level task"
                      helpText={
                        <FieldDescription>
                          {fk.values.parentId ? (
                            <>
                              <span className="font-medium text-foreground">Parent:</span>{" "}
                              {parentPathFor(fk.values.parentId).join(PATH_SEPARATOR)}
                              {fk.values.name ? (
                                <>
                                  <br />
                                  <span className="font-medium text-foreground">
                                    {isEditing ? "Full hierarchy:" : "Will be created as:"}
                                  </span>{" "}
                                  {[...parentPathFor(fk.values.parentId), fk.values.name].join(
                                    PATH_SEPARATOR,
                                  )}
                                </>
                              ) : null}
                            </>
                          ) : (
                            "Leave empty for a top-level task. Pick any task to file this one under it."
                          )}
                        </FieldDescription>
                      }
                    />
                  </Field>
                ) : null}

                {type === "stage" ? (
                  <Field data-invalid={scopeError ? true : undefined}>
                    <HierarchicalTaskSelect
                      formikField="scopeNodeId"
                      isRequired
                      inputLabel="Project Category"
                      options={categoryOptions}
                      placeholder="Search categories & subcategories…"
                      helpText={
                        <FieldDescription>
                          {fk.values.scopeNodeId
                            ? scopeLabel(fk.values.scopeNodeId)
                            : "Pick a category for the whole type, or a subcategory for just that one."}
                        </FieldDescription>
                      }
                    />
                    {scopeError ? <FieldError>{scopeError}</FieldError> : null}
                  </Field>
                ) : null}

                {type === "stage" ? (
                  <Field>
                    <HierarchicalTaskSelect
                      formikField="taskPicker"
                      inputLabel={
                        <>
                          Tasks{" "}
                          <span className="font-normal text-muted-foreground">(optional)</span>
                        </>
                      }
                      options={parentTaskOptions.filter(
                        (o) => !fk.values.presetTaskIds.includes(o.value),
                      )}
                      placeholder="Search preset tasks to add…"
                      onChange={(option) => {
                        if (!option) return;
                        if (!fk.values.presetTaskIds.includes(option.value)) {
                          void fk.setFieldValue(
                            "presetTaskIds",
                            [...fk.values.presetTaskIds, option.value],
                            true,
                          );
                        }
                        void fk.setFieldValue("taskPicker", "", false);
                      }}
                      helpText={
                        <FieldDescription>
                          Pick tasks from Project Tasks. They stay in the task tree — this only
                          records which of them belong to this stage.
                        </FieldDescription>
                      }
                    />

                    {fk.values.presetTaskIds.length > 0 ? (
                      <ul className="mt-3 flex flex-col gap-1.5">
                        {fk.values.presetTaskIds.map((taskId, index) => {
                          const path = getPresetPath(
                            presetTasks as {
                              id: string;
                              name: string;
                              parentId?: string | null;
                            }[],
                            taskId,
                          );
                          const label = path.join(PATH_SEPARATOR) || taskId;
                          return (
                            <li
                              key={taskId}
                              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="shrink-0 text-xs text-muted-foreground">
                                  {index + 1}
                                </span>
                                <span
                                  className="truncate text-sm text-foreground"
                                  title={label}
                                >
                                  {label}
                                </span>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                className="shrink-0"
                                aria-label={`Remove ${label} from this stage`}
                                onClick={() =>
                                  void fk.setFieldValue(
                                    "presetTaskIds",
                                    fk.values.presetTaskIds.filter((id) => id !== taskId),
                                    true,
                                  )
                                }
                              >
                                <X aria-hidden />
                              </Button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                  </Field>
                ) : null}

                {type !== "presetTask" ? (
                  <Field>
                    <ColorPicker
                      label="Choose Color"
                      value={fk.values.color}
                      onChange={(next) => void fk.setFieldValue("color", next, true)}
                    />
                  </Field>
                ) : null}

                {type === "taskStatus" ? (
                  <Field>
                    <FieldLabel id="task-config-icon-label">Icon</FieldLabel>
                    <div
                      role="radiogroup"
                      aria-labelledby="task-config-icon-label"
                      className="grid grid-cols-5 gap-2"
                    >
                      {(["", ...STATUS_ICONS] as string[]).map((key) => {
                        const selected = (fk.values.icon || "") === key;
                        return (
                          <button
                            key={key || "default"}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => void fk.setFieldValue("icon", key)}
                            className={cn(
                              "flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border px-1 py-2.5 text-[11.5px] font-semibold transition-colors",
                              selected
                                ? "border-primary bg-primary/10 text-foreground"
                                : "border-border bg-background text-muted-foreground hover:bg-muted/50",
                            )}
                          >
                            <StatusGlyph
                              icon={key || null}
                              color={fk.values.color || "#1E3A8A"}
                              size={24}
                            />
                            {
                              STATUS_ICON_LABELS[
                                (key || "default") as keyof typeof STATUS_ICON_LABELS
                              ]
                            }
                          </button>
                        );
                      })}
                    </div>
                  </Field>
                ) : null}

                {type === "taskStatus" ? (
                  <Field orientation="horizontal">
                    <FieldContent>
                      <FieldLabel htmlFor="task-config-is-final">
                        Marks the task complete
                      </FieldLabel>
                      <FieldDescription>
                        A task moved here is done: its progress becomes 100% and its deliverable
                        counts as completed.
                      </FieldDescription>
                    </FieldContent>
                    <Switch
                      id="task-config-is-final"
                      checked={fk.values.isFinal}
                      disabled={isSubmitting}
                      onCheckedChange={(checked) => {
                        void fk.setFieldValue("isFinal", checked);
                      }}
                    />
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

export default TaskConfigForm;
