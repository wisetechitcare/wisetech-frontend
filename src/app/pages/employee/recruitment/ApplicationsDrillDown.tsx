import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Info, Users } from "lucide-react";
import Button from "@/components/common/button/Button";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { EmptyState } from "@/ds/patterns/empty-state";
import { DataTable } from '@/ds/patterns/data-table';

import { Alert, AlertDescription } from "@/ds/ui/alert";
import { queryKeys } from "@/lib/queryKeys";
import { getApplications } from "@services/recruitment";
import { apiErrorMessage } from "@utils/apiError";
import { applicationColumns } from "./applicationColumns";

/**
 * The people behind a number on the overview.
 *
 * Every bar on that page was a dead end: hovering repeated the count you could already
 * read, at exactly the moment someone wants to act. "Four in Interview" is only useful if
 * you can see WHICH four.
 *
 * Composed entirely from things that already existed — a read-only `FormDialog` for the shell,
 * Kit `DataTable` for the grid, `applicationColumns` for what a row looks like. The only
 * new code here is the query and the heading.
 *
 * ONE component for BOTH charts. Stage and source are two filters on the same list, so a
 * second component per chart is how two views of the same records start disagreeing.
 */
export interface ApplicationsDrillDownProps {
    open: boolean;
    onClose: () => void;
    /** What the user clicked, shown as the dialog's heading. */
    title: string;
    /** Exactly one of these is set by the caller. */
    statusId?: string;
    sourceId?: string;
    companyId?: string;
    /**
     * The period the bar was counted in. Without it this listed everyone who had ever reached that
     * stage while the bar behind the dialog counted only the selected period — so the heading said
     * 12 and the table showed 40, and a recruiter had no way to tell which was lying. Audit H8.
     */
    from?: string;
    to?: string;
}

const ApplicationsDrillDown = ({ open, onClose, title, statusId, sourceId, companyId, from, to }: ApplicationsDrillDownProps) => {
    const navigate = useNavigate();
    const filters = {
        ...(statusId ? { statusId } : {}),
        ...(sourceId ? { sourceId } : {}),
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
    };

    const { data: rowPage, isLoading, isError, error, refetch } = useQuery({
        queryKey: queryKeys.recruitment.applications({ companyId, ...filters }),
        queryFn: () => getApplications(filters, companyId),
        // Nothing to fetch until the dialog is open — a closed drill-down must not cost a
        // request on every overview render.
        enabled: open,
    });
    // A drill-down opened from a chart bar is the one place a silent cap does the most damage: the
    // bar says 240 and the list would show 200 with no hint, which reads as the chart being wrong.
    const rows = rowPage?.items ?? [];
    const rowsTruncated = rowPage?.hasMore ?? false;

    // A stage drill-down already says the stage in its heading; repeating it in a column
    // spends width on something the user just clicked.
    const columns = useMemo(
        () => applicationColumns({ omit: statusId ? ["stage"] : [] }),
        [statusId],
    );

    return (
        <FormDialog
            open={open}
            onOpenChange={(next) => { if (!next) onClose(); }}
            size="xl"
            icon={<Users />}
            title={title}
            description={isLoading
                ? "Loading…"
                : isError
                    ? "Could not load"
                    : `${rows.length} ${rows.length === 1 ? "candidate" : "candidates"}`}
        >
            {isError ? (
                <EmptyState
                    variant="error"
                    size="sm"
                    title="Could not load these candidates"
                    description={apiErrorMessage(error, "Check your connection and try again.")}
                    action={<Button onClick={() => refetch()}>Retry</Button>}
                />
            ) : (
                <>
                    {rowsTruncated && (
                        <Alert variant="info" className="mb-3">
                            <Info aria-hidden />
                            <AlertDescription>
                                Showing the first {rows.length}. The bar you clicked counts more than fit one
                                page, so this list is not the whole of it.
                            </AlertDescription>
                        </Alert>
                    )}

                    <DataTable
                        caption={statusId ? "Recruitment By Stage" : "Recruitment By Source"}
                        columns={columns as any}
                        data={rows}
                        getRowId={(r) => r.id}
                        loading={isLoading}
                        stateKey={statusId ? "recruitment.byStage" : "recruitment.bySource"}
                        groupableColumns={false}
                        virtualized
                        virtualMaxHeight="52vh"
                        searchPlaceholder="Search applications…"
                        onRowClick={(app) => {
                            onClose();
                            navigate(`/recruitment/candidates/${app.applicantId}/edit`);
                        }}
                        rowLabel={(app) => {
                            const name = [app.applicant?.firstName, app.applicant?.lastName].filter(Boolean).join(" ").trim();
                            return name ? `Open ${name}` : "Open candidate";
                        }}
                    />
                </>
            )}
        </FormDialog>
    );
};

export default ApplicationsDrillDown;
