/**
 * Daily shift dialog. The form inside is still the existing Daily Shift Time screen.
 */
import { CalendarPlus } from "lucide-react";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { Badge } from "@/ds/ui/badge";
import DailyShiftTime from "./DailyShiftTime";

interface DailyShiftTimeModalProps {
  open: boolean;
  onClose: () => void;
  /** Remount key so the form always reinitialises with fresh data on open */
  mountKey: number;
  /** Scope passed down to DailyShiftTime (companyId or branchId) */
  scope?: { companyId?: string; branchId?: string };
  scopeLabel?: string;
  canEdit?: boolean;
}

export function DailyShiftTimeModal({
  open,
  onClose,
  mountKey,
  scope = {},
  scopeLabel,
  canEdit = true,
}: DailyShiftTimeModalProps) {
  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
      title="Daily Shift Time"
      description="Configure daily check-in / check-out windows, lunch break, and grace periods"
      icon={<CalendarPlus aria-hidden />}
      size="2xl"
    >
      {scopeLabel && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-muted-foreground">Configuring for:</span>
          <Badge variant="info">{scopeLabel}</Badge>
          {!canEdit && (
            <span className="text-sm font-semibold text-destructive">
              You don&apos;t have permission to edit (view only).
            </span>
          )}
        </div>
      )}
      <DailyShiftTime key={`${mountKey}-${scope.branchId ?? scope.companyId ?? "org"}`} scope={scope} />
    </FormDialog>
  );
}

export default DailyShiftTimeModal;
