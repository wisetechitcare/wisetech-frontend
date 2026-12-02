import React from "react";
import { SlidersHorizontal } from "lucide-react";

import { FormDialog } from "@/ds/patterns/form-dialog";

import CompanyChartSettingsForm from "./CompanyChartSettingsForm";

interface CompanyChartSettingsModalProps {
  show: boolean;
  onHide: () => void;
}

const CompanyChartSettingsModal: React.FC<CompanyChartSettingsModalProps> = ({
  show,
  onHide,
}) => (
  <FormDialog
    open={show}
    onOpenChange={(open) => {
      if (!open) onHide();
    }}
    title="Company Chart Settings"
    description="Toggle which company overview charts are shown"
    icon={<SlidersHorizontal aria-hidden />}
    size="lg"
  >
    <CompanyChartSettingsForm onSaveSuccess={onHide} />
  </FormDialog>
);

export default CompanyChartSettingsModal;
