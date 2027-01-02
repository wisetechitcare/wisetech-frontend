import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { CalendarDays, History, MessageSquareText, Paperclip, Tag, TriangleAlert } from 'lucide-react';

import Button from '@/components/common/button/Button';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';
import IconButton from '@/components/common/button/IconButton';
import { DataTable, type ColumnDef } from '@/ds/patterns/data-table';
import { Badge } from '@/ds/ui/badge';

import { fmtDate, formatMoney, STATUS } from '../utils/reimbursementFormat';
import { levelCaption, STATUS_TONE, type RequestRowData } from './BatchWorkflowPanel';

export type BatchSelection = Record<string, true>;

export interface BatchRequestHandlers {
  onApprove: (request: RequestRowData) => void;
  onReject: (request: RequestRowData) => void;
  onQuery: (request: RequestRowData) => void;
  onOpenConversation: (request: RequestRowData, queryId: string) => void;
  onOpenVersionHistory: (request: RequestRowData) => void;
  onViewDocument: (url: string) => void;
}

interface BatchRequestsTableProps extends BatchRequestHandlers {
  requests: RequestRowData[];
  /** The viewer may decide this request now: it gets Approve / Reject / Ask and a checkbox. */
  canDecide: (request: RequestRowData) => boolean;
  isBusy: (request: RequestRowData) => boolean;
  selection: BatchSelection;
  onSelectionChange: (next: BatchSelection) => void;
  /** Below the table's card width the rows become these, the same cards the Cards view shows. */
  renderCard: (request: RequestRowData) => ReactNode;
}

const PAGE_SIZE = 25;
const SUCCESS_TINT = { '--tint': 'var(--cta-success)' } as CSSProperties;
const DANGER_TINT = { '--tint': 'var(--cta-danger)' } as CSSProperties;

const statusOf = (request: RequestRowData) => STATUS_TONE[request.status] ?? STATUS_TONE[STATUS.PENDING];
const liveQueryOf = (request: RequestRowData) =>
  (request.queries ?? []).find((q) => q.status !== 'RESOLVED') ?? (request.queries ?? [])[0];
const labelOf = (request: RequestRowData): string => request.description || request.reimbursementType?.type || 'Expense';
const routeOf = (request: RequestRowData): string =>
  request.fromLocation || request.toLocation ? `${request.fromLocation || '—'} → ${request.toLocation || '—'}` : '';
const projectOf = (request: RequestRowData): string =>
  [request.clientCompany?.companyName, request.lead?.title].filter(Boolean).join(' · ');

/** One submission's requests as a table: the same requests, actions and selection as the cards. */
export function BatchRequestsTable({
  requests, canDecide, isBusy, selection, onSelectionChange, renderCard,
  onApprove, onReject, onQuery, onOpenConversation, onOpenVersionHistory, onViewDocument,
}: BatchRequestsTableProps) {
  const columns = useMemo<ColumnDef<RequestRowData>[]>(() => [
    {
      id: 'expense',
      header: 'Expense',
      size: 220,
      accessorFn: (r) => [r.description, r.reimbursementType?.type, fmtDate(r.expenseDate)].filter(Boolean).join(' — '),
      cell: ({ row }) => {
        const r = row.original;
        return (
          <div className="flex min-w-0 flex-col gap-1 whitespace-normal">
            {r.description && <span className="font-medium wrap-break-word">{r.description}</span>}
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              {r.expenseDate && (
                <span className="inline-flex items-center gap-1.5"><CalendarDays aria-hidden className="size-3.5 shrink-0" />{fmtDate(r.expenseDate)}</span>
              )}
              {r.reimbursementType?.type && (
                <span className="inline-flex items-center gap-1.5"><Tag aria-hidden className="size-3.5 shrink-0" />{r.reimbursementType.type}</span>
              )}
            </span>
            {((r.resubmitCount ?? 0) > 0 || r.isExceedingLimit || r.paymentStatus === 'PAID') && (
              <span className="flex flex-wrap gap-1">
                {(r.resubmitCount ?? 0) > 0 && <Badge variant="purple">Resubmitted · v{r.currentVersion}</Badge>}
                {r.isExceedingLimit && <Badge variant="danger"><TriangleAlert aria-hidden /> Over Limit</Badge>}
                {r.paymentStatus === 'PAID' && <Badge variant="success">Paid</Badge>}
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: 'details',
      header: 'Route / Project',
      size: 200,
      accessorFn: (r) => [routeOf(r), projectOf(r)].filter(Boolean).join(' · '),
      cell: ({ row }) => {
        const route = routeOf(row.original);
        const project = projectOf(row.original);
        if (!route && !project) return <span className="text-muted-foreground">—</span>;
        return (
          <div className="flex min-w-0 flex-col gap-0.5 whitespace-normal text-xs">
            {route && <span className="wrap-break-word">{route}</span>}
            {project && <span className="wrap-break-word text-muted-foreground">{project}</span>}
          </div>
        );
      },
    },
    {
      id: 'amount',
      header: 'Amount',
      size: 120,
      accessorFn: (r) => Number(r.amount ?? 0),
      meta: { align: 'right' },
      cell: ({ row }) => <span className="font-semibold">{formatMoney(row.original.amount)}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      size: 180,
      accessorFn: (r) => statusOf(r).label,
      cell: ({ row }) => {
        const r = row.original;
        const status = statusOf(r);
        const caption = levelCaption(r.status, r.approval ?? null);
        const liveQuery = liveQueryOf(r);
        return (
          <div className="flex min-w-0 flex-col items-start gap-1 whitespace-normal">
            <Badge variant={status.tone} dot>{status.label}</Badge>
            {caption && <span className="text-xs text-muted-foreground">{caption}</span>}
            {liveQuery && liveQuery.status !== 'RESOLVED' && (
              <span className="text-xs">
                {liveQuery.awaitingRole === 'EMPLOYEE' ? 'Awaiting employee response' : 'Employee responded'}
              </span>
            )}
            {r.status === STATUS.REJECTED && r.rejectReason && (
              <span className="text-xs wrap-break-word text-muted-foreground">{r.rejectReason}</span>
            )}
          </div>
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      size: 250,
      enableSorting: false,
      meta: { export: false, pin: 'end' },
      cell: ({ row }) => {
        const r = row.original;
        const busy = isBusy(r);
        const liveQuery = liveQueryOf(r);
        return (
          <div className="flex flex-wrap items-center gap-1">
            {canDecide(r) && (
              <>
                <Button variant={ButtonVariant.TINTED} size={ButtonSize.XS} style={SUCCESS_TINT} disabled={busy} onClick={() => onApprove(r)}>Approve</Button>
                <Button variant={ButtonVariant.TINTED} size={ButtonSize.XS} style={DANGER_TINT} disabled={busy} onClick={() => onReject(r)}>Reject</Button>
                <Button variant={ButtonVariant.TINTED} size={ButtonSize.XS} disabled={busy} onClick={() => onQuery(r)}>Ask</Button>
              </>
            )}
            {liveQuery && (
              <IconButton
                icon={<MessageSquareText aria-hidden />}
                label={`Open conversation (${liveQuery.messageCount})`}
                tooltip
                size={ButtonSize.XS}
                onClick={() => onOpenConversation(r, liveQuery.id)}
              />
            )}
            {r.document && (
              <IconButton icon={<Paperclip aria-hidden />} label="View receipt" tooltip size={ButtonSize.XS} onClick={() => onViewDocument(r.document!)} />
            )}
            <IconButton
              icon={<History aria-hidden />}
              label={(r.currentVersion ?? 1) > 1 ? `History (v${r.currentVersion})` : 'History'}
              tooltip
              size={ButtonSize.XS}
              onClick={() => onOpenVersionHistory(r)}
            />
          </div>
        );
      },
    },
  ], [canDecide, isBusy, onApprove, onReject, onQuery, onOpenConversation, onOpenVersionHistory, onViewDocument]);

  return (
    <DataTable
      caption="Requests in this submission"
      columns={columns}
      data={requests}
      getRowId={(r) => r.id}
      stateKey="reimbursement.batch-requests"
      initialPageSize={PAGE_SIZE}
      searchPlaceholder="Search requests"
      selectable={requests.some(canDecide)}
      canSelectRow={canDecide}
      rowSelection={selection}
      onRowSelectionChange={onSelectionChange}
      rowTone={(r) => (r.status === STATUS.REJECTED || r.isExceedingLimit ? 'danger' : undefined)}
      rowLabel={labelOf}
      renderCard={renderCard}
    />
  );
}
