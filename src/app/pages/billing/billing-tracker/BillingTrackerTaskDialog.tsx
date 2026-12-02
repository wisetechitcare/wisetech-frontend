import React, { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { parseDate, type CalendarDate } from "@internationalized/date";
import { SquareCheckBig } from "lucide-react";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { SearchSelect, type SearchSelectOption } from "@/ds/patterns/search-select";
import { DatePicker } from "@/ds/ui/date-picker";
import { Field, FieldError, FieldLabel } from "@/ds/ui/field";
import { Input } from "@/ds/ui/input";
import { Textarea } from "@/ds/ui/textarea";
import { toast } from "@/ds/ui/sonner";
import {
  apiErrorMessage,
  buildTaskPayload,
  employeeName,
  type TaskFormValues,
} from "@app/pages/employee/tasks/taskDomain";
import { useCreateTask, useGeneralAssignees } from "@app/pages/employee/tasks/useTaskQueries";
import { RootState } from "@redux/store";

/**
 * Slim GENERAL task create for the Billing Tracker Action column.
 *
 * Accounts staff usually cannot create PROJECT tasks (those need project managers). The full
 * TaskFormDialog is MUI-heavy and pulls meetings / WhatsApp / presets — none of which this sheet
 * needs. This dialog creates a CUSTOM GENERAL task through the same createTask + buildTaskPayload
 * path, then the caller links it to the tracker row.
 */

const FORM_ID = "billing-tracker-task-form";

type Assignee = {
  id: string;
  avatar?: string | null;
  users?: { firstName?: string | null; lastName?: string | null } | null;
};

const emptyValues = (): TaskFormValues => ({
  taskScope: "GENERAL",
  taskTypeMode: "CUSTOM",
  taskName: "",
  taskDescription: "",
  assignedToId: "",
  dueDate: null,
  billingType: "BILLABLE",
});

const toCalendarDate = (value: string | null | undefined): CalendarDate | null => {
  try {
    return value ? parseDate(value.slice(0, 10)) : null;
  } catch {
    return null;
  }
};

export interface BillingTrackerTaskDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: (saved?: { id: string } | null) => void | Promise<void>;
  /** Project number · name — context only; the task stays GENERAL. */
  description?: string;
}

export const BillingTrackerTaskDialog: React.FC<BillingTrackerTaskDialogProps> = ({
  open,
  onClose,
  onSaved,
  description,
}) => {
  const [values, setValues] = useState<TaskFormValues>(emptyValues);
  const [touched, setTouched] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const currentEmployee = useSelector((state: RootState) => state.employee?.currentEmployee);
  const currentEmployeeId = currentEmployee?.id as string | undefined;

  const assigneesQuery = useGeneralAssignees(open);
  const createMutation = useCreateTask();

  useEffect(() => {
    if (!open) return;
    setValues(emptyValues());
    setTouched(false);
    setSubmitError(null);
  }, [open]);

  const assignees: Assignee[] = assigneesQuery.data?.assignees ?? [];

  const assigneeOptions: SearchSelectOption[] = useMemo(() => {
    const byId = new Map<string, Assignee>();
    for (const a of assignees) byId.set(a.id, a);
    if (currentEmployeeId && !byId.has(currentEmployeeId)) {
      byId.set(currentEmployeeId, {
        id: currentEmployeeId,
        avatar: currentEmployee?.avatar ?? null,
        users: currentEmployee?.users ?? null,
      });
    }
    return Array.from(byId.values()).map((a) => ({
      value: a.id,
      label: employeeName(a),
      icon: a.avatar || undefined,
    }));
  }, [assignees, currentEmployee, currentEmployeeId]);

  // Default the assignee to self once the pool is known and nothing is chosen yet.
  useEffect(() => {
    if (!open || assigneesQuery.isLoading || values.assignedToId) return;
    if (currentEmployeeId && assigneeOptions.some((o) => o.value === currentEmployeeId)) {
      setValues((v) => ({ ...v, assignedToId: currentEmployeeId }));
    }
  }, [open, assigneesQuery.isLoading, assigneeOptions, currentEmployeeId, values.assignedToId]);

  const nameOk = Boolean(values.taskName.trim());
  const canSave = nameOk && !createMutation.isPending;
  const dirty =
    Boolean(values.taskName.trim()) ||
    Boolean(values.taskDescription?.trim()) ||
    Boolean(values.dueDate) ||
    (Boolean(values.assignedToId) && values.assignedToId !== currentEmployeeId);

  const patch = (next: Partial<TaskFormValues>) => setValues((v) => ({ ...v, ...next }));

  const save = async () => {
    setTouched(true);
    setSubmitError(null);
    if (!nameOk) return;
    try {
      const payload = buildTaskPayload({
        ...values,
        taskScope: "GENERAL",
        taskTypeMode: "CUSTOM",
        assigneeIds: values.assignedToId ? [values.assignedToId] : undefined,
      });
      const saved = await createMutation.mutateAsync(payload);
      const savedTask = saved?.data?.task ?? saved?.task ?? null;
      toast.success("Task created", { duration: 1800 });
      await onSaved(savedTask);
      onClose();
    } catch (e) {
      setSubmitError(apiErrorMessage(e, "Could not create this task"));
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => { if (!next && !createMutation.isPending) onClose(); }}
      title="Assign a Task"
      description={description}
      icon={<SquareCheckBig aria-hidden />}
      size="sm"
      formId={FORM_ID}
      submitLabel={createMutation.isPending ? "Creating…" : "Create task"}
      submitting={createMutation.isPending}
      submitDisabled={!canSave}
      dirty={dirty}
    >
      <form
        id={FORM_ID}
        noValidate
        className="space-y-6 p-6"
        onSubmit={(e) => { e.preventDefault(); void save(); }}
      >
        <Field data-invalid={touched && !nameOk ? true : undefined}>
          <FieldLabel htmlFor="billing-task-name">Task name</FieldLabel>
          <Input
            id="billing-task-name"
            required
            autoFocus
            value={values.taskName}
            disabled={createMutation.isPending}
            placeholder="e.g. Chase overdue invoice payment"
            aria-invalid={touched && !nameOk ? true : undefined}
            onChange={(e) => patch({ taskName: e.target.value })}
          />
          {touched && !nameOk ? <FieldError>Enter a task name.</FieldError> : null}
        </Field>

        <SearchSelect
          id="billing-task-assignee"
          label="Assign to"
          placeholder={assigneesQuery.isLoading ? "Loading people…" : "Search people"}
          options={assigneeOptions}
          value={values.assignedToId || null}
          disabled={createMutation.isPending || assigneesQuery.isLoading}
          emptyText="No one available to assign."
          onValueChange={(v) => patch({ assignedToId: v ?? "" })}
        />

        <DatePicker
          label="Due date"
          value={toCalendarDate(values.dueDate)}
          isDisabled={createMutation.isPending}
          onChange={(d) => patch({ dueDate: d ? d.toString() : null })}
        />

        <Field>
          <FieldLabel htmlFor="billing-task-notes">Notes</FieldLabel>
          <Textarea
            id="billing-task-notes"
            rows={3}
            value={values.taskDescription ?? ""}
            disabled={createMutation.isPending}
            placeholder="Optional context for the assignee"
            onChange={(e) => patch({ taskDescription: e.target.value })}
          />
        </Field>

        {submitError ? (
          <p role="alert" className="text-sm text-destructive">{submitError}</p>
        ) : null}
      </form>
    </FormDialog>
  );
};

export default BillingTrackerTaskDialog;
