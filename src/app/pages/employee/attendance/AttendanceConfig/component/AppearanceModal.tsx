/**
 * Appearance settings dialog. The colour form inside is still the existing Appearance screen.
 */
import { Palette } from "lucide-react";
import { FormDialog } from "@/ds/patterns/form-dialog";
import Appearance from "./Appearance";

interface AppearanceModalProps {
  open: boolean;
  onClose: () => void;
}

export function AppearanceModal({ open, onClose }: AppearanceModalProps) {
  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
      title="Appearance Settings"
      description="Customize status colors for attendance, leave types, charts, and working patterns"
      icon={<Palette aria-hidden />}
      size="xl"
    >
      <Appearance showAppearanceModal={(v) => { if (!v) onClose(); }} />
    </FormDialog>
  );
}

export default AppearanceModal;
