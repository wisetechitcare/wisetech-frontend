import { Checkbox } from '@/ds/ui/checkbox';

import { usePersistedState } from '@app/modules/common/hooks/usePersistedState';
import { BatchRequestsTable, type BatchRequestHandlers, type BatchSelection } from './BatchRequestsTable';
import { BatchRequestsToolbar, BatchRequestsView } from './BatchRequestsToolbar';
import { BatchSelectionBar } from './BatchSelectionBar';
import { RequestWorkflowRow, type RequestRowData, type RequestRowProps } from './BatchWorkflowPanel';

interface BatchRequestsListProps extends BatchRequestHandlers {
  requests: RequestRowData[];
  /** Requests this viewer may decide now: only these get a checkbox and the decision buttons. */
  decidableIds: Set<string>;
  selection: BatchSelection;
  onSelectionChange: (next: BatchSelection) => void;
  selectedTotal: number;
  processingId: string | null;
  isBulkBusy: boolean;
  onApproveSelected: () => Promise<unknown>;
  onRejectSelected: () => void;
  viewerRole: RequestRowProps['viewerRole'];
  onResolveQuery?: (queryId: string) => void;
}

const withSelected = (selection: BatchSelection, id: string, isSelected: boolean): BatchSelection => {
  const { [id]: _removed, ...rest } = selection;
  return isSelected ? { ...rest, [id]: true } : rest;
};

/** A submission's requests as cards or a table, with the inbox's Select All and selected-requests bar. */
export function BatchRequestsList({
  requests, decidableIds, selection, onSelectionChange, selectedTotal, processingId, isBulkBusy,
  onApproveSelected, onRejectSelected, viewerRole, onResolveQuery, ...handlers
}: BatchRequestsListProps) {
  const [view, setView] = usePersistedState<BatchRequestsView>('reimbursement.batch.view', BatchRequestsView.CARDS, Object.values(BatchRequestsView));
  const selectableCount = requests.filter((r) => decidableIds.has(r.id)).length;
  const selectedCount = requests.filter((r) => decidableIds.has(r.id) && selection[r.id]).length;

  const selectAll = () => onSelectionChange(Object.fromEntries(
    requests.filter((r) => decidableIds.has(r.id)).map((r) => [r.id, true as const]),
  ));

  const renderCard = (request: RequestRowData) => {
    const canDecide = decidableIds.has(request.id);
    const isSelected = !!selection[request.id];
    return (
      <RequestWorkflowRow
        key={request.id}
        request={request}
        canDecide={canDecide}
        busy={isBulkBusy || processingId === request.id}
        onApprove={() => handlers.onApprove(request)}
        onReject={() => handlers.onReject(request)}
        onQuery={() => handlers.onQuery(request)}
        onOpenConversation={(queryId) => handlers.onOpenConversation(request, queryId)}
        onOpenVersionHistory={() => handlers.onOpenVersionHistory(request)}
        onViewDocument={handlers.onViewDocument}
        viewerRole={viewerRole}
        onResolveQuery={onResolveQuery}
        isSelected={isSelected}
        selectControl={canDecide ? (
          <Checkbox
            aria-label={`Select ${request.description || 'expense'}`}
            checked={isSelected}
            disabled={isBulkBusy}
            onCheckedChange={(on) => onSelectionChange(withSelected(selection, request.id, on))}
          />
        ) : undefined}
      />
    );
  };

  if (!requests.length) return null;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <BatchRequestsToolbar
        total={requests.length}
        view={view}
        onViewChange={setView}
        selectableCount={selectableCount}
        selectedCount={selectedCount}
        onSelectAll={selectAll}
      />
      <BatchSelectionBar
        count={selectedCount}
        amount={selectedTotal}
        isBusy={isBulkBusy}
        onApprove={onApproveSelected}
        onReject={onRejectSelected}
        onClear={() => onSelectionChange({})}
      />
      {view === BatchRequestsView.TABLE ? (
        <BatchRequestsTable
          requests={requests}
          canDecide={(request) => decidableIds.has(request.id)}
          isBusy={(request) => isBulkBusy || processingId === request.id}
          selection={selection}
          onSelectionChange={onSelectionChange}
          renderCard={renderCard}
          {...handlers}
        />
      ) : (
        requests.map(renderCard)
      )}
    </div>
  );
}
