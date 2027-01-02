import { useFormikContext } from "formik";
import { FileText, FolderOpen, Info } from "lucide-react";
import { APPLICANT_DOC_HINT, DOCUMENT_ACCEPT, MAX_APPLICANT_DOC_BYTES, RESUME_ACCEPT, RESUME_HINT, validateDocumentFile } from "@utils/fileValidation";
import { EmptyState } from "@/ds/patterns/empty-state";
import { FileField } from "@/ds/patterns/file-field";
import { FormikTextField } from "@/ds/patterns/formik-fields";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import type { OnboardingSectionsProps } from "../forms/onboarding/OnboardingSections";
import type { CandidateFormValues } from "./candidateProfile";
import { FormCard } from "./FormCard";

/**
 * Candidate Documents leaf — resume and identity documents, on the kit File Field.
 */

interface DocFieldRow {
  id: string;
  fieldName: string;
  hasIdentityNumber?: boolean;
}

interface Props extends OnboardingSectionsProps {
  resumeFile: File | null;
  onResumeFile: (file: File | null) => void;
  existingResumeName?: string | null;
  disabled?: boolean;
}

function CandidateIdentityDocRow({
  docField,
  index,
  setFile,
  removeFile,
  disabled,
}: {
  docField: DocFieldRow;
  index: number;
  setFile: OnboardingSectionsProps["setFile"];
  removeFile?: OnboardingSectionsProps["removeFile"];
  disabled?: boolean;
}) {
  const { values, setFieldValue } = useFormikContext<CandidateFormValues>();
  const documentInfo = Array.isArray(values.documentInfo) ? values.documentInfo : [];

  let documentInfoIndex = documentInfo.findIndex((doc) => doc.documentId === docField.id);
  if (documentInfoIndex === -1) documentInfoIndex = index;

  const element = documentInfo[documentInfoIndex];
  const { id, fieldName, hasIdentityNumber } = docField;
  const identityFieldPath = `documentInfo[${documentInfoIndex}].identityNumber`;

  return (
    <div className="flex flex-col gap-3 py-5 first:pt-0 last:pb-0">
      <FileField
        id={`candidate-doc-${id}`}
        label={fieldName}
        accept={DOCUMENT_ACCEPT}
        validate={(file) => validateDocumentFile(file, { maxBytes: MAX_APPLICANT_DOC_BYTES })}
        hint={APPLICANT_DOC_HINT}
        disabled={disabled}
        fileName={element?.fileName || element?.path?.split("/").pop()}
        viewUrl={(element as { previewUrl?: string } | undefined)?.previewUrl || element?.path}
        onPick={(file) => {
          void setFieldValue(`documentInfo[${documentInfoIndex}].fileName`, file.name);
          setFile(id, file);
        }}
        onRemove={() => {
          void setFieldValue(`documentInfo[${documentInfoIndex}].path`, "");
          void setFieldValue(`documentInfo[${documentInfoIndex}].fileName`, "");
          removeFile?.(id);
        }}
      />
      {hasIdentityNumber && (
        <FormikTextField name={identityFieldPath} label={`${fieldName} Number`} disabled={disabled} />
      )}
    </div>
  );
}

export function CandidateDocumentsSection({
  resumeFile,
  onResumeFile,
  existingResumeName,
  disabled,
  setFile,
  removeFile,
}: Props) {
  const { values } = useFormikContext<CandidateFormValues>();
  const documentFields = (Array.isArray(values.documentFields) ? values.documentFields : []) as DocFieldRow[];

  return (
    <div className="flex flex-col gap-4">
      <FormCard icon={<FileText />} tone="slate" title="Resume">
        <FileField
          id="candidate-resume-upload"
          label="Resume"
          accept={RESUME_ACCEPT}
          hint={RESUME_HINT}
          disabled={disabled}
          fileName={resumeFile?.name ?? existingResumeName}
          onPick={onResumeFile}
        />
      </FormCard>

      <FormCard icon={<FolderOpen />} tone="blue" title="Identity documents" description="Aadhaar, PAN and other types from Onboarding Docs — optional until offer.">
        {documentFields.length === 0 ? (
          <EmptyState
            size="sm"
            title="No documents requested"
            description="Nothing is configured for this company yet. Add document types under Organization → Onboarding Docs and they will appear here."
          />
        ) : (
          <>
            <Alert variant="info">
              <Info aria-hidden />
              <AlertDescription>
                Upload each document as a PDF, JPG or PNG file.
              </AlertDescription>
            </Alert>
            <div className="flex flex-col divide-y">
              {documentFields.map((field, index) => (
                <CandidateIdentityDocRow
                  key={field?.id ?? `documentFields-${index}`}
                  docField={field}
                  index={index}
                  setFile={setFile}
                  removeFile={removeFile}
                  disabled={disabled}
                />
              ))}
            </div>
          </>
        )}
      </FormCard>
    </div>
  );
}

export default CandidateDocumentsSection;
