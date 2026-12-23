import { useState } from "react";
import { Trash2 } from "lucide-react";
import { FieldShell } from "@/ds/ui/field";
import { Input } from "@/ds/ui/input";
import { SearchSelect } from "@/ds/patterns/search-select";
import { SwitchField } from "@/ds/patterns/switch-field";
import Button from "@/components/common/button/Button";
import IconButton from "@/components/common/button/IconButton";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import type { ApplyFormConfig, ApplyFormField, ApplyFormFieldType } from "@services/recruitment";

const TYPE_OPTIONS: { value: ApplyFormFieldType; label: string }[] = [
    { value: "text", label: "Text" },
    { value: "number", label: "Number" },
    { value: "select", label: "Select" },
    { value: "boolean", label: "Yes / No" },
    { value: "date", label: "Date" },
];

const newField = (): ApplyFormField => ({
    id: `f_${Math.random().toString(36).slice(2, 10)}`,
    type: "text",
    label: "",
    required: false,
});

const BOOLEAN_KNOCKOUTS = [
    { value: "true", label: "Yes (true)" },
    { value: "false", label: "No (false)" },
];

/** Keeps the text as typed; parsing it back into the box would eat each comma as it is entered. */
function OptionsField({ id, options, onChange, disabled }: {
    id: string;
    options: string[];
    onChange: (options: string[]) => void;
    disabled?: boolean;
}) {
    const [text, setText] = useState<string>(() => options.join(", "));
    return (
        <FieldShell label="Options (comma-separated)" htmlFor={id} disabled={disabled} className="sm:flex-2">
            {(a11y) => (
                <Input
                    {...a11y}
                    id={id}
                    value={text}
                    placeholder="Yes, No"
                    disabled={disabled}
                    onChange={(e) => {
                        setText(e.target.value);
                        onChange(e.target.value.split(",").map((s) => s.trim()).filter(Boolean));
                    }}
                />
            )}
        </FieldShell>
    );
}

export interface ApplyFormConfigBuilderProps {
    value: ApplyFormConfig | null | undefined;
    onChange: (next: ApplyFormConfig) => void;
    disabled?: boolean;
}

/**
 * Per-advert custom questions for the public careers apply form.
 * Persisted as `JobPosting.applyFormConfig` — no AI.
 */
export function ApplyFormConfigBuilder({ value, onChange, disabled }: ApplyFormConfigBuilderProps) {
    const fields = value?.fields ?? [];

    const setFields = (next: ApplyFormField[]) => onChange({ fields: next });

    const update = (index: number, patch: Partial<ApplyFormField>) => {
        setFields(fields.map((f, i) => (i === index ? { ...f, ...patch } : f)));
    };

    const remove = (index: number) => setFields(fields.filter((_, i) => i !== index));

    return (
        <div className="flex flex-col gap-3">
            {fields.map((field, index) => (
                <div key={field.id} className="flex flex-col gap-3 rounded-xl border bg-muted/40 p-3">
                    <div className="flex items-start gap-2">
                        <FieldShell label="Label" htmlFor={`${field.id}-label`} disabled={disabled} className="flex-1">
                            {(a11y) => (
                                <Input
                                    {...a11y}
                                    id={`${field.id}-label`}
                                    aria-required
                                    value={field.label}
                                    onChange={(e) => update(index, { label: e.target.value })}
                                    disabled={disabled}
                                    placeholder="e.g. Do you need visa sponsorship?"
                                />
                            )}
                        </FieldShell>
                        <IconButton
                            icon={<Trash2 size={16} />}
                            label="Remove question"
                            variant={ButtonVariant.TINTED}
                            size={ButtonSize.SM}
                            className="mt-1 [--tint:var(--cta-danger)]"
                            tooltip
                            onClick={() => remove(index)}
                            disabled={disabled}
                        />
                    </div>
                    <div className="flex flex-col items-start gap-3 sm:flex-row">
                        <SearchSelect
                            id={`${field.id}-type`}
                            label="Type"
                            clearable={false}
                            className="sm:flex-1"
                            value={field.type}
                            onValueChange={(v) => {
                                const type = (v ?? field.type) as ApplyFormFieldType;
                                update(index, {
                                    type,
                                    options: type === "select" ? (field.options?.length ? field.options : [""]) : undefined,
                                    knockout: type === "boolean" || type === "select" ? field.knockout : null,
                                });
                            }}
                            options={TYPE_OPTIONS}
                            disabled={disabled}
                        />
                        {field.type === "select" && (
                            <OptionsField
                                id={`${field.id}-options`}
                                options={field.options ?? []}
                                onChange={(options) => update(index, { options })}
                                disabled={disabled}
                            />
                        )}
                    </div>
                    <SwitchField
                        label="Required"
                        checked={!!field.required}
                        onChange={(required) => update(index, { required })}
                        disabled={disabled}
                    />
                    {(field.type === "select" || field.type === "boolean") && (
                        <SearchSelect
                            id={`${field.id}-knockout`}
                            label="Knock-out answer (optional)"
                            placeholder="None"
                            value={field.knockout == null ? "" : String(field.knockout.value)}
                            onValueChange={(v) =>
                                update(index, {
                                    knockout: v ? { value: field.type === "boolean" ? v === "true" : v } : null,
                                })
                            }
                            options={
                                field.type === "boolean"
                                    ? BOOLEAN_KNOCKOUTS
                                    : (field.options ?? []).filter(Boolean).map((o) => ({ value: o, label: o }))
                            }
                            hint={
                                field.type === "boolean"
                                    ? "Matching answers are rejected."
                                    : "Must match one of the options exactly."
                            }
                            disabled={disabled}
                        />
                    )}
                </div>
            ))}

            <div>
                <Button
                    variant={ButtonVariant.GHOST}
                    size={ButtonSize.SM}
                    onClick={() => setFields([...fields, newField()])}
                    disabled={disabled || fields.length >= 20}
                >
                    Add question
                </Button>
            </div>
        </div>
    );
}

export default ApplyFormConfigBuilder;
