import { useEffect, useState } from "react";
import { FolderPlus } from "lucide-react";

import { FormDialog } from "@/ds/patterns/form-dialog";
import { Item } from "@/ds/ui/item";
import { cn } from "@/ds/lib/utils";

import LeadWizardModal from "./LeadWizardModal";
import SelectLeadOrganizationDialog from "./SelectLeadOrganizationDialog";
import { fetchAllEmployeesAsync } from "@redux/slices/allEmployees";

interface DetailsModalProps {
  open: boolean;
  onClose: () => void;
  Datas: any[];
  onLeadCreated?: (leadData: any) => void;
  closeDetailsModal?: () => void;
}

const DetailsModal = ({ open, onClose, Datas, onLeadCreated }: DetailsModalProps) => {
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [currentTemplate, setCurrentTemplate] = useState<any | null>(null);
  const [showOrgPicker, setShowOrgPicker] = useState(false);
  const [organizationId, setOrganizationId] = useState<string | null>(null);

  // Picking a template is only half the decision — a lead also needs the
  // organization that supplies its prefix and number series, so the org dialog
  // comes next and the wizard only opens once both are settled. Without this the
  // save would be rejected by the server after the whole form was filled in.
  const handleTemplateClick = (template: any) => {
    setCurrentTemplate(template);
    setShowOrgPicker(true);
  };

  const handleLeadFormClose = () => {
    setShowLeadForm(false);
    setCurrentTemplate(null);
    setOrganizationId(null);
    onClose();
  };

  const handleLeadSubmit = (formData: any) => {
    if (!currentTemplate) return;

    const leadData = {
      ...formData,
      template: currentTemplate.id,
      templateTitle: currentTemplate.title,
    };

    onLeadCreated?.(leadData);
    handleLeadFormClose();
    onClose();
  };

  useEffect(() => {
    fetchAllEmployeesAsync();
  }, []);

  return (
    <>
      <FormDialog
        open={open}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
        title="New Project"
        description="Select a template to start your lead"
        icon={<FolderPlus aria-hidden />}
        size="xl"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Datas.map((template) => {
            const active = hoveredCard === template.id;
            return (
              <Item
                key={template.id}
                render={<button type="button" />}
                className={cn(
                  "relative flex h-full min-h-40 flex-col flex-nowrap items-center justify-center gap-0 rounded-2xl border p-5 text-center transition-all",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  active
                    ? "translate-y-[-2px] border-primary bg-primary/5 shadow-md"
                    : "border-border bg-muted/30 shadow-sm",
                )}
                onClick={() => handleTemplateClick(template)}
                onMouseEnter={() => setHoveredCard(template.id)}
                onMouseLeave={() => setHoveredCard(null)}
                aria-label={`Select ${template.title}`}
              >
                <div
                  className={cn(
                    "mb-2 text-base font-semibold",
                    active ? "text-primary" : "text-foreground",
                  )}
                >
                  {template.title}
                </div>
                <div className="text-sm text-muted-foreground opacity-90">
                  {template.description || " "}
                </div>
                {active ? (
                  <span
                    aria-hidden
                    className="absolute bottom-0 left-1/2 h-0.5 w-3/5 -translate-x-1/2 rounded-sm bg-primary"
                  />
                ) : null}
              </Item>
            );
          })}
        </div>
      </FormDialog>

      {/* Which organization the lead belongs to — asked after the template and
          before the form, for the same reason as on the leads page. */}
      <SelectLeadOrganizationDialog
        open={showOrgPicker}
        onClose={() => {
          setShowOrgPicker(false);
          setCurrentTemplate(null);
        }}
        onContinue={(selectedOrganizationId) => {
          setShowOrgPicker(false);
          setOrganizationId(selectedOrganizationId);
          setShowLeadForm(true);
        }}
      />

      {currentTemplate && organizationId ? (
        <LeadWizardModal
          key={`new-lead-${currentTemplate.id}-${organizationId}`}
          leadTemplateId={currentTemplate.id}
          open={showLeadForm}
          onClose={handleLeadFormClose}
          onSubmit={handleLeadSubmit}
          title={`New ${currentTemplate.title}`}
          initialData={{ ...currentTemplate, title: "" }}
          initialFormData={{ organizationId }}
        />
      ) : null}
    </>
  );
};

export default DetailsModal;
