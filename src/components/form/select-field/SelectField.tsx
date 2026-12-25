import { useId, useMemo, useState } from "react";
import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { Plus } from "lucide-react";
import type { FieldError } from "react-hook-form";

import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
} from "@/ds/ui/combobox";
import { FieldShell } from "@/ds/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ds/ui/select";

import {
  FIELD_CONTROL_RADIUS,
  FIELD_CONTROL_SURFACE,
  FIELD_MENU_RADIUS,
  hasFieldError,
  resolveFieldHint,
} from "@/components/form/common";
import {
  SELECT_CREATABLE_EMPTY_MESSAGE,
  SELECT_EMPTY_MESSAGE,
  SELECT_LOADING_PLACEHOLDER,
  SELECT_SEARCH_PLACEHOLDER,
} from "@/lib/constants/common";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  /** The heading it stands under. Only with `searchable`, and then for every option. */
  group?: string;
}

/** A last entry of the menu that does something instead of being chosen, e.g. "New Category". */
export interface SelectAction {
  label: string;
  onSelect: () => void;
}

export interface SelectFieldProps {
  id?: string;
  name?: string;
  label?: string;
  required?: boolean;
  labelClassName?: string;
  error?: boolean | FieldError;
  hint?: string;
  options: SelectOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  onOptionSelect?: (option: SelectOption) => void;
  placeholder?: string;
  disabled?: boolean;
  loading?: boolean;
  creatable?: boolean;
  searchable?: boolean;
  /** Only with `searchable`. Shown whatever is typed. */
  action?: SelectAction;
  className?: string;
  triggerClassName?: string;
  "aria-label"?: string;
}

const ACTION_VALUE = "__select-field-action__";

const byValue = (a: SelectOption, b: SelectOption) => a.value === b.value;

interface SelectControlProps {
  controlId: string;
  labelId: string;
  options: SelectOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  onOptionSelect?: (option: SelectOption) => void;
  placeholder: string;
  disabled: boolean;
  loading: boolean;
  isError: boolean;
  required: boolean;
  action?: SelectAction;
  triggerClassName?: string;
  ariaLabel?: string;
  ariaDescribedBy?: string;
}

function SimpleSelectControl({
  controlId,
  options,
  value,
  onValueChange,
  onOptionSelect,
  placeholder,
  disabled,
  loading,
  isError,
  required,
  triggerClassName,
  ariaLabel,
  ariaDescribedBy,
}: SelectControlProps) {
  const isDisabled = disabled || loading;

  return (
    <Select
      items={options.map((option) => ({ value: option.value, label: option.label }))}
      value={value || null}
      onValueChange={(next) => {
        if (typeof next !== "string") {
          return;
        }
        const option = options.find((item) => item.value === next);
        onValueChange?.(next);
        if (option) {
          onOptionSelect?.(option);
        }
      }}
      disabled={isDisabled}
    >
      <SelectTrigger
        id={controlId}
        disabled={isDisabled}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={isError || undefined}
        aria-required={required || undefined}
        className={cn(
          "h-11 w-full min-w-0 px-4 data-[size=default]:h-11",
          FIELD_CONTROL_SURFACE,
          FIELD_CONTROL_RADIUS,
          triggerClassName
        )}
      >
        <SelectValue placeholder={loading ? SELECT_LOADING_PLACEHOLDER : placeholder} />
      </SelectTrigger>
      <SelectContent className={FIELD_MENU_RADIUS}>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function SearchableSelectControl({
  controlId,
  options,
  value,
  onValueChange,
  onOptionSelect,
  placeholder,
  disabled,
  loading,
  isError,
  required,
  action,
  triggerClassName,
  ariaLabel,
  ariaDescribedBy,
}: SelectControlProps) {
  const selected = useMemo(
    () => options.find((option) => option.value === value) ?? null,
    [options, value]
  );
  const isDisabled = disabled || loading;
  const [open, setOpen] = useState<boolean>(false);
  const { contains } = ComboboxPrimitive.useFilter();
  const grouped = options.some((option) => option.group);
  const items = useMemo(() => {
    const last = action ? [{ value: ACTION_VALUE, label: action.label }] : [];
    if (!grouped) return [...options, ...last];
    const groups = new Map<string, SelectOption[]>();
    for (const option of options) {
      const heading = option.group ?? "";
      groups.set(heading, [...(groups.get(heading) ?? []), option]);
    }
    return [
      ...Array.from(groups, ([heading, members]) => ({ heading, items: members })),
      ...(action ? [{ heading: "", items: last }] : []),
    ];
  }, [options, action, grouped]);

  const renderOption = (option: SelectOption) => (
    <ComboboxItem
      key={option.value}
      value={option}
      className={cn(option.value === ACTION_VALUE && "font-medium text-primary")}
    >
      {option.value === ACTION_VALUE && <Plus aria-hidden />}
      {option.label}
    </ComboboxItem>
  );

  return (
    <Combobox
      items={items}
      filter={(option: SelectOption, query: string) =>
        option.value === ACTION_VALUE || contains(option.label, query)
      }
      open={open}
      onOpenChange={setOpen}
      value={selected}
      onValueChange={(next: SelectOption | null, details) => {
        if (next?.value === ACTION_VALUE) {
          // Not a choice: the value stays, and the menu makes way for what the action opens.
          details.cancel();
          setOpen(false);
          action?.onSelect();
          return;
        }
        onValueChange?.(next?.value ?? "");
        if (next) {
          onOptionSelect?.(next);
        }
      }}
      itemToStringLabel={(option: SelectOption | null) => option?.label ?? ""}
      itemToStringValue={(option: SelectOption) => option.value}
      isItemEqualToValue={byValue}
      disabled={isDisabled}
      required={required}
    >
      <ComboboxInput
        id={controlId}
        placeholder={loading ? SELECT_LOADING_PLACEHOLDER : placeholder || SELECT_SEARCH_PLACEHOLDER}
        showClear={!!selected && !isDisabled}
        disabled={isDisabled}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={isError || undefined}
        className={cn("h-11 w-full [&>input]:pl-4", FIELD_CONTROL_SURFACE, FIELD_CONTROL_RADIUS, triggerClassName)}
      />
      <ComboboxContent className={FIELD_MENU_RADIUS}>
        <ComboboxEmpty>{SELECT_EMPTY_MESSAGE}</ComboboxEmpty>
        <ComboboxList>
          {grouped
            ? (group: { heading: string; items: SelectOption[] }) => (
                <ComboboxGroup key={group.heading || group.items[0].value} items={group.items}>
                  {group.heading && <ComboboxLabel>{group.heading}</ComboboxLabel>}
                  <ComboboxCollection>{renderOption}</ComboboxCollection>
                </ComboboxGroup>
              )
            : renderOption}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

function CreatableSelectControl({
  controlId,
  options,
  value,
  onValueChange,
  onOptionSelect,
  placeholder,
  disabled,
  loading,
  isError,
  required,
  triggerClassName,
  ariaLabel,
  ariaDescribedBy,
}: SelectControlProps) {
  const selected = useMemo(
    () => options.find((option) => option.label === value || option.value === value) ?? null,
    [options, value]
  );
  const isDisabled = disabled || loading;

  return (
    <Combobox
      items={options}
      value={selected}
      onValueChange={(next: SelectOption | null) => {
        if (!next) {
          onValueChange?.("");
          return;
        }
        onValueChange?.(next.label);
        onOptionSelect?.(next);
      }}
      itemToStringLabel={(option: SelectOption | null) => option?.label ?? ""}
      itemToStringValue={(option: SelectOption) => option.value}
      isItemEqualToValue={byValue}
      disabled={isDisabled}
      required={required}
      onInputValueChange={(query: string) => {
        onValueChange?.(query);
      }}
    >
      <ComboboxInput
        id={controlId}
        placeholder={loading ? SELECT_LOADING_PLACEHOLDER : placeholder}
        showClear={!!selected && !isDisabled}
        disabled={isDisabled}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={isError || undefined}
        className={cn("h-11 w-full [&>input]:pl-4", FIELD_CONTROL_SURFACE, FIELD_CONTROL_RADIUS, triggerClassName)}
      />
      <ComboboxContent className={FIELD_MENU_RADIUS}>
        <ComboboxEmpty>{SELECT_CREATABLE_EMPTY_MESSAGE}</ComboboxEmpty>
        <ComboboxList>
          {(option: SelectOption) => (
            <ComboboxItem key={option.value} value={option}>
              {option.label}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

const SelectField = ({
  id,
  name,
  label,
  required = false,
  labelClassName,
  error,
  hint,
  options,
  value,
  onValueChange,
  onOptionSelect,
  placeholder = "Select an option",
  disabled = false,
  loading = false,
  creatable = false,
  searchable = true,
  action,
  className,
  triggerClassName,
  "aria-label": ariaLabel,
}: SelectFieldProps) => {
  const generatedId = useId();
  const isError = hasFieldError(error);
  const resolvedHint = resolveFieldHint(hint, error);
  const controlId = id ?? name ?? generatedId;
  const labelId = `${controlId}-label`;
  const hasValue = Boolean(value);

  const controlProps: SelectControlProps = {
    controlId,
    labelId,
    options,
    value,
    onValueChange,
    onOptionSelect,
    placeholder,
    disabled,
    loading,
    isError,
    required,
    action,
    triggerClassName,
    ariaLabel: ariaLabel ?? label,
  };

  const SelectControl = creatable
    ? CreatableSelectControl
    : searchable
      ? SearchableSelectControl
      : SimpleSelectControl;

  return (
    <FieldShell
      label={label}
      labelId={labelId}
      htmlFor={controlId}
      labelClassName={labelClassName}
      hint={resolvedHint}
      invalid={isError}
      disabled={disabled || loading}
      filled={hasValue}
      className={className}
    >
      {(a11y) => (
        <SelectControl {...controlProps} ariaDescribedBy={a11y["aria-describedby"]} />
      )}
    </FieldShell>
  );
};

SelectField.displayName = "SelectField";

export default SelectField;
