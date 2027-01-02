import { LayoutGrid, ListChecks, Table2 } from 'lucide-react';

import Button from '@/components/common/button/Button';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';
import { ToggleGroup, ToggleGroupItem } from '@/ds/ui/toggle-group';

export enum BatchRequestsView {
  CARDS = 'cards',
  TABLE = 'table',
}

interface BatchRequestsToolbarProps {
  total: number;
  view: BatchRequestsView;
  onViewChange: (view: BatchRequestsView) => void;
  selectableCount: number;
  selectedCount: number;
  onSelectAll: () => void;
}

/** The submission's requests: how many, Select All, and Cards or Table. The inbox's toolbar, minus its filters. */
export function BatchRequestsToolbar({
  total, view, onViewChange, selectableCount, selectedCount, onSelectAll,
}: BatchRequestsToolbarProps) {
  const isAllSelected = selectableCount > 0 && selectedCount === selectableCount;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <h4 data-slot="batch-requests-heading" className="heading-case m-0 text-sm font-semibold">Requests ({total})</h4>
      <div className="ms-auto flex flex-wrap items-center gap-2">
        {selectableCount > 0 && (
          <Button variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} startIcon={<ListChecks aria-hidden />} disabled={isAllSelected} onClick={onSelectAll}>
            Select All ({selectableCount})
          </Button>
        )}
        <ToggleGroup
          aria-label="View"
          variant="outline"
          spacing={0}
          value={[view]}
          // Pressing the active view reports nothing chosen; one view is always on.
          onValueChange={(next) => { if (next[0]) onViewChange(next[0] as BatchRequestsView); }}
        >
          <ToggleGroupItem value={BatchRequestsView.CARDS}><LayoutGrid aria-hidden /> Cards</ToggleGroupItem>
          <ToggleGroupItem value={BatchRequestsView.TABLE}><Table2 aria-hidden /> Table</ToggleGroupItem>
        </ToggleGroup>
      </div>
    </div>
  );
}
