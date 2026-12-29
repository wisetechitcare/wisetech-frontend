import { LayoutGrid, ListChecks, Table2 } from 'lucide-react';

import Button from '@/components/common/button/Button';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';
import { SegmentedFilter } from '@/ds/patterns/segmented-filter';
import { ToggleGroup, ToggleGroupItem } from '@/ds/ui/toggle-group';

import type { InboxFilter } from './inbox-rows';

export enum InboxView {
    CARDS = 'cards',
    TABLE = 'table',
}

export const ALL_FILTER = 'all';

interface InboxToolbarProps {
    filters: InboxFilter[];
    total: number;
    filter: string;
    onFilterChange: (key: string) => void;
    view: InboxView;
    onViewChange: (view: InboxView) => void;
    selectableCount: number;
    selectedCount: number;
    onSelectAll: () => void;
}

/** What to show, how to show it, and Select all. */
export function InboxToolbar({
    filters, total, filter, onFilterChange, view, onViewChange, selectableCount, selectedCount, onSelectAll,
}: InboxToolbarProps) {
    const isAllSelected = selectableCount > 0 && selectedCount === selectableCount;
    return (
        <div className="flex flex-wrap items-center gap-2">
            <SegmentedFilter
                aria-label="Filter the inbox by type"
                options={[
                    { value: ALL_FILTER, label: 'All', count: total, tone: 'neutral' },
                    ...filters.map((f) => ({ value: f.key, label: f.label, count: f.count, tone: f.tone })),
                ]}
                value={filter}
                onValueChange={onFilterChange}
            />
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
                    onValueChange={(next) => { if (next[0]) onViewChange(next[0] as InboxView); }}
                >
                    <ToggleGroupItem value={InboxView.CARDS}><LayoutGrid aria-hidden /> Cards</ToggleGroupItem>
                    <ToggleGroupItem value={InboxView.TABLE}><Table2 aria-hidden /> Table</ToggleGroupItem>
                </ToggleGroup>
            </div>
        </div>
    );
}
