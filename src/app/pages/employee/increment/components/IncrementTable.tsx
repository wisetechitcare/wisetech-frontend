import React, { useMemo } from 'react';
import { Box, Chip, Typography } from '@mui/material';
import dayjs from 'dayjs';
import VisibilityIcon from '@mui/icons-material/Visibility';
import EditIcon from '@mui/icons-material/Edit';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { IncrementRecord, isScheduledRevision } from '@services/incrementService';
import { formatCurrencyDecimal } from '@utils/currency';
import { T } from '@app/modules/common/components/ui/tokens';
import { DataTable } from '@/ds/patterns/data-table';
import { Tooltip } from '@/ds/ui/tooltip';

import { resourceNameMapWithCamelCase } from '@constants/statistics';
import { WtIconButton } from '@app/modules/common/components/ui/buttons';
import { ScheduledTag } from './widgets';

interface TableProps {
    data: IncrementRecord[];
    loading: boolean;
    showSensitiveData: boolean;
    fromAdmin: boolean;
    onView: (record: IncrementRecord) => void;
    onEdit?: (record: IncrementRecord) => void;
    onDelete?: (record: IncrementRecord) => void;
}

const IncrementTable = ({ data, loading, showSensitiveData, fromAdmin, onView, onEdit, onDelete }: TableProps) => {
    const blurStyle = showSensitiveData ? {} : { filter: 'blur(4px)', userSelect: 'none' as const };

    const columns = useMemo(() => [
        {
            accessorKey: 'effectiveDate',
            header: 'Effective Date',
            cell: ({ row }: any) => (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography sx={{ color: T.color.ink, fontWeight: 600, fontSize: '0.9rem' }}>
                        {dayjs(row.original.effectiveDate).format('DD MMM YYYY')}
                    </Typography>
                    {isScheduledRevision(row.original) && <ScheduledTag />}
                </Box>
            ),
        },
        {
            accessorKey: 'previousSalary',
            header: 'Previous Salary',
            cell: ({ row }: any) => (
                <Typography sx={{ color: T.color.inkSoft, fontSize: '0.9rem', ...blurStyle }}>
                    {formatCurrencyDecimal(row.original.previousSalary)}
                </Typography>
            ),
        },
        {
            accessorKey: 'newSalary',
            header: 'New Salary',
            cell: ({ row }: any) => (
                <Typography sx={{ color: T.color.ink, fontWeight: 700, fontSize: '0.9rem', ...blurStyle }}>
                    {formatCurrencyDecimal(row.original.newSalary)}
                </Typography>
            ),
        },
        {
            accessorKey: 'incrementAmount',
            header: 'Increment',
            cell: ({ row }: any) => (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, ...blurStyle }}>
                    <Typography sx={{ color: T.color.success, fontWeight: 700, fontSize: '0.9rem' }}>
                        +{formatCurrencyDecimal(row.original.incrementAmount)}
                    </Typography>
                    <Chip
                        label={`${row.original.incrementPercentage}%`}
                        size="small"
                        sx={{
                            height: 20, fontSize: '0.7rem', fontWeight: 700,
                            bgcolor: T.color.successSoft, color: T.color.success,
                        }}
                    />
                </Box>
            ),
        },
        {
            accessorKey: 'actions',
            header: 'Actions',
            enableSorting: false,
            cell: ({ row }: any) => (
                <Box>
                    <Tooltip content="View details">
                        <WtIconButton size="small" aria-label="View details" onClick={() => onView(row.original)} sx={{ color: T.color.inkSoft }}>
                            <VisibilityIcon fontSize="small" />
                        </WtIconButton>
                    </Tooltip>
                    {fromAdmin && onEdit && (
                        <Tooltip content="Edit increment">
                            <WtIconButton size="small" aria-label="Edit increment" onClick={() => onEdit(row.original)} sx={{ color: T.color.brand }}>
                                <EditIcon fontSize="small" />
                            </WtIconButton>
                        </Tooltip>
                    )}
                    {fromAdmin && onDelete && (
                        <Tooltip content="Delete increment">
                            <WtIconButton size="small" aria-label="Delete increment" onClick={() => onDelete(row.original)} sx={{ color: T.color.danger }}>
                                <DeleteOutlineIcon fontSize="small" />
                            </WtIconButton>
                        </Tooltip>
                    )}
                </Box>
            ),
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
    ], [showSensitiveData, fromAdmin, onView, onEdit, onDelete]);

    return (
        <DataTable
          caption="Increment History"
          columns={columns as any}
          data={data}
          getRowId={(r: any, i) => String(r.id ?? i)}
          loading={loading}
          initialSorting={[{ id: "effectiveDate", desc: true }]}
          stateKey="salary.incrementHistory"
          groupableColumns={false}
          tools={false}
          searchPlaceholder="Search…"
        />
    );
};

export default IncrementTable;
