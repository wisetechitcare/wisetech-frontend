import { useRef, useState, type ChangeEvent } from "react";
import { Building2, Eye, ImageUp, Trash2, Undo2 } from "lucide-react";

import Button from "@/components/common/button/Button";
import { ButtonVariant } from "@/components/common/button/button-variants";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { Input } from "@/ds/ui/input";

import { cn } from "@/lib/utils";

interface CompanyLogoFieldProps {
  /** Unique on the page: the sub-company form opens on top of the company form. */
  id: string;
  /** What the form shows now: the stored logo, or a local preview of the picked file. */
  logo: string | null;
  /** The logo stored on the record, which Cancel goes back to. */
  savedLogo: string | null;
  fileName?: string;
  /** A picked file with its preview, the saved logo restored (no file), or nothing. Saved with the form. */
  onChange: (logo: string | null, file: File | null) => void;
}

/** A company's logo: upload or change, preview, remove, and cancel an unsaved change. */
export const CompanyLogoField = ({ id, logo, savedLogo, fileName, onChange }: CompanyLogoFieldProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewOpen, setPreviewOpen] = useState<boolean>(false);

  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onChange(URL.createObjectURL(file), file);
    // So the same file can be picked again after Remove or Cancel.
    e.target.value = "";
  };

  return (
    <div className="crm-avatar-wrap">
      <label htmlFor={id} className={cn("crm-avatar-circle", logo && "has-image")} title="Upload company logo">
        {logo ? (
          <img src={logo} alt="Company logo" />
        ) : (
          <span className="crm-avatar-placeholder">
            <Building2 className="size-8" aria-hidden />
            <span>Add logo</span>
          </span>
        )}
      </label>
      <div className="crm-avatar-actions">
        <div className="flex flex-wrap gap-2">
          <Button variant={ButtonVariant.OUTLINE} onClick={() => inputRef.current?.click()} startIcon={<ImageUp aria-hidden />}>
            {logo ? "Change logo" : "Upload logo"}
          </Button>
          {logo && (
            <>
              <Button variant={ButtonVariant.TINTED} onClick={() => setPreviewOpen(true)} startIcon={<Eye aria-hidden />}>
                Preview
              </Button>
              <Button variant={ButtonVariant.TINTED} className="[--tint:var(--cta-danger)]" onClick={() => onChange(null, null)} startIcon={<Trash2 aria-hidden />}>
                Remove
              </Button>
            </>
          )}
          {savedLogo && logo !== savedLogo && (
            <Button variant={ButtonVariant.OUTLINE} onClick={() => onChange(savedLogo, null)} startIcon={<Undo2 aria-hidden />}>
              Cancel
            </Button>
          )}
        </div>
        <span className="crm-avatar-hint">
          {savedLogo && !logo ? "The logo is removed when you save." : fileName || "PNG or JPG · shown on company lists"}
        </span>
      </div>
      <Input ref={inputRef} type="file" id={id} accept="image/*" onChange={pick} className="hidden" />
      <FormDialog open={previewOpen && !!logo} onOpenChange={setPreviewOpen} title="Company Logo" icon={<Eye />} size="lg" footer={null}>
        {logo && <img src={logo} alt="Company logo, full size" className="mx-auto max-h-96 max-w-full object-contain" />}
      </FormDialog>
    </div>
  );
};
