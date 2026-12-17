import { toWireDate } from "@utils/dateFormats";
import type { FormSnapshot } from "@/lib/onboarding/case-session";
import type { StoredFile } from "@services/onboarding";

import { hasDocumentInfo, type WizardValues } from "./hire-payload";

export const PROFILE_PHOTO = "userProfilePicture";

/** Filled in from configuration each time the form opens, so it is neither stored nor a change. */
const CONFIGURATION_KEYS = new Set(["documentFields"]);
const isStored = (key: string) => key !== "previewUrl" && !CONFIGURATION_KEYS.has(key);

export const draftSnapshot = (values: WizardValues): FormSnapshot => ({
  values: JSON.parse(JSON.stringify(values, (key, value) => (isStored(key) ? value : undefined))),
  personName: `${values.firstName ?? ""} ${values.lastName ?? ""}`.trim() || null,
  expectedJoiningDate: /^\d{4}-\d{2}-\d{2}/.test(String(values.dateOfJoining ?? ""))
    ? toWireDate(String(values.dateOfJoining)) || null
    : null,
});

/**
 * Equal for equal forms. What the form fills in by itself (a row per document type, leave types) does not count, and
 * neither does field order: the database returns JSON in an order of its own.
 */
export const draftFingerprint = (values: WizardValues): string => {
  const entered = {
    ...draftSnapshot(values).values,
    leaveAllocations: undefined,
    documentInfo: (values.documentInfo ?? []).filter(hasDocumentInfo).map((row) => ({ ...row, previewUrl: undefined })),
  };
  return JSON.stringify(entered, (_key, value: unknown) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value);
};

/** One name per document type: replacing a file overwrites it, and two types never share one. */
export const documentUploadName = (documentId: string, typeName = ""): string => {
  if (documentId === PROFILE_PHOTO) return "profile-photo";
  const slug = typeName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `${slug || "document"}-${documentId.slice(0, 8)}`;
};

/**
 * The form fields that change when a picked file has been stored. Field by field, never a whole list: two uploads
 * can finish before the form renders again.
 */
export const storedFileFields = (
  values: WizardValues, documentId: string, { path, previewUrl }: StoredFile, fileName: string,
): Record<string, string | undefined> => {
  if (documentId === PROFILE_PHOTO) return { avatar: path };
  const index = (values.documentInfo ?? []).findIndex((row) => row.documentId === documentId);
  if (index < 0) return {};
  const row = `documentInfo[${index}]`;
  return { [`${row}.path`]: path, [`${row}.previewUrl`]: previewUrl, [`${row}.fileName`]: fileName };
};

/** Names of files that show as attached but were never stored, so the hire would lose them without a word. */
export const filesNotUploaded = (values: WizardValues): string[] => {
  const rows = [
    ...(values.documentInfo ?? []).map(({ fileName, path }) => ({ fileName, path })),
    ...[...(values.educationalInfo ?? []), values.bankInfo ?? {}].map(({ fileName, filePath }) => ({ fileName, path: filePath })),
  ];
  return rows.filter(({ fileName, path }) => fileName && !path).map(({ fileName }) => String(fileName));
};
