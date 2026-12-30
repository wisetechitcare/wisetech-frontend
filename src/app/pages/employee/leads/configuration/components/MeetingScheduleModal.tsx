import React, { useEffect, useState } from "react";
import { CalendarRange, CircleAlert, Plus, Trash2, X } from "lucide-react";

import { FormDialog } from "@/ds/patterns/form-dialog";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import { Button } from "@/ds/ui/button";
import { Checkbox } from "@/ds/ui/checkbox";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/ds/ui/field";
import { Input } from "@/ds/ui/input";
import { Textarea } from "@/ds/ui/textarea";
import { toast } from "@/ds/ui/sonner";

import { createMeetingSchedule, updateMeetingSchedule } from "@services/meetingSchedule";
import { EVENT_KEYS } from "@constants/eventKeys";
import eventBus from "@utils/EventBus";
import type {
  MeetingScheduleType,
  MeetingScheduleBracket,
  MeetingScheduleItem,
} from "@models/leads";
import { apiErrorMessage } from '@utils/apiError';

interface MeetingScheduleModalProps {
  show: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialData?: MeetingScheduleType | null;
  isEditing?: boolean;
}

interface DraftItem {
  name: string;
  value: string;
}
interface DraftBracket {
  minArea: string;
  maxArea: string;
  completionYear: string;
  completionMonth: string;
  items: DraftItem[];
}

const FORM_ID = "meeting-schedule-form";

const DEFAULT_MEETINGS = [
  "RCC Slab Checking for MEP up to Typical Floor",
  "RCC Slab Checking after Typical Floor",
  "Installation Site Co-ordination",
  "Testing and Commissioning",
  "Handover",
];

const newBracket = (): DraftBracket => ({
  minArea: "0",
  maxArea: "",
  completionYear: "",
  completionMonth: "",
  items: DEFAULT_MEETINGS.map((name) => ({ name, value: "" })),
});

const toDraftBracket = (b: MeetingScheduleBracket): DraftBracket => ({
  minArea: String(b.minArea ?? ""),
  maxArea: String(b.maxArea ?? ""),
  completionYear:
    b.completionYear === undefined || b.completionYear === null ? "" : String(b.completionYear),
  completionMonth:
    b.completionMonth === undefined || b.completionMonth === null
      ? ""
      : String(b.completionMonth),
  items: (b.items || [])
    .slice()
    .sort((a, c) => (a.sortOrder ?? 0) - (c.sortOrder ?? 0))
    .map((it: MeetingScheduleItem) => ({
      name: it.name || "",
      value: it.value === undefined || it.value === null ? "" : String(it.value),
    })),
});

const MeetingScheduleModal: React.FC<MeetingScheduleModalProps> = ({
  show,
  onClose,
  onSuccess,
  initialData,
  isEditing = false,
}) => {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const [brackets, setBrackets] = useState<DraftBracket[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);

  useEffect(() => {
    if (!show) return;
    setError(null);
    setHasUnsavedChanges(false);
    if (isEditing && initialData) {
      setName(initialData.name || "");
      setDescription(initialData.description || "");
      setIsDefault(!!initialData.isDefault);
      const bs = (initialData.brackets || [])
        .slice()
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        .map(toDraftBracket);
      setBrackets(bs.length > 0 ? bs : [newBracket()]);
    } else {
      setName("");
      setDescription("");
      setIsDefault(false);
      setBrackets([newBracket()]);
    }
  }, [show, isEditing, initialData]);

  const markDirty = () => setHasUnsavedChanges(true);

  const updateBracket = (bi: number, patch: Partial<DraftBracket>) => {
    setBrackets((prev) => prev.map((b, i) => (i === bi ? { ...b, ...patch } : b)));
    markDirty();
  };
  const addBracket = () => {
    setBrackets((prev) => [...prev, newBracket()]);
    markDirty();
  };
  const removeBracket = (bi: number) => {
    setBrackets((prev) => prev.filter((_, i) => i !== bi));
    markDirty();
  };

  const updateItem = (bi: number, ii: number, patch: Partial<DraftItem>) => {
    setBrackets((prev) =>
      prev.map((b, i) =>
        i === bi ? { ...b, items: b.items.map((it, j) => (j === ii ? { ...it, ...patch } : it)) } : b,
      ),
    );
    markDirty();
  };
  const addItem = (bi: number) => {
    setBrackets((prev) =>
      prev.map((b, i) => (i === bi ? { ...b, items: [...b.items, { name: "", value: "" }] } : b)),
    );
    markDirty();
  };
  const removeItem = (bi: number, ii: number) => {
    setBrackets((prev) =>
      prev.map((b, i) => (i === bi ? { ...b, items: b.items.filter((_, j) => j !== ii) } : b)),
    );
    markDirty();
  };

  const validate = (): string | null => {
    if (!name.trim()) return "Meeting schedule name is required.";
    if (brackets.length === 0) return "Add at least one area bracket.";
    for (let i = 0; i < brackets.length; i++) {
      const b = brackets[i];
      const min = parseFloat(b.minArea);
      const max = parseFloat(b.maxArea);
      if (isNaN(min) || min < 0) return `Bracket #${i + 1}: enter a valid non-negative Min Area.`;
      if (isNaN(max) || max < 0) return `Bracket #${i + 1}: enter a valid non-negative Max Area.`;
      if (max < min) return `Bracket #${i + 1}: Max Area cannot be less than Min Area.`;
      if (b.items.some((it) => !it.name.trim())) {
        return `Bracket #${i + 1}: every meeting needs a name.`;
      }
    }
    return null;
  };

  const handleSave = async () => {
    const err = validate();
    if (err) {
      setError(err);
      return;
    }
    setError(null);

    const payload: MeetingScheduleType = {
      name: name.trim(),
      description: description.trim() || null,
      isDefault,
      isActive: true,
      brackets: brackets.map((b, bi) => ({
        minArea: parseFloat(b.minArea) || 0,
        maxArea: parseFloat(b.maxArea) || 0,
        completionYear: parseInt(b.completionYear, 10) || 0,
        completionMonth: parseInt(b.completionMonth, 10) || 0,
        sortOrder: bi,
        items: b.items.map((it, ii) => ({
          name: it.name.trim(),
          value: it.value.trim(),
          sortOrder: ii,
        })),
      })),
    };

    setIsSubmitting(true);
    try {
      if (isEditing && initialData?.id) {
        await updateMeetingSchedule(initialData.id, payload);
        toast.success("Meeting schedule updated");
        eventBus.emit(EVENT_KEYS.meetingScheduleUpdated, { id: initialData.id });
      } else {
        const res = await createMeetingSchedule(payload);
        toast.success("Meeting schedule created");
        eventBus.emit(EVENT_KEYS.meetingScheduleCreated, {
          id: res?.meetingSchedule?.id || "created",
        });
      }
      onSuccess?.();
      onClose();
    } catch (e: any) {
      setError(
        apiErrorMessage(e, `Failed to ${isEditing ? "update" : "create"} the meeting schedule.`),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const defaultLocked = Boolean(isEditing && initialData?.isDefault);

  if (!show) return null;

  return (
    <FormDialog
      open={show}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`${isEditing ? "Edit" : "New"} Meeting Schedule`}
      description="Area brackets and meeting counts for a project type"
      icon={<CalendarRange aria-hidden />}
      size="xl"
      formId={FORM_ID}
      submitLabel={isSubmitting ? "Saving…" : isEditing ? "Update Schedule" : "Save Schedule"}
      submitting={isSubmitting}
      submitDisabled={!name.trim() || brackets.length === 0}
      hasUnsavedChanges={hasUnsavedChanges}
    >
      <form
        id={FORM_ID}
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          void handleSave();
        }}
      >
        {error ? (
          <Alert variant="danger">
            <CircleAlert aria-hidden />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <FieldGroup className="grid gap-4 sm:grid-cols-12">
          <Field className="sm:col-span-7">
            <FieldLabel htmlFor="meeting-schedule-name">
              Project Type / Name <span className="text-destructive">*</span>
            </FieldLabel>
            <Input
              id="meeting-schedule-name"
              value={name}
              disabled={isSubmitting}
              autoFocus
              onChange={(e) => {
                setName(e.target.value);
                markDirty();
              }}
              placeholder="e.g. Residential / Commercial"
            />
          </Field>
          <Field orientation="horizontal" className="items-end sm:col-span-5">
            <Checkbox
              id="meeting-schedule-is-default"
              checked={isDefault}
              disabled={defaultLocked || isSubmitting}
              title={
                defaultLocked
                  ? "This is the default. To change it, set another one as the default instead."
                  : undefined
              }
              onCheckedChange={(checked) => {
                setIsDefault(checked === true);
                markDirty();
              }}
            />
            <FieldLabel htmlFor="meeting-schedule-is-default" className="font-normal">
              Set as default
            </FieldLabel>
          </Field>
          <Field className="sm:col-span-12">
            <FieldLabel htmlFor="meeting-schedule-description">Description</FieldLabel>
            <Textarea
              id="meeting-schedule-description"
              rows={2}
              value={description}
              disabled={isSubmitting}
              onChange={(e) => {
                setDescription(e.target.value);
                markDirty();
              }}
              placeholder="Optional note about this project type"
            />
          </Field>
        </FieldGroup>

        <div className="flex items-center justify-between gap-3 border-t border-dashed border-border pt-4">
          <h3 className="text-sm font-semibold text-foreground">Area Brackets</h3>
          <Button type="button" variant="tinted" size="sm" onClick={addBracket}>
            <Plus data-icon="inline-start" aria-hidden />
            Add Bracket
          </Button>
        </div>

        <div className="flex flex-col gap-5">
          {brackets.map((b, bi) => (
            <FieldSet
              key={bi}
              className="relative rounded-xl border border-dashed border-border bg-muted/30 p-4"
            >
              {brackets.length > 1 ? (
                <Button
                  type="button"
                  variant="tinted"
                  size="icon-sm"
                  className="absolute end-3 top-3"
                  style={{ "--tint": "var(--cta-danger)" } as React.CSSProperties}
                  aria-label="Remove bracket"
                  onClick={() => removeBracket(bi)}
                >
                  <Trash2 aria-hidden />
                </Button>
              ) : null}

              <FieldLegend className="sr-only">Bracket {bi + 1}</FieldLegend>
              <FieldGroup className="mb-4 grid gap-3 pe-10 sm:grid-cols-2 lg:grid-cols-4">
                <Field>
                  <FieldLabel htmlFor={`bracket-${bi}-min`}>Min Area (Sqft)</FieldLabel>
                  <Input
                    id={`bracket-${bi}-min`}
                    type="number"
                    value={b.minArea}
                    disabled={isSubmitting}
                    onChange={(e) => updateBracket(bi, { minArea: e.target.value })}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`bracket-${bi}-max`}>Max Area (Sqft)</FieldLabel>
                  <Input
                    id={`bracket-${bi}-max`}
                    type="number"
                    value={b.maxArea}
                    disabled={isSubmitting}
                    onChange={(e) => updateBracket(bi, { maxArea: e.target.value })}
                    placeholder="e.g. 100000"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`bracket-${bi}-years`}>Completion (Years)</FieldLabel>
                  <Input
                    id={`bracket-${bi}-years`}
                    type="number"
                    value={b.completionYear}
                    disabled={isSubmitting}
                    onChange={(e) => updateBracket(bi, { completionYear: e.target.value })}
                    placeholder="e.g. 4"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`bracket-${bi}-months`}>Completion (Months)</FieldLabel>
                  <Input
                    id={`bracket-${bi}-months`}
                    type="number"
                    value={b.completionMonth}
                    disabled={isSubmitting}
                    onChange={(e) => updateBracket(bi, { completionMonth: e.target.value })}
                    placeholder="0"
                  />
                </Field>
              </FieldGroup>

              <div className="rounded-lg border border-border bg-background p-3 shadow-xs">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Meetings
                  </span>
                  <Button
                    type="button"
                    variant="tinted"
                    size="icon-xs"
                    aria-label="Add meeting"
                    onClick={() => addItem(bi)}
                  >
                    <Plus aria-hidden />
                  </Button>
                </div>
                <div className="flex flex-col gap-2">
                  {b.items.map((it, ii) => (
                    <div key={ii} className="grid grid-cols-[1fr_8rem_auto] items-center gap-2">
                      <Input
                        value={it.name}
                        disabled={isSubmitting}
                        onChange={(e) => updateItem(bi, ii, { name: e.target.value })}
                        placeholder="e.g. Handover"
                        aria-label={`Meeting name ${ii + 1}`}
                      />
                      <Input
                        value={it.value}
                        disabled={isSubmitting}
                        onChange={(e) => updateItem(bi, ii, { value: e.target.value })}
                        placeholder='e.g. 3 or "NA"'
                        aria-label={`Meeting value ${ii + 1}`}
                      />
                      <Button
                        type="button"
                        variant="tinted"
                        size="icon-xs"
                        style={{ "--tint": "var(--cta-danger)" } as React.CSSProperties}
                        aria-label="Remove meeting"
                        onClick={() => removeItem(bi, ii)}
                      >
                        <X aria-hidden />
                      </Button>
                    </div>
                  ))}
                  {b.items.length === 0 ? (
                    <p className="py-3 text-center text-xs text-muted-foreground">
                      No meetings — click + to add.
                    </p>
                  ) : null}
                </div>
              </div>
            </FieldSet>
          ))}
        </div>
      </form>
    </FormDialog>
  );
};

export default MeetingScheduleModal;
