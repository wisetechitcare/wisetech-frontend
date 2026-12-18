type DocumentType = { id?: string; fieldName?: string };
type DocumentRow = { documentId?: string; path?: string; identityNumber?: string; createdAt?: string };

interface IdentityFormValues {
  documentFields?: DocumentType[];
  documentInfo?: DocumentRow[];
  aadharNumber?: string;
  aadharCardPath?: string;
  panNumber?: string;
  panCardPath?: string;
}

const latestRow = (values: IdentityFormValues, typeName: string): DocumentRow | undefined => {
  const typeId = values.documentFields?.find(
    (type) => type?.fieldName?.toLowerCase().replace(/\s+/g, "") === typeName
  )?.id;
  if (!typeId) return undefined;
  const time = (row: DocumentRow) => new Date(row.createdAt ?? 0).getTime() || 0;
  return (values.documentInfo ?? [])
    .filter((row) => row?.documentId === typeId)
    .sort((a, b) => time(b) - time(a))[0];
};

/**
 * The Aadhaar and PAN the employee record keeps beside the uploaded documents.
 * Call it after the uploads: they are what puts the new path on the document row.
 */
export const identityFromDocuments = (values: IdentityFormValues) => {
  const aadhar = latestRow(values, "aadharcard");
  const pan = latestRow(values, "pancard");
  return {
    aadharNumber: aadhar ? aadhar.identityNumber : values.aadharNumber,
    aadharCardPath: aadhar ? aadhar.path : values.aadharCardPath,
    panNumber: pan ? pan.identityNumber : values.panNumber,
    panCardPath: pan ? pan.path : values.panCardPath,
  };
};
