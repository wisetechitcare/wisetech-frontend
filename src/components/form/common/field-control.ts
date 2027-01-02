import type { FieldError } from "react-hook-form";

/** Pill shape — same as kit Input / Person Picker (rounded-4xl). */
export const FIELD_CONTROL_RADIUS = "rounded-4xl";
/** Dropdown / popover menus. */
export const FIELD_MENU_RADIUS = "rounded-2xl";
/** Selected chips inside Combobox / multi pickers. */
export const FIELD_CHIP_RADIUS = "rounded-4xl";
/** Multi-line text areas: the corner a 44px pill shows, so it matches the fields around it. */
export const FIELD_TEXTAREA_RADIUS = "rounded-[1.375rem]";
/** The fill of Input and NumberField, over the kit's grey one, so every field looks the same. */
export const FIELD_CONTROL_SURFACE = "bg-transparent shadow-theme-xs dark:bg-gray-900";

export function resolveFieldHint(
  hint?: string,
  error?: boolean | FieldError,
): string | undefined {
  const errorMessage =
    typeof error === "object" && error ? error.message : undefined;
  return errorMessage || hint;
}

export function hasFieldError(error?: boolean | FieldError): boolean {
  return typeof error === "boolean" ? error : Boolean(error);
}
