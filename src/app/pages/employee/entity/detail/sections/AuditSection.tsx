import React, { useState } from 'react';
import { ChartColumn, FileDiff, List } from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@/ds/ui/toggle-group';
import { DetailCard } from '@/app/modules/detail-page/DetailPageComponents';
import { C, FONT } from '@/app/modules/configuration/ConfigDesignSystem';
import { AuditEntityType } from '@/modules/audit/audit.service';
import { AuditTimeline } from '@/modules/audit/AuditTimeline';
import { ComparePanel } from '@/modules/audit/ComparePanel';
import { ResetModal } from '@/modules/audit/ResetModal';
import { AuditInsights } from '@/modules/audit/AuditInsights';
import { useAuditViewer } from '@/modules/audit/hooks';
import eventBus from '@utils/EventBus';
import { EVENT_KEYS } from '@constants/eventKeys';

type Mode = 'timeline' | 'compare' | 'insights';

/**
 * Audit tab — change history surface.
 *
 * Replaces the legacy inline implementation. Consumes the authorized /api/audit
 * API, reuses the app's detail-page design system, and offers two modes:
 *   • Timeline — infinite, expandable ChangeSet feed with actor/device context
 *   • Compare  — diff any two revisions (unified / side-by-side)
 */

interface AuditSectionProps {
  leadId?: string;
  isProject?: boolean;
  projectId?: string;
  /** Called after a reset rewinds the entity, so the parent page can refetch. */
  onChanged?: () => void;
}

const KEYFRAMES = `
  @keyframes ciFadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes ciPulse  { 0%,100% { opacity: 1; } 50% { opacity: .55; } }
  @keyframes ciSpin   { to { transform: rotate(360deg); } }
  .ci-fade-in { animation: ciFadeIn .25s ease; }
  .ci-pulse   { animation: ciPulse 1.2s ease-in-out infinite; }
  .ci-spin    { display: inline-block; animation: ciSpin .8s linear infinite; }
  .ci-card    { transition: box-shadow .2s ease, border-color .2s ease; }
  .ci-card:hover { box-shadow: 0 6px 20px rgba(0,0,0,0.07); }
  @media (prefers-reduced-motion: reduce) {
    .ci-fade-in, .ci-pulse, .ci-spin { animation: none !important; }
  }
`;

const AuditSection: React.FC<AuditSectionProps> = ({ leadId, projectId, onChanged }) => {
  // Lead-as-master: a project IS a Received lead, audited under the LEAD entity. The
  // entity always has a lead id (a `projectId` here is that same lead's id), so audit
  // reads are always scoped to LEAD — the PROJECT audit entity type has been retired.
  const entityType: AuditEntityType = 'LEAD';
  const entityId = leadId ?? projectId;

  const [mode, setMode] = useState<Mode>('timeline');
  const [from, setFrom] = useState<number | null>(null);
  const [to, setTo] = useState<number | null>(null);
  const [resetTarget, setResetTarget] = useState<number | null>(null);

  const viewer = useAuditViewer();
  const canReset = !!viewer.data?.isAdmin;

  const handleCompare = (rev: number) => {
    setFrom(Math.max(0, rev - 1));
    setTo(rev);
    setMode('compare');
  };

  const Actions = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <ToggleGroup aria-label="Audit view" variant="outline" size="sm" spacing={0} className="max-w-full overflow-x-auto scrollbar-none" value={[mode]} onValueChange={([next]) => next && setMode(next as Mode)}>
        <ToggleGroupItem value="timeline"><List aria-hidden /> Timeline</ToggleGroupItem>
        <ToggleGroupItem value="compare"><FileDiff aria-hidden /> Compare</ToggleGroupItem>
        <ToggleGroupItem value="insights"><ChartColumn aria-hidden /> Insights</ToggleGroupItem>
      </ToggleGroup>
    </div>
  );

  if (!entityId) {
    return (
      <DetailCard title="Audit Trail" subtitle="Change history" icon="bi bi-file-earmark-diff" accentColor="primary">
        <div style={{ textAlign: 'center', padding: '32px 0', color: C.textMuted, fontFamily: FONT.body, fontSize: 13 }}>
          No record selected.
        </div>
      </DetailCard>
    );
  }

  return (
    <DetailCard
      title="Audit Trail"
      subtitle="Who changed what, when & why"
      icon="bi bi-file-earmark-diff"
      accentColor="primary"
      actions={Actions}
    >
      <style>{KEYFRAMES}</style>
      {resetTarget != null && (
        <ResetModal
          type={entityType}
          id={entityId}
          targetVersion={resetTarget}
          onClose={() => setResetTarget(null)}
          onDone={() => {
            // The entity was rewound — make the whole detail page (header revision
            // number, Summary, form) refetch immediately, no manual refresh needed.
            // Direct callback is the guaranteed path; the event bus is a backup for
            // any other open listeners (lists, badges).
            onChanged?.();
            eventBus.emit(EVENT_KEYS.leadUpdated, { id: leadId || entityId });
            eventBus.emit(EVENT_KEYS.projectUpdated, { id: projectId || entityId });
          }}
        />
      )}
      <div style={{ paddingTop: 6 }}>
        {mode === 'timeline' && (
          <AuditTimeline
            type={entityType}
            id={entityId}
            onCompare={handleCompare}
            onReset={canReset ? setResetTarget : undefined}
          />
        )}
        {mode === 'compare' && (
          <ComparePanel
            type={entityType}
            id={entityId}
            from={from}
            to={to}
            onApply={(f, t) => {
              setFrom(f);
              setTo(t);
            }}
            onReset={setResetTarget}
            canReset={canReset}
          />
        )}
        {mode === 'insights' && <AuditInsights type={entityType} id={entityId} />}
      </div>
    </DetailCard>
  );
};

export default AuditSection;
