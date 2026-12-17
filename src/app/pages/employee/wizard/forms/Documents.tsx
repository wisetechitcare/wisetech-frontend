import { FileCheck2, FileText } from "lucide-react";
import FileInput from "@app/modules/common/inputs/FileInput";
import ObUploadStatus from "../components/ObUploadStatus";
import { WtFieldFormik } from "@app/modules/common/components/ui";

/**
 * One configured onboarding document type, rendered as an ATTACHMENT FIELD.
 *
 * The type itself (its name, and whether it carries an identity number) is
 * configuration owned by Company → Onboarding Docs; this component only collects
 * what the employee supplies against it. So the row is presented as a labelled
 * attachment card — name, optional number, dropzone, attached/pending state —
 * rather than the three bare columns it used to be, where a type with no identity
 * number still got an empty text box holding a "-" placeholder.
 */
function Documents({ formikProps, index, setFile, removeFile, uploadState }: any) {
    const { values: { documentFields, documentInfo }, setFieldValue } = formikProps;
    const docField = documentFields[index];

    // Row order follows the configured list (OnboardingWorkspace keeps them
    // aligned), but match on documentId anyway so a legacy record saved in a
    // different order still finds its own row instead of another type's.
    let documentInfoIndex = documentInfo?.findIndex((doc: any) => doc.documentId === docField.id);
    if (documentInfoIndex === -1) {
        documentInfoIndex = index;
    }

    const element = documentInfo?.[documentInfoIndex];
    const { id, fieldName, hasIdentityNumber } = docField;
    const isAttached = Boolean(element?.path || element?.fileName);

    const identityFieldPath = `documentInfo[${documentInfoIndex}].identityNumber`;

    // The host stores the file: at once for an onboarding case, on save otherwise. Writing
    // the name into the row now is what makes the card, the "Attached" badge and the summary
    // count agree with the field.
    const handleSelect = (docId: string, file: File) => {
        setFieldValue(`documentInfo[${documentInfoIndex}].fileName`, file.name);
        setFile(docId, file);
    };

    // Removing has to clear BOTH sides or it only looks removed: the saved row still
    // carries path/fileName (so the card keeps showing the old file, and the save
    // writes it straight back), and a file picked in this session is still queued in
    // the host's pending-upload map. The row keeps its `id`, so the save updates it to
    // empty rather than leaving the attachment on the record.
    const handleRemove = () => {
        setFieldValue(`documentInfo[${documentInfoIndex}].path`, "");
        setFieldValue(`documentInfo[${documentInfoIndex}].previewUrl`, "");
        setFieldValue(`documentInfo[${documentInfoIndex}].fileName`, "");
        removeFile?.(id);
    };

    return (
        <div className="ob-doc-card">
            <div className="ob-doc-card-head">
                {/* lucide, matching the icons inside the upload field below — the
                    Bootstrap icon font renders at a different optical weight and looked
                    like a stray mark beside them. The glyph doubles as the state cue:
                    a plain document until something is on file, a checked one after. */}
                <span className={`ob-doc-card-icon${isAttached ? " is-attached" : ""}`} aria-hidden>
                    {isAttached ? <FileCheck2 size={16} /> : <FileText size={16} />}
                </span>
                {/* The type's name comes from Onboarding Docs — it names the card, while
                    the inputs below carry their own labels. */}
                <span className="ob-doc-card-name">{fieldName}</span>
                <span className={`ob-doc-card-state${isAttached ? " is-attached" : ""}`}>
                    {isAttached ? "Attached" : "Not attached"}
                </span>
            </div>

            <div className={`ob-doc-card-body${hasIdentityNumber ? "" : " is-file-only"}`}>
                {hasIdentityNumber && (
                    <WtFieldFormik
                        name={identityFieldPath}
                        label="Document Number"
                        placeholder="Enter number"
                    />
                )}

                <div className="ob-doc-card-file">
                    <FileInput
                        placeholder="Document"
                        documentId={id}
                        setFile={handleSelect}
                        onRemove={handleRemove}
                        existingDocument={element}
                        fieldName={fieldName}
                        onboardingStyle
                    />
                    {uploadState && <ObUploadStatus state={uploadState} />}
                </div>
            </div>
        </div>
    );
}

export default Documents;
