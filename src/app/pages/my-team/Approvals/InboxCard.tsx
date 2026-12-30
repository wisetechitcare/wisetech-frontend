import { EntityCard } from '@/ds/patterns/entity-card';
import { IconBox } from '@/ds/patterns/icon-box';
import { Badge } from '@/ds/ui/badge';
import { Checkbox } from '@/ds/ui/checkbox';
import { DynamicIcon } from '@/ds/ui/dynamic-icon';
import { SmartAvatar } from '@/ds/ui/smart-avatar';

import { formatDate } from '@utils/dateFormats';
import { InboxRowActions, type InboxRowHandlers } from './InboxRowActions';
import { isSelectable, type InboxRow } from './inbox-rows';

interface InboxCardProps extends InboxRowHandlers {
    row: InboxRow;
    isBusy: boolean;
    isSelected: boolean;
    /** Left out where nothing can be selected. */
    onSelectedChange?: (row: InboxRow, selected: boolean) => void;
}

/** In px, so a person's photo and a task's icon take the same space. */
const PICTURE_SIZE = 36;

/** Lines may break between facts, never inside one: "9h 5m total" stays whole. */
const unbrokenFacts = (facts: string): string =>
    facts.split(' · ').map((fact) => fact.replace(/ /g, '\u00a0')).join('\u00a0· ');

/** One Inbox item as a card. Every card has the same order: who and what, chips, facts, reason, buttons. */
export function InboxCard({ row, isBusy, isSelected, onSelectedChange, ...handlers }: InboxCardProps) {
    const hasActions = row.canDecide || row.canMarkRead || row.openLabel;
    return (
        <EntityCard
            title={row.title}
            wrapTitle
            tone={row.kind.tone}
            className={isSelected ? 'ring-2 ring-primary' : undefined}
            onOpen={row.openLabel ? () => handlers.onOpen(row) : undefined}
            openLabel={`Open ${row.title}`}
            trailing={onSelectedChange && isSelectable(row) ? (
                <Checkbox
                    aria-label={`Select ${row.title}${row.requester ? ` from ${row.requester.name}` : ''}`}
                    checked={isSelected}
                    disabled={isBusy}
                    onCheckedChange={(on) => onSelectedChange(row, on)}
                />
            ) : undefined}
            leading={row.requester
                ? <SmartAvatar name={row.requester.name} src={row.requester.avatarUrl} size={PICTURE_SIZE} decorative />
                : <IconBox icon={<DynamicIcon name={row.kind.icon} />} tone={row.kind.tone} style={{ width: PICTURE_SIZE, height: PICTURE_SIZE }} />}
            subtitle={row.requester?.name ?? `Received ${formatDate(row.receivedAt)}`}
            status={
                <>
                    <Badge variant={row.kind.tone}>{row.kind.label}</Badge>
                    {[row.status, ...row.chips].map((c) => (
                        <Badge key={c.label} variant={c.tone === 'neutral' ? 'outline' : c.tone}>{c.label}</Badge>
                    ))}
                </>
            }
            actions={hasActions ? <InboxRowActions row={row} isBusy={isBusy} fill {...handlers} /> : undefined}
        >
            {(row.facts || row.value) && (
                <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="min-w-0 font-medium">{unbrokenFacts(row.facts)}</span>
                    {row.value && <span className="font-semibold whitespace-nowrap tabular-nums">{row.value}</span>}
                </div>
            )}
            {row.note && <p className="text-sm wrap-break-word text-muted-foreground">{row.note}</p>}
            {row.waits.map((w) => (
                <p key={w.reason} className="flex items-center gap-1.5 text-sm">
                    <Badge variant="outline">{w.reason}</Badge>
                    <span className="min-w-0 font-medium">{w.who}</span>
                </p>
            ))}
        </EntityCard>
    );
}
