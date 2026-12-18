import { uploadUserAsset } from "@services/uploader";

import { PROFILE_PHOTO } from "./draft-snapshot";
import type { WizardValues } from "./hire-payload";

export type PickedFiles = Record<string, File>;

/** The profile photo is filed with the person's profile, where the server accepts images only. */
export const uploadCategoryFor = (documentId: string): string =>
  documentId === PROFILE_PHOTO ? "profile" : "onboarding-docs";

/** Stores the picked photo and documents of someone who has a login, and puts their paths in the form's values. */
export const storePickedFiles = async (values: WizardValues, files: PickedFiles, userId: string): Promise<void> => {
  const stored = await Promise.all(Object.entries(files).map(async ([documentId, file]) => {
    const typeName = values.documentFields?.find((field) => field.id === documentId)?.fieldName || documentId;
    const extension = file.name.split(".").pop();
    const baseName = typeName.toLowerCase().replace(/\s+/g, "-");
    const fileName = extension ? `${baseName}.${extension}` : baseName;
    const form = new FormData();
    form.append("file", file);
    const { data } = await uploadUserAsset(form, userId, fileName, uploadCategoryFor(documentId));
    return { documentId, path: data.path as string, fileName };
  }));
  const photo = stored.find(({ documentId }) => documentId === PROFILE_PHOTO);
  if (photo) values.avatar = photo.path;
  values.documentInfo = (values.documentInfo ?? []).map((row) => {
    const file = stored.find(({ documentId }) => documentId === row.documentId);
    return file ? { ...row, path: file.path, fileName: file.fileName } : row;
  });
};
