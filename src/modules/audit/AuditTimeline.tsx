import React, { useEffect, useMemo, useRef, useState } from 'react';

import { AppIcon } from '@/app/modules/common/components/ui/AppIcon';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/ds/ui/accordion';
import { Button } from '@/ds/ui/button';
import { ChangeSetCard } from './ChangeSetCard';

import { C, FONT, RADIUS, ICON_COLORS } from '@/app/modules/configuration/ConfigDesignSystem';
import { cn } from '@/ds/lib/utils';
import type { AuditChangeSet, AuditEntityType } from './audit.service';
import { useAuditTimeline } from './hooks';
import { categoryMeta, isBaselineEntry } from './tokens';

interface Props {
  type: AuditEntityType;
  id: string;
  onCompare: (revisionNumber: number) => void;
  onReset?: (revisionNumber: number) => void;
}

enum RowKind {
  SINGLE = 'single',
  BASELINE = 'baseline',
}

type Row =
  | { kind: RowKind.SINGLE; cs: AuditChangeSet }
  | { kind: RowKind.BASELINE; entries: AuditChangeSet[]; key: string };

const RAIL_W = 30;
const BASELINE_GROUP = 'baseline';
const PAGE_SIZE = 15;
const CATCH_UP_REFETCH_MS = 2500;

const Skeleton: React.FC = () => (
  <>
    {[0, 1, 2].map((i) => (
      <div key={i} style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
        <div className="ci-pulse" style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: C.border, marginTop: 16, marginLeft: 9 }} />
        <div
          className="ci-pulse"
          style={{ flex: 1, height: 82, borderRadius: RADIUS.lg, border: `1px solid ${C.border}`, backgroundColor: C.bgSection }}
        />
      </div>
    ))}
  </>
);

interface CenteredProps {
  icon: string;
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}

const Centered: React.FC<CenteredProps> = ({ icon, title, subtitle, children }) => (
  <div style={{ textAlign: 'center', padding: '48px 16px', color: C.textMuted }}>
    <div
      style={{
        width: 56,
        height: 56,
        borderRadius: '50%',
        backgroundColor: C.bgSection,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
      }}
    >
      <i className={icon} style={{ fontSize: 24, color: C.textMuted }} aria-hidden />
    </div>
    <div style={{ fontFamily: FONT.heading, fontSize: 15, fontWeight: 700, color: C.textSecondary }}>{title}</div>
    {subtitle && (
      <div style={{ fontFamily: FONT.body, fontSize: 13, color: C.textMuted, marginTop: 4 }}>{subtitle}</div>
    )}
    {children}
  </div>
);

interface RailRowProps {
  color: string;
  bg: string;
  icon: string;
  isLast: boolean;
  children: React.ReactNode;
}

const RailRow: React.FC<RailRowProps> = ({ color, bg, icon, isLast, children }) => (
  <div style={{ display: 'flex', gap: 12, position: 'relative' }}>
    <div style={{ position: 'relative', width: RAIL_W, flexShrink: 0, display: 'flex', justifyContent: 'center' }}>
      {!isLast && (
        <div
          style={{
            position: 'absolute',
            top: 26,
            bottom: -14,
            width: 2,
            backgroundColor: C.border,
          }}
          aria-hidden
        />
      )}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          marginTop: 13,
          width: 26,
          height: 26,
          borderRadius: '50%',
          backgroundColor: bg,
          border: `2px solid ${C.bgCard}`,
          boxShadow: `0 0 0 1.5px ${color}55`,
          color,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
        aria-hidden
      >
        <i className={icon} style={{ fontSize: 11 }} />
      </div>
    </div>
    <div style={{ flex: 1, minWidth: 0, paddingBottom: 14 }}>{children}</div>
  </div>
);

interface BaselineGroupProps {
  entries: AuditChangeSet[];
  isLast: boolean;
  onCompare: (rev: number) => void;
  onReset?: (rev: number) => void;
  resettableRev: (rev: number) => boolean;
}

const BaselineGroup: React.FC<BaselineGroupProps> = ({ entries, isLast, onCompare, onReset, resettableRev }) => {
  const [open, setOpen] = useState<boolean>(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const revs = entries.map((e) => e.revisionNumber).sort((a, b) => a - b);
  const rangeLabel =
    revs.length > 1 ? `R${revs[0]}–R${revs[revs.length - 1]}` : `R${revs[0]}`;

  return (
    <RailRow color={C.textMuted} bg={C.bgSection} icon="bi bi-stack" isLast={isLast}>
      <Accordion
        value={open ? [BASELINE_GROUP] : []}
        onValueChange={(value) => setOpen(value.length > 0)}
        className="overflow-visible rounded-none border-0"
      >
        <AccordionItem
          value={BASELINE_GROUP}
          style={{
            border: `1px dashed ${C.borderDark}`,
            borderRadius: RADIUS.lg,
            backgroundColor: C.bgSection,
            overflow: 'hidden',
          }}
        >
          <AccordionTrigger
            hideIcon
            className="items-center justify-start border-0 font-normal leading-normal hover:no-underline"
            style={{ padding: '12px 15px', gap: 10 }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontFamily: FONT.body, fontSize: 13, fontWeight: 700, color: C.textSecondary }}>
                  System baseline
                </span>
                <span
                  style={{
                    fontFamily: FONT.body,
                    fontSize: 10.5,
                    fontWeight: 700,
                    color: C.textMuted,
                    backgroundColor: C.bgCard,
                    border: `1px solid ${C.border}`,
                    borderRadius: RADIUS.full,
                    padding: '1px 8px',
                  }}
                >
                  {rangeLabel}
                </span>
              </div>
              <div style={{ fontFamily: FONT.body, fontSize: 12, color: C.textMuted, marginTop: 3 }}>
                {entries.length} automated pre-audit {entries.length === 1 ? 'entry' : 'entries'} · {open ? 'hide' : 'show'} detail
              </div>
            </div>
            <AppIcon name="bi-chevron-down" className="fs-7" color={C.textMuted} style={{ flexShrink: 0, transition: 'transform .28s cubic-bezier(.4,0,.2,1)', transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }} aria-hidden />
          </AccordionTrigger>

          <AccordionContent className="p-0 leading-normal">
            <Accordion
              value={expandedId ? [expandedId] : []}
              onValueChange={(value) => setExpandedId(value[0] ?? null)}
              className="overflow-visible rounded-none border-0"
              style={{ padding: '0 12px 12px', gap: 10, opacity: open ? 1 : 0, transition: 'opacity .22s ease .04s' }}
            >
              {entries.map((cs) => (
                <ChangeSetCard
                  key={cs.id}
                  cs={cs}
                  expanded={expandedId === cs.id}
                  onCompare={onCompare}
                  onReset={onReset && resettableRev(cs.revisionNumber) ? onReset : undefined}
                />
              ))}
            </Accordion>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </RailRow>
  );
};

export const AuditTimeline: React.FC<Props> = ({ type, id, onCompare, onReset }) => {
  const bypassCacheRef = useRef(false);
  const query = useAuditTimeline(type, id, PAGE_SIZE, bypassCacheRef);
  const { refetch } = query;
  const handleRefresh = () => {
    bypassCacheRef.current = true;
    void Promise.resolve(refetch()).finally(() => {
      bypassCacheRef.current = false;
    });
  };
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    const t = setTimeout(() => refetch(), CATCH_UP_REFETCH_MS);
    return () => clearTimeout(t);
  }, [id, refetch]);

  const changeSets = useMemo(
    () => query.data?.pages.flatMap((p) => p.changeSets) ?? [],
    [query.data],
  );

  const latestRevision = useMemo(
    () => changeSets.reduce((m, cs) => Math.max(m, cs.revisionNumber), 0),
    [changeSets],
  );
  const resettableRev = (rev: number) => rev !== latestRevision;

  const rows: Row[] = useMemo(() => {
    const out: Row[] = [];
    let bucket: AuditChangeSet[] = [];
    const flush = () => {
      if (bucket.length === 0) return;
      if (bucket.length === 1) out.push({ kind: RowKind.SINGLE, cs: bucket[0] });
      else out.push({ kind: RowKind.BASELINE, entries: bucket, key: `bl-${bucket[0].id}` });
      bucket = [];
    };
    for (const cs of changeSets) {
      if (isBaselineEntry(cs)) bucket.push(cs);
      else {
        flush();
        out.push({ kind: RowKind.SINGLE, cs });
      }
    }
    flush();
    return out;
  }, [changeSets]);

  if (query.isLoading) return <Skeleton />;

  if (query.isError) {
    return (
      <Centered icon="bi bi-exclamation-triangle" title="Couldn't load the audit trail" subtitle="The server returned an error.">
        <Button variant="outline" size="sm" style={{ marginTop: 14 }} type="button" onClick={() => refetch()}>
          <AppIcon name="bi-arrow-clockwise" aria-hidden /> Retry
        </Button>
      </Centered>
    );
  }

  const toolbar = (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
      <span style={{ fontFamily: FONT.body, fontSize: 12, color: C.textMuted, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        {query.isFetching ? (
          <>
            <AppIcon name="bi-arrow-repeat" className="ci-spin" aria-hidden /> Syncing…
          </>
        ) : (
          <>
            <AppIcon name="bi-clock-history" aria-hidden />
            {changeSets.length} change{changeSets.length === 1 ? '' : 's'} on record
          </>
        )}
      </span>
      <Button variant="ghost" size="sm"
        type="button"
        onClick={handleRefresh}
        disabled={query.isFetching}
        title="Refresh"
      >
        <i className={cn('bi bi-arrow-clockwise', query.isFetching && 'ci-spin')} aria-hidden /> Refresh
      </Button>
    </div>
  );

  if (changeSets.length === 0) {
    return (
      <div>
        {toolbar}
        <Centered
          icon="bi bi-clock-history"
          title="No changes captured yet"
          subtitle="History begins the next time this record is edited."
        />
      </div>
    );
  }

  return (
    <div>
      {toolbar}
      <Accordion
        multiple
        role="feed"
        aria-label="Change history"
        value={Array.from(expanded)}
        onValueChange={(value) => setExpanded(new Set<string>(value))}
        className="overflow-visible rounded-none border-0"
      >
        {rows.map((row, i) => {
          const isLast = i === rows.length - 1 && !query.hasNextPage;
          if (row.kind === RowKind.BASELINE) {
            return (
              <BaselineGroup
                key={row.key}
                entries={row.entries}
                isLast={isLast}
                onCompare={onCompare}
                onReset={onReset}
                resettableRev={resettableRev}
              />
            );
          }
          const meta = categoryMeta(row.cs.category);
          const { bg, color } = ICON_COLORS[meta.accent] ?? ICON_COLORS.primary;
          return (
            <RailRow key={row.cs.id} color={color} bg={bg} icon={meta.icon} isLast={isLast}>
              <ChangeSetCard
                cs={row.cs}
                expanded={expanded.has(row.cs.id)}
                onCompare={onCompare}
                onReset={onReset && resettableRev(row.cs.revisionNumber) ? onReset : undefined}
              />
            </RailRow>
          );
        })}
      </Accordion>

      {query.hasNextPage && (
        <div style={{ textAlign: 'center', paddingTop: 6 }}>
          <Button variant="secondary" size="sm"
            type="button"
            disabled={query.isFetchingNextPage}
            onClick={() => query.fetchNextPage()}
          >
            {query.isFetchingNextPage ? (
              <>
                <AppIcon name="bi-arrow-repeat" className="ci-spin" aria-hidden /> Loading…
              </>
            ) : (
              <>
                <AppIcon name="bi-arrow-down-circle" aria-hidden /> Load more
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
};

export default AuditTimeline;
