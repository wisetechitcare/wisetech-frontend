import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Box, Stack, Typography } from "@mui/material";
import { KTIcon } from "@metronic/helpers";
import DrillDownDialog from "@app/modules/common/components/DrillDownDialog";
import { DataTable } from '@/ds/patterns/data-table';

import { WtEmptyState } from "@app/modules/common/components/ui";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import { Info } from "lucide-react";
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
 * Composed entirely from things that already existed — `DrillDownDialog` for the shell,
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
        <DrillDownDialog open={open} onClose={onClose} maxBodyHeight="70vh" bodyClassName="p-2">
            <Box sx={{ px: { xs: 0.5, sm: 1 }, pt: { xs: 1, sm: 1.5 } }}>
                <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1.5 }}>
                    <KTIcon iconName="people" className="fs-2" />
                    <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 700, fontSize: { xs: 15, sm: 16.5 }, lineHeight: 1.3 }}>{title}</Typography>
                        <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
                            {isLoading
                                ? "Loading…"
                                : isError
                                    ? "Could not load"
                                    : `${rows.length} ${rows.length === 1 ? "candidate" : "candidates"}`}
                        </Typography>
                    </Box>
                </Stack>
            </Box>

            {isError ? (
                <WtEmptyState
                    variant="error"
                    title="Could not load these candidates"
                    hint={apiErrorMessage(error, "Check your connection and try again.")}
                    actionLabel="Retry"
                    onAction={() => refetch()}
                    dense
                />
            ) : (
                <>
                    {rowsTruncated && (
                        <Box sx={{ mb: 1.5 }}>
                            <Alert variant="info">
                                <Info aria-hidden />
                                <AlertDescription>
                                    Showing the first {rows.length}. The bar you clicked counts more than fit one
                                    page, so this list is not the whole of it.
                                </AlertDescription>
                            </Alert>
                        </Box>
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
        </DrillDownDialog>
    );
};

export default ApplicationsDrillDown;
