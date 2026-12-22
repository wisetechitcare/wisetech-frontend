import { isImageUrl, parseLucideIcon, SavedIconPrefix } from "@/ds/lib/icons/saved-icon";
import { titleCase } from "@/ds/lib/text";
import {
  ALL_SYSTEM_ICONS,
  ICON_SOURCE_LABEL,
  ICONIFY_API_URL,
  IconPickerSource,
  ONLINE_ICON_LABEL,
} from "@/lib/constants/common/icon-picker";

interface SavedIconDescription {
  source: IconPickerSource;
  label: string;
}

const nameToLabel = (name: string): string => titleCase(name.replace(/-/g, " "));

/** Where a saved icon comes from and a readable name for it: `lucide:piggy-bank` → Lucide, "Piggy Bank". */
export function describeSavedIcon(value: string): SavedIconDescription {
  const lucideIcon = parseLucideIcon(value);
  if (lucideIcon) {
    return { source: IconPickerSource.LUCIDE, label: nameToLabel(lucideIcon.name) };
  }
  if (isImageUrl(value)) {
    const fileName = value.split("?")[0].split("/").pop()?.replace(/\.svg$/, "") ?? "";
    const label = value.startsWith(ICONIFY_API_URL) && fileName ? nameToLabel(fileName) : ONLINE_ICON_LABEL;
    return { source: IconPickerSource.ICONIFY, label };
  }
  const name = value.startsWith(SavedIconPrefix.KT) ? value.slice(SavedIconPrefix.KT.length) : value;
  const systemIcon = ALL_SYSTEM_ICONS.find((icon) => icon.name === name);
  return { source: IconPickerSource.SYSTEM, label: systemIcon?.label ?? nameToLabel(name) };
}

/** One line for a saved icon, e.g. "Lucide · Piggy Bank". */
export function savedIconCaption(value: string): string {
  const { source, label } = describeSavedIcon(value);
  return `${ICON_SOURCE_LABEL[source]} · ${label}`;
}
