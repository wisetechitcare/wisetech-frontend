import { useEffect, useId, useState } from "react";
import { NotebookPen } from "lucide-react";

import { FormDialog } from "@/ds/patterns/form-dialog";
import { Field, FieldGroup, FieldLabel } from "@/ds/ui/field";
import { Textarea } from "@/ds/ui/textarea";

import { updateClientCompany, getClientCompanyById } from "@services/companies";
import { Company } from "@models/companies";
import eventBus from "@utils/EventBus";

const NoteModal = ({
  show,
  onClose,
  companyId,
}: {
  show: boolean;
  onClose: () => void;
  companyId: string;
}) => {
  const formId = useId();
  const [note, setNote] = useState("");
  const [baseline, setBaseline] = useState("");
  const [response, setResponse] = useState<Company | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!show || !companyId) return;
    let cancelled = false;
    const fetchCompany = async () => {
      try {
        const res = await getClientCompanyById(companyId);
        if (cancelled) return;
        const next = res?.data?.company?.note || "";
        setNote(next);
        setBaseline(next);
        setResponse(res?.data?.company || null);
      } catch (error) {
        console.error("Failed to fetch company", error);
      }
    };
    void fetchCompany();
    return () => {
      cancelled = true;
    };
  }, [show, companyId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const updatedCompany = {
        ...response,
        note,
      };
      await updateClientCompany(companyId, updatedCompany);
      eventBus.emit("companyCreated");
      onClose();
    } catch (error) {
      console.error("Failed to update note", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <FormDialog
      open={show}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Notes"
      description="Company notes shown on the CRM record"
      icon={<NotebookPen aria-hidden />}
      size="sm"
      formId={formId}
      submitLabel={loading ? "Updating…" : "Update"}
      submitting={loading}
      hasUnsavedChanges={note !== baseline}
    >
      <form id={formId} noValidate className="space-y-4" onSubmit={handleSubmit}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="company-note">Notes</FieldLabel>
            <Textarea
              id="company-note"
              name="note"
              rows={5}
              placeholder="Enter notes"
              disabled={loading}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
        </FieldGroup>
      </form>
    </FormDialog>
  );
};

export default NoteModal;
