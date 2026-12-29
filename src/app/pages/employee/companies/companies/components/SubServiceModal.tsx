import React, { useEffect, useId, useMemo, useState } from "react";
import { Boxes, CircleAlert } from "lucide-react";

import { FormDialog } from "@/ds/patterns/form-dialog";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/ds/ui/field";
import { Input } from "@/ds/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ds/ui/select";

import { createSubService, updateSubService } from "@services/companies";
import { sortOptionsAlphabetically } from "@utils/sortUtils";
import { successConfirmation } from "@utils/modal";
import eventBus from "@utils/EventBus";
import { EVENT_KEYS } from "@constants/eventKeys";

interface ServiceOption {
  id: string;
  name: string;
}

interface Props {
  show: boolean;
  onClose: () => void;
  services: ServiceOption[];
  defaultParentId?: string;
  /** When provided, the modal edits this sub-service instead of creating a new one. */
  initialData?: { id: string; name: string; parentServiceId?: string | null } | null;
  onCreated?: (subService: { id: string; name: string; parentServiceId: string }) => void;
}

/** Create / edit a hierarchical sub-service (name + parent company Service). */
const SubServiceModal: React.FC<Props> = ({
  show,
  onClose,
  services,
  defaultParentId,
  initialData,
  onCreated,
}) => {
  const isEditing = !!initialData?.id;
  const formId = useId();
  const [name, setName] = useState("");
  const [parentServiceId, setParentServiceId] = useState<string>(defaultParentId || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [attempted, setAttempted] = useState(false);

  useEffect(() => {
    if (!show) return;
    setName(initialData?.name || "");
    setParentServiceId(initialData?.parentServiceId || defaultParentId || "");
    setError("");
    setAttempted(false);
  }, [show, defaultParentId, initialData]);

  const parentItems = useMemo(
    () =>
      sortOptionsAlphabetically(
        services.map((s) => ({ value: s.id, label: s.name })),
      ),
    [services],
  );

  const nameError = attempted && !name.trim() ? "Name is required" : "";
  const parentError =
    attempted && !parentServiceId ? "Please choose a parent service" : "";
  const hasUnsavedChanges =
    name.trim() !== (initialData?.name || "").trim() ||
    parentServiceId !== (initialData?.parentServiceId || defaultParentId || "");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAttempted(true);
    if (!name.trim() || !parentServiceId) {
      setError(
        !name.trim()
          ? "Name is required"
          : "Please choose a parent service",
      );
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = { name: name.trim(), parentServiceId };
      const res = isEditing
        ? await updateSubService(initialData!.id, payload)
        : await createSubService(payload);
      const saved = res?.subService ?? res?.data?.subService ?? res;
      successConfirmation(`Sub-service ${isEditing ? "updated" : "created"}`);
      eventBus.emit(EVENT_KEYS.subServiceCreated, {
        id: saved?.id ?? initialData?.id,
      });
      onCreated?.({
        id: saved?.id ?? initialData!.id,
        name: saved?.name ?? name.trim(),
        parentServiceId,
      });
      onClose();
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ||
        `Failed to ${isEditing ? "update" : "create"} sub-service`;
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormDialog
      open={show}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`${isEditing ? "Edit" : "New"} Sub-service`}
      description="Nest this label under a parent company service"
      icon={<Boxes aria-hidden />}
      size="sm"
      formId={formId}
      submitLabel={saving ? "Saving…" : "Save"}
      submitting={saving}
      hasUnsavedChanges={hasUnsavedChanges}
    >
      <form id={formId} noValidate className="space-y-4" onSubmit={handleSubmit}>
        {error ? (
          <Alert variant="danger">
            <CircleAlert aria-hidden />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <FieldGroup>
          <Field data-invalid={parentError ? true : undefined}>
            <FieldLabel id="sub-service-parent-label">
              Parent Service <span className="text-destructive">*</span>
            </FieldLabel>
            <Select
              items={parentItems}
              value={parentServiceId || null}
              onValueChange={(next) => {
                if (next == null) return;
                setParentServiceId(next);
                if (error) setError("");
              }}
              disabled={saving}
            >
              <SelectTrigger
                className="w-full"
                aria-labelledby="sub-service-parent-label"
                aria-invalid={parentError ? true : undefined}
              >
                <SelectValue placeholder="Select parent service" />
              </SelectTrigger>
              <SelectContent>
                {parentItems.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {parentError ? <FieldError>{parentError}</FieldError> : null}
          </Field>

          <Field data-invalid={nameError ? true : undefined}>
            <FieldLabel htmlFor="sub-service-name">
              Sub-service Name <span className="text-destructive">*</span>
            </FieldLabel>
            <Input
              id="sub-service-name"
              name="name"
              required
              autoFocus
              placeholder="Enter sub-service name"
              disabled={saving}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError("");
              }}
              aria-invalid={nameError ? true : undefined}
            />
            {nameError ? <FieldError>{nameError}</FieldError> : null}
          </Field>
        </FieldGroup>
      </form>
    </FormDialog>
  );
};

export default SubServiceModal;
