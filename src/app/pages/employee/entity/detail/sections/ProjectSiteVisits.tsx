import React, { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CircleAlert, Download, ExternalLink, Eye, MapPin } from 'lucide-react';
import type { RootState } from '@redux/store';
import { DetailCard } from '@app/modules/detail-page/DetailPageComponents';
import MaterialTable from '@app/modules/common/components/MaterialTable';
import { toast } from '@app/modules/common/components/ui';
import { Badge } from '@/ds/ui/badge';
import { Button } from '@/ds/ui/button';
import { EmptyState } from '@/ds/patterns/empty-state';
import { formatDate } from '@utils/dateFormats';
import { apiErrorMessage } from '@utils/apiError';
import { getProjectSiteVisits, type ProjectSiteVisitRow } from '@services/meetingAgendaMom';
import { SiteReportPreviewDialog, downloadSiteReport } from '@app/pages/employee/meetings/SiteReportPreviewDialog';
import { hubFor } from '@app/pages/employee/meetings/siteVisitReportProfile';
import { DASH } from '../entityViewModel';

/** What a visit's report stands at, in words (status is never colour alone). */
const reportState = (r: ProjectSiteVisitRow) => {
    if (r.report?.revision) return { label: `Created · R${r.report.revision}`, variant: 'success' as const };
    if (r.scanCount) return { label: `Uploaded · ${r.scanCount} file${r.scanCount === 1 ? '' : 's'}`, variant: 'info' as const };
    if (r.report) return { label: 'Started, not saved', variant: 'warning' as const };
    return { label: 'Not added', variant: 'neutral' as const };
};

/**
 * The project's site visits and their reports — one row per visit, between the meeting calendar and the MoM register.
 * Previewing and downloading happen here; editing and uploading stay on the visit's own Site Report tab.
 * Hidden on a project with no site visits.
 */
const ProjectSiteVisits: React.FC<{ projectId: string; reloadToken?: number; canEdit?: boolean }> = ({
    projectId, reloadToken, canEdit = false,
}) => {
    const currentUserId = useSelector((s: RootState) => s.auth?.currentUser?.id);
    const navigate = useNavigate();
    const visits = useQuery({
        queryKey: ['project-site-visits', projectId, reloadToken],
        queryFn: () => getProjectSiteVisits(projectId),
    });
    const [preview, setPreview] = useState<ProjectSiteVisitRow | null>(null);
    const [downloading, setDownloading] = useState<string | null>(null);

    const download = async (r: ProjectSiteVisitRow) => {
        if (!r.report) return;
        setDownloading(r.meetingId);
        try {
            await downloadSiteReport(r.report.documentId, r.report.publishedVersionId);
        } catch (e) {
            void toast({ icon: 'error', title: 'Could not download the PDF', text: apiErrorMessage(e) });
        } finally {
            setDownloading(null);
        }
    };

    const columns = useMemo(() => [
        {
            id: 'visitNo',
            header: 'Visit',
            accessorFn: (r: ProjectSiteVisitRow) => r.visitNo ?? 0,
            Cell: ({ row }: any) => (row.original.visitNo ? `No. ${row.original.visitNo}` : DASH),
            size: 90,
        },
        {
            id: 'date',
            header: 'Date',
            accessorFn: (r: ProjectSiteVisitRow) => r.date,
            Cell: ({ row }: any) => formatDate(row.original.date),
            size: 110,
        },
        { accessorKey: 'purpose', header: 'Purpose', Cell: ({ cell }: any) => cell.getValue() || DASH },
        {
            id: 'report',
            header: 'Report',
            accessorFn: (r: ProjectSiteVisitRow) => reportState(r).label,
            Cell: ({ row }: any) => {
                const s = reportState(row.original);
                return <Badge variant={s.variant}>{s.label}</Badge>;
            },
            size: 170,
        },
        {
            id: 'actions',
            header: 'Actions',
            enableSorting: false,
            enableColumnFilter: false,
            Cell: ({ row }: any) => {
                const r: ProjectSiteVisitRow = row.original;
                const saved = !!r.report?.revision;
                return (
                    <div className="flex flex-wrap gap-2">
                        {saved && (
                            <Button size="sm" variant="outline" onClick={() => setPreview(r)}>
                                <Eye data-icon="inline-start" /> Preview
                            </Button>
                        )}
                        {saved && (
                            <Button size="sm" variant="outline" loading={downloading === r.meetingId} onClick={() => void download(r)}>
                                <Download data-icon="inline-start" /> Download
                            </Button>
                        )}
                        <Button size="sm" variant="outline" onClick={() => navigate(hubFor(r.meetingId))}>
                            <ExternalLink data-icon="inline-start" /> Open visit
                        </Button>
                    </div>
                );
            },
            size: 340,
        },
    ], [downloading, navigate]);

    const rows = visits.data ?? [];
    // Not every project has site visits; an empty card would only add noise to the tab.
    if (!visits.isLoading && !visits.isError && rows.length === 0) return null;

    return (
        <DetailCard
            title="Site Visits"
            subtitle={visits.isLoading ? 'Loading…' : `${rows.length} visit${rows.length === 1 ? '' : 's'} and their reports`}
            icon={<MapPin aria-hidden />}
            accentColor="amber"
        >
            {visits.isError ? (
                <EmptyState
                    icon={<CircleAlert aria-hidden />}
                    title="Could not load the site visits"
                    description={apiErrorMessage(visits.error)}
                />
            ) : (
                <MaterialTable
                    tableName="ProjectSiteVisits"
                    employeeId={currentUserId}
                    data={rows}
                    columns={columns}
                    isLoading={visits.isLoading}
                    defaultSorting={[{ id: 'date', desc: true }]}
                    exportName="site-visits"
                    enableColumnResizing
                    layoutMode="semantic"
                />
            )}

            <SiteReportPreviewDialog
                documentId={preview?.report?.documentId ?? null}
                versionId={preview?.report?.publishedVersionId}
                visitNo={preview?.visitNo}
                open={!!preview}
                onOpenChange={(open) => { if (!open) setPreview(null); }}
                // Editing happens on the visit itself, where the editor and its Save choices live.
                onEdit={preview && canEdit ? () => navigate(hubFor(preview.meetingId)) : undefined}
            />
        </DetailCard>
    );
};

export default ProjectSiteVisits;
