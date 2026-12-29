import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@app/modules/common/components/ui";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { SearchSelect } from "@/ds/patterns/search-select";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import { Briefcase, Info } from "lucide-react";
import { queryKeys } from "@/lib/queryKeys";
import { apiErrorMessage } from "@utils/apiError";
import { createApplication, getApplications, getRequisitions, type JobRequisition } from "@services/recruitment";
import { isRoleOpenForCandidates } from "@utils/requisitions";
import { EmailToggle, useNewApplicationHasEmail } from "./EmailToggle";

/**
 * Put someone already on file into a role.
 *
 * Roles they are already in are left out of the list; the server refuses a duplicate either way.
 * Blacklisted candidates are refused by the API (CANDIDATE_BLACKLISTED).
 */
interface Props {
    open: boolean;
    onClose: () => void;
    applicantId: string;
    applicantName: string;
    companyId?: string;
    onAdded?: () => void;
}

export function AddToRoleDialog({ open, onClose, applicantId, applicantName, companyId, onAdded }: Props) {
    const qc = useQueryClient();
    const [requisitionId, setRequisitionId] = useState("");
    const [notify, setNotify] = useState(false);
    const hasEmail = useNewApplicationHasEmail();
    useEffect(() => { if (open) { setRequisitionId(""); setNotify(false); } }, [open]);

    const { data: requisitions = [], isLoading: rolesLoading } = useQuery({
        queryKey: queryKeys.recruitment.requisitions(companyId),
        queryFn: () => getRequisitions(companyId),
        enabled: open,
    });
    const { data: theirApplicationPage, isLoading: appsLoading } = useQuery({
        queryKey: queryKeys.recruitment.applications({ applicantId }),
        queryFn: () => getApplications({ applicantId }),
        enabled: open,
    });
    const theirApplications = theirApplicationPage?.items ?? [];

    const alreadyIn = useMemo(() => new Set(theirApplications.map((a) => a.requisitionId).filter(Boolean) as string[]), [theirApplications]);
    const available = useMemo(
        () => requisitions.filter((r: JobRequisition) => isRoleOpenForCandidates(r) && !alreadyIn.has(r.id)),
        [requisitions, alreadyIn],
    );
    const loading = rolesLoading || appsLoading;
    const role = available.find((r) => r.id === requisitionId);

    const addMut = useMutation({
        mutationFn: () => createApplication({ applicantId, requisitionId, notify }, companyId),
        onSuccess: () => {
            toast({ icon: "success", title: `${applicantName} added to "${role?.title ?? "the role"}"` });
            qc.invalidateQueries({ queryKey: queryKeys.recruitment.all });
            onAdded?.();
            onClose();
        },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not add them to the role") }),
    });

    return (
        <FormDialog
            open={open}
            onOpenChange={(next) => { if (!next) onClose(); }}
            size="sm"
            icon={<Briefcase />}
            title="Add to a Role"
            description={applicantName}
            formId="add-to-role"
            submitLabel="Add to Role"
            submitting={addMut.isPending}
            submitDisabled={!requisitionId || addMut.isPending}
            hasUnsavedChanges={requisitionId !== "" || notify}
        >
            <form
                id="add-to-role"
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    if (requisitionId && !addMut.isPending) addMut.mutate();
                }}
            >
                {!loading && available.length === 0 && (
                    <Alert variant="info">
                        <Info aria-hidden />
                        <AlertDescription>
                            No approved roles with open seats left to add them to.
                        </AlertDescription>
                    </Alert>
                )}
                <SearchSelect
                    id="add-to-role-requisition"
                    label="Role"
                    required
                    value={requisitionId}
                    onValueChange={(value) => setRequisitionId(value ?? "")}
                    options={available.map((r) => ({ value: r.id, label: r.prefix ? `${r.prefix} · ${r.title}` : r.title }))}
                    placeholder={loading ? "Loading roles…" : available.length ? "Choose an approved role" : "No roles left to add them to"}
                    disabled={loading || addMut.isPending || !available.length}
                    hint="Approved, open roles they are not already in."
                />
                {hasEmail && <EmailToggle checked={notify} onChange={setNotify} label="Email the candidate" />}
                {alreadyIn.size > 0 && (
                    <p className="text-[12.5px] text-muted-foreground">
                        Already in {alreadyIn.size === 1 ? "1 role" : `${alreadyIn.size} roles`}.
                    </p>
                )}
            </form>
        </FormDialog>
    );
}

export default AddToRoleDialog;
