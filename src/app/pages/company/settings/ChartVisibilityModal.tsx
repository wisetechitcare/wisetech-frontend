import React from "react";
import { LayoutGrid } from "lucide-react";

import { FormDialog } from "@/ds/patterns/form-dialog";

import ChartVisibilitySettings from "./ChartVisibilitySettings";

/**
 * "Customize Cards Visibility" — the chart on/off list, in a dialog.
 *
 * One component for the three screens that open it (Leads, Leads Overview, Projects Overview).
 * Phones and larger screens share the FormDialog shell (scrollable body, Close in the footer).
 */
const ChartVisibilityModal: React.FC<{
  show: boolean;
  onHide: () => void;
  /** A PROJECT_CHART_SETTINGS_MODAL_TYPE value. */
  type: string;
}> = ({ show, onHide, type }) => (
  <FormDialog
    open={show}
    onOpenChange={(open) => {
      if (!open) onHide();
    }}
    title="Customize Cards Visibility"
    description="Choose which overview cards appear on this screen"
    icon={<LayoutGrid aria-hidden />}
    size="xl"
  >
    <ChartVisibilitySettings type={type} />
  </FormDialog>
);

export default ChartVisibilityModal;
