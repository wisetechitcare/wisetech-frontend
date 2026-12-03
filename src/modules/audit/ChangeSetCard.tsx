import React from 'react';

import { AppIcon } from '@/app/modules/common/components/ui/AppIcon';
import { AccordionContent, AccordionItem, AccordionTrigger } from '@/ds/ui/accordion';
import { Button } from '@/ds/ui/button';
import { CategoryBadge, ChangeTypeChip, ValueDelta } from './parts';

import { C, FONT, RADIUS } from '@/app/modules/configuration/ConfigDesignSystem';
import { DANGER_TINT } from '@/lib/constants/common';
import type { AuditChangeSet } from './audit.service';
import { fromNow, fullDateTime } from './time';
import { initials, displayActor, actorKind, humanizeSummary } from './tokens';

interface Props {
  cs: AuditChangeSet;
  expanded: boolean;
  onCompare: (revisionNumber: number) => void;
  onReset?: (revisionNumber: number) => void;
}

export const ChangeSetCard: React.FC<Props> = ({ cs, expanded, onCompare, onReset }) => {
  const changes = cs.changes ?? [];
  const kind = actorKind({
    first: cs.changedByFirstName,
    last: cs.changedByLastName,
    changeSource: cs.changeSource,
    summary: cs.summary,
  });
  const isSystem = kind === 'system';
  const actorName = displayActor(cs.changedByFirstName, cs.changedByLastName);
  const summary = humanizeSummary(cs);

  return (
    <AccordionItem
      value={cs.id}
      className="ci-card ci-fade-in"
      style={{
        border: `1px solid ${expanded ? `${C.primary}55` : C.border}`,
        borderRadius: RADIUS.lg,
        backgroundColor: C.bgCard,
        overflow: 'hidden',
        boxShadow: expanded ? C.shadowCard : C.shadowSm,
        transition: 'box-shadow .2s ease, border-color .2s ease',
      }}
    >
      <AccordionTrigger
        hideIcon
        className="items-start justify-start border-0 font-normal leading-normal hover:no-underline"
        style={{ padding: '13px 15px', gap: 12 }}
      >
        <div
          style={{
            width: 38,
            height: 38,
            borderRadius: RADIUS.md,
            backgroundColor: isSystem ? C.bgSection : C.primaryLight,
            color: isSystem ? C.textMuted : C.primary,
            border: `1px solid ${isSystem ? C.border : `${C.primary}22`}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            fontFamily: FONT.heading,
            fontWeight: 700,
            fontSize: 13.5,
          }}
          aria-hidden
        >
          {isSystem ? (
            <AppIcon name="bi-gear-fill" className="fs-5" />
          ) : (
            initials(cs.changedByFirstName, cs.changedByLastName)
          )}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontFamily: FONT.body, fontSize: 13.5, fontWeight: 700, color: C.textPrimary }}>
              {actorName}
            </span>
            {isSystem && (
              <span
                style={{
                  fontFamily: FONT.body,
                  fontSize: 9.5,
                  fontWeight: 700,
                  letterSpacing: '0.5px',
                  textTransform: 'uppercase',
                  color: C.textMuted,
                  border: `1px solid ${C.border}`,
                  borderRadius: RADIUS.sm,
                  padding: '1px 6px',
                }}
              >
                Automated
              </span>
            )}
            <span
              style={{
                fontFamily: FONT.body,
                fontSize: 10.5,
                fontWeight: 700,
                color: C.primary,
                backgroundColor: C.primaryLight,
                padding: '2px 8px',
                borderRadius: RADIUS.full,
                letterSpacing: '0.3px',
              }}
            >
              R{cs.revisionNumber}
            </span>
            <CategoryBadge category={cs.category} />

            <span
              title={fullDateTime(cs.changedAt)}
              style={{
                fontFamily: FONT.body,
                fontSize: 11.5,
                color: C.textMuted,
                marginLeft: 'auto',
                whiteSpace: 'nowrap',
              }}
            >
              {fromNow(cs.changedAt)}
            </span>
          </div>

          <div
            style={{
              fontFamily: FONT.body,
              fontSize: 13,
              fontWeight: 500,
              color: C.textSecondary,
              marginTop: 5,
              lineHeight: 1.4,
            }}
          >
            {summary}
          </div>

          {!expanded && changes.length > 0 && (
            <div
              style={{
                fontFamily: FONT.body,
                fontSize: 11.5,
                color: C.textMuted,
                marginTop: 6,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <AppIcon name="bi-card-list" className="fs-8" aria-hidden />
              {changes.length} field{changes.length === 1 ? '' : 's'} changed · click to view
            </div>
          )}
        </div>

        <span
          style={{
            width: 26,
            height: 26,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            marginTop: 2,
            backgroundColor: expanded ? C.primaryLight : 'transparent',
            color: expanded ? C.primary : C.textMuted,
            transition: 'background-color .2s ease, color .2s ease',
          }}
          aria-hidden
        >
          <AppIcon name="bi-chevron-down" className="fs-7" style={{ transition: 'transform .28s cubic-bezier(.4,0,.2,1)', transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)' }} />
        </span>
      </AccordionTrigger>

      <AccordionContent className="p-0 leading-normal">
        <div
          style={{
            padding: '2px 15px 14px 65px',
            opacity: expanded ? 1 : 0,
            transform: expanded ? 'translateY(0)' : 'translateY(-4px)',
            transition: 'opacity .22s ease .04s, transform .22s ease .04s',
          }}
        >
          <div
            style={{
              border: `1px solid ${C.border}`,
              borderRadius: RADIUS.md,
              overflow: 'hidden',
              backgroundColor: C.bgCard,
            }}
          >
            {changes.length === 0 ? (
              <div
                style={{
                  padding: '14px',
                  fontFamily: FONT.body,
                  fontSize: 12.5,
                  color: C.textMuted,
                  textAlign: 'center',
                }}
              >
                No field-level detail recorded for this entry.
              </div>
            ) : (
              changes.map((ch, i) => (
                <div
                  key={ch.id ?? `${ch.fieldName}-${i}`}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 12,
                    padding: '11px 13px',
                    borderTop: i === 0 ? 'none' : `1px solid ${C.border}`,
                    backgroundColor: i % 2 === 1 ? C.bgSection : 'transparent',
                  }}
                >
                  <div style={{ width: 138, flexShrink: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontFamily: FONT.body, fontSize: 12.5, fontWeight: 600, color: C.textPrimary }}>
                        {ch.fieldLabel}
                      </span>
                      {ch.isSensitive && (
                        <AppIcon name="bi-shield-lock-fill" className="fs-9" color={C.purple} title="Sensitive field — value redacted" />
                      )}
                    </div>
                    <div style={{ marginTop: 5 }}>
                      <ChangeTypeChip changeType={ch.changeType} />
                    </div>
                  </div>
                  <div style={{ flex: 1, minWidth: 0, paddingTop: 1 }}>
                    <ValueDelta change={ch} />
                  </div>
                </div>
              ))
            )}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
              marginTop: 12,
            }}
          >
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
              {onReset && (
                <Button variant="tinted" size="sm" style={DANGER_TINT}
                  type="button"
                  onClick={() => onReset(cs.revisionNumber)}
                  title="Reset the record to this version (deletes newer versions)"
                >
                  <AppIcon name="bi-arrow-counterclockwise" className="fs-7" aria-hidden />
                  Reset to here
                </Button>
              )}
              <Button variant="outline" size="sm"
                type="button"
                onClick={() => onCompare(cs.revisionNumber)}
              >
                <AppIcon name="bi-file-earmark-diff" className="fs-7" aria-hidden />
                View this change
              </Button>
            </div>
          </div>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
};

export default ChangeSetCard;
