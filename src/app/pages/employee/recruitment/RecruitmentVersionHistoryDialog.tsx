import { History } from "lucide-react";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { VersionHistory } from "@modules/audit/VersionHistory";
import type { AuditEntityType } from "@modules/audit/audit.service";

interface Props {
    open: boolean;
    onClose: () => void;
    type: AuditEntityType;
    id: string;
    title?: string;
    /** Admins see unmasked sensitive values + Reset. Default false (matches LeadOverview). */
    isAdmin?: boolean;
}

/**
 * Per-record Change Intelligence timeline for recruitment entities.
 * Reuses the shared VersionHistory surface (same as Lead overview).
 */
export default function RecruitmentVersionHistoryDialog({
    open,
    onClose,
    type,
    id,
    title = "Version History",
    isAdmin = false,
}: Props) {
    return (
        <FormDialog
            open={open}
            onOpenChange={(next) => !next && onClose()}
            title={title}
            icon={<History />}
        >
            {id ? <VersionHistory type={type} id={id} isAdmin={isAdmin} /> : null}
        </FormDialog>
    );
}
