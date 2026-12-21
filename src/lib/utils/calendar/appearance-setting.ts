import { APPEARANCE_DEFAULTS, REPLACED_MODULES } from "@/lib/constants/calendar/appearance-defaults";

/** One saved module. The oldest rows kept their switch under the module's own name instead of `enabled`. */
export interface SavedAppearance {
  enabled?: boolean;
  color?: string;
  icon?: string;
  label?: string;
  [oldSwitch: string]: unknown;
}

export interface Appearance {
  enabled: boolean;
  color: string;
  icon: string;
  label: string;
}

/** The module's appearance: what was saved, else its default. `saved` is keyed by module. */
export const resolveAppearance = (module: string, saved: Record<string, SavedAppearance | undefined>): Appearance => {
  const defaults = APPEARANCE_DEFAULTS[module] ?? {};
  const row = saved[module] ?? {};
  const oldSwitch = typeof row[module] === "boolean" ? (row[module] as boolean) : undefined;
  const isReplacedShown = REPLACED_MODULES[module]?.some((old) => saved[old]?.enabled === true) || undefined;
  const enabled = row.enabled ?? oldSwitch ?? isReplacedShown ?? defaults.enabled ?? true;
  const isAlwaysDrawn = defaults.enabled === undefined;
  return {
    enabled,
    // An always-drawn colour that was switched off on the old form is drawn in its default.
    color: ((enabled || !isAlwaysDrawn) && row.color) || defaults.color || "",
    icon: row.icon || defaults.icon || "",
    label: row.label?.trim() || defaults.label || "",
  };
};

/** The modules to read for `modules`, with the ones they replaced. */
export const modulesToRead = (modules: string[]): string[] =>
  [...new Set(modules.flatMap((module) => [module, ...(REPLACED_MODULES[module] ?? [])]))];
