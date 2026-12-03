/**
 * Attendance settings dialog. The form inside is still the existing Other Settings screen.
 */
import { Settings } from "lucide-react";
import { FormDialog } from "@/ds/patterns/form-dialog";
import OtherSettings from "./OtherSettings";

interface OtherSettingsModalProps {
  open: boolean;
  onClose: () => void;
  mountKey: number;
  /** Inheritance scope (group → org → branch) the settings are read from and written to. */
  scope?: { companyId?: string; branchId?: string };
}

export function OtherSettingsModal({ open, onClose, mountKey, scope }: OtherSettingsModalProps) {
  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
      title="Attendance Settings"
      description="Control policies, distance limits, on-site rules, and attendance request windows"
      icon={<Settings aria-hidden />}
      size="lg"
    >
      <OtherSettings key={mountKey} scope={scope} />
    </FormDialog>
  );
}

export default OtherSettingsModal;
