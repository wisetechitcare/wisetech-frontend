import { useMemo } from 'react';

import { DataTable, type ColumnDef } from '@/ds/patterns/data-table';
import { PersonCell } from '@/ds/patterns/person';
import { Badge } from '@/ds/ui/badge';

import { formatDate } from '@utils/dateFormats';
import { InboxCard } from './InboxCard';
import { InboxRowActions, type InboxRowHandlers } from './InboxRowActions';
import { isSelectable, withSelected, type InboxRow, type InboxSegment, type InboxSelection } from './inbox-rows';

interface InboxTableProps extends InboxRowHandlers {
    rows: InboxRow[];
    segment: InboxSegment;
    isRowBusy: (row: InboxRow) => boolean;
    selection: InboxSelection;
    onSelectionChange: (next: InboxSelection) => void;
}

const PAGE_SIZE = 25;

function StatusBadge({ status }: Pick<InboxRow, 'status'>) {
    return <Badge variant={status.tone === 'neutral' ? 'outline' : status.tone}>{status.label}</Badge>;
}

/** The Inbox as a table: the same items, buttons and selection as the cards. */
export function InboxTable({
    rows, segment, isRowBusy, selection, onSelectionChange, onOpen, onApprove, onReject, onMarkRead,
}: InboxTableProps) {
    const isMine = segment === 'mine';
    const hasSelectable = rows.some(isSelectable);

    const columns = useMemo<ColumnDef<InboxRow>[]>(() => [
        {
            id: 'type',
            header: 'Type',
            size: 150,
            accessorFn: (r) => r.kind.label,
            cell: ({ row }) => <Badge variant={row.original.kind.tone}>{row.original.kind.label}</Badge>,
        },
        {
            id: 'request',
            header: 'Request',
            size: 230,
            accessorFn: (r) => [r.title, r.note].filter(Boolean).join(' — '),
            cell: ({ row }) => (
                <div className="min-w-0 whitespace-normal">
                    <p className="font-medium wrap-break-word">{row.original.title}</p>
                    {row.original.note && <p className="text-xs wrap-break-word text-muted-foreground">{row.original.note}</p>}
                </div>
            ),
        },
        {
            id: 'from',
            header: 'From',
            size: 160,
            accessorFn: (r) => r.requester?.name ?? '',
            cell: ({ row }) => row.original.requester
                ? <PersonCell name={row.original.requester.name} avatarUrl={row.original.requester.avatarUrl} size="sm" />
                : <span className="text-muted-foreground">—</span>,
        },
        {
            id: 'details',
            header: 'Details',
            size: 190,
            accessorFn: (r) => [r.facts, r.value, ...r.chips.map((c) => c.label), ...r.waits.map((w) => `${w.reason} ${w.who}`)].filter(Boolean).join(' · '),
            cell: ({ row }) => {
                const { facts, value, chips, waits } = row.original;
                if (!facts && !value && !chips.length && !waits.length) return <span className="text-muted-foreground">—</span>;
                return (
                    <div className="flex min-w-0 flex-col gap-1 whitespace-normal">
                        {value && <span className="font-semibold tabular-nums">{value}</span>}
                        {facts && <span className="text-xs text-muted-foreground">{facts}</span>}
                        {chips.length > 0 && (
                            <span className="flex flex-wrap gap-1">
                                {chips.map((c) => <Badge key={c.label} variant={c.tone}>{c.label}</Badge>)}
                            </span>
                        )}
                        {waits.map((w) => <span key={w.reason} className="text-xs">{w.reason}: <strong>{w.who}</strong></span>)}
                    </div>
                );
            },
        },
        {
            id: 'received',
            header: 'Received',
            size: 130,
            accessorFn: (r) => r.receivedAt,
            cell: ({ row }) => (
                <div className="flex flex-col items-start gap-1">
                    <span className="whitespace-nowrap tabular-nums">{formatDate(row.original.receivedAt)}</span>
                    {isMine && <StatusBadge status={row.original.status} />}
                </div>
            ),
        },
        // While an item waits for you its status is only its age, which sits under the date above.
        ...(isMine ? [] : [{
            id: 'status',
            header: 'Status',
            size: 140,
            accessorFn: (r: InboxRow) => r.status.label,
            cell: ({ row }: { row: { original: InboxRow } }) => <StatusBadge status={row.original.status} />,
        }]),
        {
            id: 'actions',
            header: 'Actions',
            size: isMine ? 170 : 130,
            enableSorting: false,
            meta: { export: false, pin: 'end' },
            cell: ({ row }) => (
                <InboxRowActions
                    row={row.original}
                    isBusy={isRowBusy(row.original)}
                    onOpen={onOpen}
                    onApprove={onApprove}
                    onReject={onReject}
                    onMarkRead={onMarkRead}
                />
            ),
        },
    ], [isMine, isRowBusy, onOpen, onApprove, onReject, onMarkRead]);

    return (
        <DataTable
            key={segment}
            caption="Inbox"
            columns={columns}
            data={rows}
            getRowId={(r) => r.id}
            stateKey={`inbox.${segment}`}
            initialPageSize={PAGE_SIZE}
            searchPlaceholder="Search inbox"
            selectable={isMine && hasSelectable}
            canSelectRow={isSelectable}
            rowSelection={selection}
            onRowSelectionChange={onSelectionChange}
            onRowClick={(r) => { if (r.openLabel) onOpen(r); }}
            rowLabel={(r) => r.title}
            renderCard={(r) => (
                <InboxCard
                    row={r}
                    isBusy={isRowBusy(r)}
                    isSelected={!!selection[r.id]}
                    onSelectedChange={isMine ? (row, on) => onSelectionChange(withSelected(selection, row.id, on)) : undefined}
                    onOpen={onOpen}
                    onApprove={onApprove}
                    onReject={onReject}
                    onMarkRead={onMarkRead}
                />
            )}
        />
    );
}
