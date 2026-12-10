import * as React from "react";
import { cn } from "@/ds/lib/utils";
import { Button } from "@/ds/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/ds/ui/combobox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/ds/ui/field";

export type SearchSelectOption = {
  value: string;
  label: string;
  /** An icon element, or an image URL (e.g. a category's uploaded icon). */
  icon?: React.ReactNode;
  disabled?: boolean;
};

const byValue = (a: SearchSelectOption, b: SearchSelectOption) =>
  a.value === b.value;

/**
 * Geo packs sometimes hand `{ name, utcOffsetStr }` where a string label/value was expected.
 * Rendering that object as a React child crashes the route — coerce here so one bad caller
 * cannot take down Create Tenant / Branches.
 */
function coerceOptionText(raw: unknown): string {
  if (typeof raw === "string") return raw
  if (raw && typeof raw === "object") {
    const o = raw as { name?: unknown; utcOffsetStr?: unknown; label?: unknown; value?: unknown }
    if (typeof o.name === "string" && o.name.trim()) {
      const offset =
        typeof o.utcOffsetStr === "string" && o.utcOffsetStr ? `(UTC${o.utcOffsetStr}) ` : ""
      return `${offset}${o.name.trim()}`
    }
    if (typeof o.label === "string") return o.label
    if (typeof o.value === "string") return o.value
  }
  if (raw == null) return ""
  return String(raw)
}

function coerceOptionValue(raw: unknown): string {
  if (typeof raw === "string") return raw
  if (raw && typeof raw === "object") {
    const o = raw as { name?: unknown; value?: unknown }
    if (typeof o.name === "string" && o.name.trim()) return o.name.trim()
    if (typeof o.value === "string") return o.value
  }
  if (raw == null) return ""
  return String(raw)
}

function OptionIcon({ icon }: { icon: React.ReactNode }) {
  if (typeof icon === "string")
    return (
      <img
        src={icon}
        alt=""
        aria-hidden
        className="size-5 shrink-0 object-contain"
      />
    );
  return (
    <span aria-hidden className="inline-flex shrink-0 [&_svg]:size-4">
      {icon}
    </span>
  );
}

/**
 * Pick ONE value from a list you can search — a project, a company, an expense category. A single value is
 * never a dialog. Replaces the live kit's `WtField searchable` / `WtSelect` (react-select + MUI).
 *
 * A complete field: floating label, the combobox, a clear button once something is chosen, then a hint or an
 * error linked to the control. Controlled by the option's `value` string ("" or null = nothing chosen), so it
 * binds to any form engine. Options keep the order you pass — sort upstream when order means something.
 */
export function SearchSelect({
  id,
  label,
  value,
  onValueChange,
  options,
  placeholder,
  emptyText = "Nothing matches.",
  hint,
  error,
  required,
  disabled,
  clearable = true,
  onBlur,
  limit = 100,
  onCreate,
  createLabel = (q: string) => `Add “${q}”`,
  onSearch,
  loading,
  hasMore,
  className,
}: {
  id: string;
  label: string;
  value: string | null | undefined;
  onValueChange: (
    value: string | null,
    option: SearchSelectOption | null,
  ) => void;
  options: SearchSelectOption[];
  placeholder?: string;
  emptyText?: string;
  hint?: React.ReactNode;
  /** Shown under the field, linked to the input and announced; also turns the field red. */
  error?: React.ReactNode;
  required?: boolean;
  disabled?: boolean;
  clearable?: boolean;
  onBlur?: () => void;
  /**
   * Rows rendered at once. A long list (hundreds of projects) is searched, not scrolled: rendering every
   * row costs a render per keystroke for rows nobody reads, so the list shows the first `limit` matches and
   * says how to reach the rest.
   */
  limit?: number;
  /**
   * Inline create (the Combobox InlineCreate recipe): when the typed text matches nothing, the list offers
   * to add it. The caller creates the record, adds it to `options` and selects it (only the caller knows the
   * new value). May return a promise; the button is disabled until it settles.
   */
  onCreate?: (label: string) => void | Promise<void>;
  /** Text of the create button. Default: Add “…”. */
  createLabel?: (query: string) => string;
  /**
   * Server-driven search: for lists too large to send whole (every project of a large tenant). The caller owns
   * `options` — it replaces them with the matches for what was typed, debounced and de-staled on its side. The
   * field then stops filtering locally (the server already did) and shows every option it is given. Called with
   * "" when the text is cleared, so the caller can restore its default page. Not called when the text merely
   * equals the chosen label (picking an option writes its label into the input).
   *
   * A chosen option that falls out of `options` after a new search stays displayed.
   */
  onSearch?: (query: string) => void;
  /** With `onSearch`: a request is in flight — the empty state reads "Searching…" instead of "Nothing matches". */
  loading?: boolean;
  /** With `onSearch`: the server holds more matches than it sent — says so under the list. */
  hasMore?: boolean;
  className?: string;
}) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const safeOptions = React.useMemo(
    () =>
      (options as unknown[]).map((raw) => {
        const o = (raw && typeof raw === "object" ? raw : {}) as SearchSelectOption & {
          name?: string;
          utcOffsetStr?: string;
        };
        // Callers sometimes pass geo timezone rows `{ name, utcOffsetStr }` as options.
        const value = coerceOptionValue(o.value ?? o);
        const label = coerceOptionText(o.label ?? o);
        return {
          value,
          label,
          icon: o.icon,
          disabled: o.disabled,
        } satisfies SearchSelectOption;
      }),
    [options],
  );
  // The last option the user picked. In server-search mode a new search can drop it from `options`; the field
  // must not go blank (and look unselected) just because the typed text no longer matches it.
  const [picked, setPicked] = React.useState<SearchSelectOption | null>(null);
  const selected = React.useMemo(
    () =>
      safeOptions.find((o) => o.value === value) ??
      (value && picked?.value === value ? picked : null),
    [safeOptions, value, picked],
  );
  // Base UI only lists items it was given, so the kept selection must be among them to be shown as chosen.
  const items = React.useMemo(
    () =>
      selected && !safeOptions.some((o) => o.value === selected.value)
        ? [selected, ...safeOptions]
        : safeOptions,
    [safeOptions, selected],
  );
  // The same match Base UI applies (case-insensitive "contains" on the label), so the note's count is true.
  const [query, setQuery] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const typed = query.trim();
  const canCreate =
    !!onCreate &&
    !!typed &&
    !safeOptions.some((o) => o.label.toLowerCase() === typed.toLowerCase());
  async function create() {
    if (!onCreate || !canCreate || creating) return;
    setCreating(true);
    try {
      await onCreate(typed);
    } finally {
      setCreating(false);
    }
  }
  const matches = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || q === selected?.label.toLowerCase()) return safeOptions.length;
    return safeOptions.reduce(
      (n, o) => (o.label.toLowerCase().includes(q) ? n + 1 : n),
      0,
    );
  }, [safeOptions, query, selected]);

  return (
    <Field
      data-invalid={error ? true : undefined}
      data-disabled={disabled || undefined}
      className={className}
    >
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Combobox
        items={items}
        value={selected}
        onValueChange={(next: SearchSelectOption | null) => {
          setPicked(next);
          onValueChange(next?.value ?? null, next ?? null);
        }}
        filter={onSearch ? null : undefined}
        itemToStringLabel={(o: SearchSelectOption) => coerceOptionText(o.label)}
        itemToStringValue={(o: SearchSelectOption) => coerceOptionValue(o.value)}
        isItemEqualToValue={byValue}
        disabled={disabled}
        required={required}
        limit={onSearch ? -1 : limit}
        onInputValueChange={(q: string) => {
          setQuery(q);
          if (onSearch && q.trim() !== (selected?.label ?? "")) onSearch(q.trim());
        }}
      >
        <ComboboxInput
          id={id}
          placeholder={placeholder}
          disabled={disabled}
          showClear={clearable && !!selected && !disabled}
          aria-invalid={error ? true : undefined}
          aria-required={required || undefined}
          aria-describedby={
            [errorId, hintId].filter(Boolean).join(" ") || undefined
          }
          onBlur={onBlur}
          title={selected?.label}
          // An input is one line, so a long chosen value ("WT/PROJECT/26-27/742 - 5th Floor Criti Care Hospital
          // at Kurla") would be cut. At rest the box shows the value as wrapped text and grows to fit; on focus
          // that copy hides and the real input is back, one line, for searching. The input stays in place
          // (transparent) underneath, so a click anywhere in the box still lands on it.
          className={
            selected
              ? cn(
                  "h-auto min-h-10",
                  "[&:not(:focus-within)_[data-slot=input-group-control]]:absolute [&:not(:focus-within)_[data-slot=input-group-control]]:inset-0 [&:not(:focus-within)_[data-slot=input-group-control]]:text-transparent",
                )
              : undefined
          }
        >
          {selected && (
            <span
              aria-hidden
              data-slot="search-select-value"
              className="pointer-events-none order-first flex-1 py-2 pr-2 pl-3 text-base wrap-break-word whitespace-normal md:text-sm [:focus-within>&]:hidden"
            >
              {selected.label}
            </span>
          )}
        </ComboboxInput>
        <ComboboxContent>
          <ComboboxEmpty>
            {canCreate ? (
              <Button
                size="sm"
                variant="ghost"
                className="w-full justify-start"
                disabled={creating}
                onClick={() => void create()}
              >
                + {createLabel(typed)}
              </Button>
            ) : loading ? (
              "Searching…"
            ) : (
              emptyText
            )}
          </ComboboxEmpty>
          <ComboboxList>
            {(o: SearchSelectOption) => (
              <ComboboxItem key={o.value} value={o} disabled={o.disabled}>
                {o.icon != null && <OptionIcon icon={o.icon} />}
                {/* Wraps: a long project or company name is read in full, never cut to "WT/PROJECT/26…". */}
                <span className="min-w-0 flex-1 wrap-break-word whitespace-normal">
                  {coerceOptionText(o.label)}
                </span>
              </ComboboxItem>
            )}
          </ComboboxList>
          {onSearch && hasMore && (
            <p className="border-t px-3 py-2 text-xs text-muted-foreground">
              More matches exist — keep typing to narrow the list.
            </p>
          )}
          {!onSearch && matches > limit && (
            <p className="border-t px-3 py-2 text-xs text-muted-foreground">
              Showing {limit} of {matches} — type to narrow the list.
            </p>
          )}
        </ComboboxContent>
      </Combobox>
      {error ? (
        <FieldError id={errorId}>{error}</FieldError>
      ) : hint ? (
        <FieldDescription id={hintId}>{hint}</FieldDescription>
      ) : null}
    </Field>
  );
}
