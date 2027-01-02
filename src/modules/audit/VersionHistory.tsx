import React, { useState } from 'react';
import { ArrowLeftRight, History, RotateCcw, RotateCw } from 'lucide-react';
import { Badge } from '@/ds/ui/badge';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/ds/ui/sheet';
import { Spinner } from '@/ds/ui/spinner';
import { EmptyState } from '@/ds/patterns/empty-state';
import { Timeline, type TimelineItem } from '@/ds/patterns/timeline';
import Button from '@/components/common/button/Button';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';
import { AuditEntityType } from './audit.service';
import { useAuditTimeline, useAuditDiff } from './hooks';
import { DiffViewer, DiffMode } from './DiffViewer';
import { ResetModal } from './ResetModal';
import { displayActor } from './tokens';
import { fromNow, fullDateTime } from './time';

/**
 * Version History — the default, business-user experience.
 *
 * Google-Docs-style: a clean vertical list of versions. Compare any version with
 * the current one; admins can "Reset to this version" (destructive hard reset).
 * No Git / rollback / audit terminology.
 */

interface Props {
  type: AuditEntityType;
  id: string;
  isAdmin: boolean;
}

const CompareDrawer: React.FC<{
  type: AuditEntityType;
  id: string;
  from: number;
  to: number;
  onClose: () => void;
}> = ({ type, id, from, to, onClose }) => {
  const diff = useAuditDiff(type, id, from, to);
  const [mode, setMode] = useState<DiffMode>('unified');

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent size="lg" fit="full">
        <SheetHeader>
          <SheetTitle>Version {from} vs Current (Version {to})</SheetTitle>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
          {diff.isLoading ? (
            <div className="flex justify-center py-8"><Spinner className="size-7 text-primary" /></div>
          ) : diff.isError ? (
            <p role="alert" className="text-sm text-destructive-foreground">Couldn't compare these versions.</p>
          ) : diff.data ? (
            <DiffViewer result={diff.data} mode={mode} onModeChange={setMode} />
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
};

export const VersionHistory: React.FC<Props> = ({ type, id, isAdmin }) => {
  const query = useAuditTimeline(type, id);
  const [compare, setCompare] = useState<{ from: number; to: number } | null>(null);
  const [resetTarget, setResetTarget] = useState<number | null>(null);

  if (query.isLoading) {
    return <div className="flex justify-center py-10"><Spinner className="size-7 text-primary" /></div>;
  }
  if (query.isError) {
    return (
      <EmptyState
        variant="error"
        size="sm"
        title="Couldn't load version history"
        action={<Button size={ButtonSize.SM} onClick={() => query.refetch()}>Retry</Button>}
      />
    );
  }

  const versions = query.data?.pages.flatMap((p) => p.changeSets) ?? [];
  if (versions.length === 0) {
    return (
      <EmptyState
        size="sm"
        icon={<History />}
        title="No versions yet"
        description="A version is saved each time this record is edited."
      />
    );
  }
  const currentVersion = versions[0].revisionNumber;

  const items: TimelineItem[] = versions.map((v) => {
    const isCurrent = v.revisionNumber === currentVersion;
    const fieldCount = v.changes?.length ?? 0;
    return {
      key: v.id,
      title: `Version ${v.revisionNumber}`,
      state: isCurrent ? 'current' : 'done',
      meta: (
        <span title={fullDateTime(v.changedAt)}>
          {fromNow(v.changedAt)} · by {displayActor(v.changedByFirstName, v.changedByLastName)} · {fieldCount} field
          {fieldCount === 1 ? '' : 's'} changed
        </span>
      ),
      children: (
        <div className="mt-1 flex flex-col items-start gap-2">
          {isCurrent && <Badge variant="success">Current</Badge>}
          <p className="text-sm break-words">{v.summary}</p>
          {!isCurrent && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant={ButtonVariant.TINTED}
                size={ButtonSize.SM}
                startIcon={<ArrowLeftRight aria-hidden />}
                onClick={() => setCompare({ from: v.revisionNumber, to: currentVersion })}
              >
                Compare
              </Button>
              {isAdmin && (
                <Button
                  variant={ButtonVariant.TINTED}
                  size={ButtonSize.SM}
                  className="[--tint:var(--cta-danger)]"
                  startIcon={<RotateCcw aria-hidden />}
                  onClick={() => setResetTarget(v.revisionNumber)}
                >
                  Reset To This Version
                </Button>
              )}
            </div>
          )}
        </div>
      ),
    };
  });

  // History that starts after version 1 still shows where the record began.
  const oldest = versions[versions.length - 1];
  if (oldest.revisionNumber > 1) {
    items.push({ key: 'system-init', title: 'Version 1', meta: `Record created · ${fromNow(oldest.changedAt)}` });
  }

  return (
    <div className="flex flex-col gap-3">
      {compare && <CompareDrawer type={type} id={id} from={compare.from} to={compare.to} onClose={() => setCompare(null)} />}
      {resetTarget != null && (
        <ResetModal type={type} id={id} targetVersion={resetTarget} onClose={() => setResetTarget(null)} onDone={() => query.refetch()} />
      )}

      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          {items.length} version{items.length === 1 ? '' : 's'}
        </span>
        <Button
          variant={ButtonVariant.GHOST}
          size={ButtonSize.SM}
          startIcon={<RotateCw aria-hidden />}
          disabled={query.isFetching}
          onClick={() => query.refetch()}
        >
          Refresh
        </Button>
      </div>

      <Timeline items={items} />

      {query.hasNextPage && (
        <div className="flex justify-center">
          <Button
            variant={ButtonVariant.GHOST}
            size={ButtonSize.SM}
            disabled={query.isFetchingNextPage}
            onClick={() => query.fetchNextPage()}
          >
            {query.isFetchingNextPage ? 'Loading…' : 'Show older versions'}
          </Button>
        </div>
      )}
    </div>
  );
};

export default VersionHistory;
