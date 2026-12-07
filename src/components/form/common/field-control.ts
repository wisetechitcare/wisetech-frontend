import type { FieldError } from "react-hook-form";

/** Pill shape — same as kit Input / Person Picker (rounded-4xl). */
export const FIELD_CONTROL_RADIUS = "rounded-4xl";
/** Dropdown / popover menus. */
export const FIELD_MENU_RADIUS = "rounded-2xl";
/** Selected chips inside Combobox / multi pickers. */
export const FIELD_CHIP_RADIUS = "rounded-4xl";
/** Multi-line text areas (soft pill, not capsule). */
export const FIELD_TEXTAREA_RADIUS = "rounded-2xl";

export function resolveFieldHint(
  hint?: string,
  error?: boolean | FieldError
): string | undefined {
  // Error message takes priority: when validation fires the error text replaces the hint.
  // Falls back to hint when there is no error message (error=true, or no error at all).
  if (typeof error === "object" && error?.message) {
    return error.message;
  }
  return hint;
}

export function hasFieldError(error?: boolean | FieldError): boolean {
  return typeof error === "boolean" ? error : Boolean(error);
}

/** A React Hook Form error as kit FieldShell props: the invalid flag and its message, if it has one. */
export function shellErrorProps(error?: boolean | FieldError): { invalid: boolean; error?: string } {
  return {
    invalid: hasFieldError(error),
    error: typeof error === "object" && error ? error.message : undefined,
  };
}
