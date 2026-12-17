import { safeJsonParse } from "@utils/safeJson";

import type { WizardValues } from "./hire-payload";

/**
 * The create form kept in this browser tab, used only while `ONBOARDING_CASES` is off. Delete this file with the
 * flag: a case keeps the form on the server.
 */

const DRAFT_KEY = "employee-onboarding-draft";
const PHOTO_KEY = "employee-onboarding-draft-photo";
/** sessionStorage holds about 5 MB for the whole site, shared with the form itself. */
const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

interface DraftPhoto { name: string; type: string; dataUrl: string }

/** Storage can be full or blocked; the form works without it. */
const ignoringStorageErrors = (write: () => void) => {
  try { write(); } catch { /* not kept */ }
};

const hasValue = (value: unknown) =>
  typeof value === "boolean" ? value : Array.isArray(value) ? value.length > 0 : String(value ?? "").trim() !== "";

/** Written by the form when it opens, not by a person. */
const SYSTEM_POPULATED_KEYS = new Set(["documentFields", "leaveAllocations"]);
/** `rowId` is new on every open, so it never matches. */
const comparable = (value: unknown) => JSON.stringify(value, (key, inner) => (key === "rowId" ? undefined : inner));

/** Whether someone entered something, rather than the form having filled itself in. */
export const isMeaningfulDraft = (draft: WizardValues | null | undefined, blank: WizardValues): draft is WizardValues =>
  Boolean(draft) && typeof draft === "object" && Object.entries(draft as WizardValues).some(([key, value]) =>
    !SYSTEM_POPULATED_KEYS.has(key) && hasValue(value) && (!(key in blank) || comparable(value) !== comparable(blank[key])));

const clearValues = () => ignoringStorageErrors(() => sessionStorage.removeItem(DRAFT_KEY));

export const loadBrowserDraft = (blank: WizardValues): WizardValues | null => {
  const stored: WizardValues | null = safeJsonParse(sessionStorage.getItem(DRAFT_KEY) ?? "", null);
  if (isMeaningfulDraft(stored, blank)) return stored;
  if (stored) clearValues();
  return null;
};

export const saveBrowserDraft = (values: WizardValues, blank: WizardValues) => {
  // A blank form is never kept: that brought the "Restored your unsaved draft" notice back after a discard.
  if (!isMeaningfulDraft(values, blank)) return clearValues();
  ignoringStorageErrors(() => sessionStorage.setItem(DRAFT_KEY, JSON.stringify(values)));
};

export const clearBrowserDraft = () => ignoringStorageErrors(() => {
  sessionStorage.removeItem(DRAFT_KEY);
  sessionStorage.removeItem(PHOTO_KEY);
  localStorage.removeItem(DRAFT_KEY);
});

const asDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

/** The photo is small and picked first, so it is worth keeping. Documents would fill the storage. */
export const saveBrowserPhoto = async (file: File) => {
  if (file.size > PHOTO_MAX_BYTES) return;
  const photo: DraftPhoto = { name: file.name, type: file.type, dataUrl: await asDataUrl(file).catch(() => "") };
  if (photo.dataUrl) ignoringStorageErrors(() => sessionStorage.setItem(PHOTO_KEY, JSON.stringify(photo)));
};

export const clearBrowserPhoto = () => ignoringStorageErrors(() => sessionStorage.removeItem(PHOTO_KEY));

/** The kept photo as a File again, so saving uploads it like one just picked. */
export const loadBrowserPhoto = (): { file: File; dataUrl: string } | null => {
  const photo: DraftPhoto | null = safeJsonParse(sessionStorage.getItem(PHOTO_KEY) ?? "", null);
  if (!photo?.dataUrl) return null;
  try {
    const bytes = Uint8Array.from(atob(photo.dataUrl.split(",")[1] || ""), (char) => char.charCodeAt(0));
    return { dataUrl: photo.dataUrl, file: new File([bytes], photo.name || "profile-photo", { type: photo.type || "image/jpeg" }) };
  } catch {
    return null;
  }
};
