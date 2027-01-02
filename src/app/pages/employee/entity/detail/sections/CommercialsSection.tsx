import CategoryRevisionHistory from "@/modules/audit/CategoryRevisionHistory";
import React from 'react';
import { DetailCard, DetailSummaryBar, DetailRow, DetailStatusBadge } from '@app/modules/detail-page/DetailPageComponents';
import { EditableDetailCard, FieldRow, SelectEditor, DateEditor, TextEditor } from '@app/modules/detail-page/EditableDetailCard';
import { updateLeadSection, type LeadSectionKey } from '@services/leadService';
import eventBus from '@utils/EventBus';
import { EVENT_KEYS } from '@constants/eventKeys';
import { usePoStatusOptions } from '@hooks/usePoStatusOptions';
import { EmptyState } from '../widgets';
import { fmtMoney, fmtDate, DASH, type CommercialTotals } from '../entityViewModel';
import type { CommercialLineVM, EntityVM } from '../facets';
import { useSensitiveData } from '@app/modules/common/components/SensitiveData';
import { poDisplayName, poFileIcon } from '@app/pages/employee/forms/lead/LeadSections';

/**
 * A monetary value that blurs on demand.
 *
 * Uses the app-wide `sensitive-data-*` rules (main.css) rather than its own inline filter,
 * so this reads exactly like the blur on Salary and Reimbursement — same radius, same
 * fade — instead of being a third look that drifts from the other two.
 */
const BlurredAmount: React.FC<{ value: string; isBlurred: boolean }> = ({ value, isBlurred }) => (
  <span
    className={isBlurred ? 'sensitive-data-hidden' : 'sensitive-data-visible'}
    style={{ display: 'inline-block' }}
  >
    {value}
  </span>
);

/**
 * Cost per sqft over the whole area. Two decimals: rounding to the rupee hid the real rate
 * (22,50,000 over 23,399 sqft read as 96, not 96.16); a whole number renders without any.
 */
const fmtAverageRate = (cost: number, area: number): string => fmtMoney(+(cost / area).toFixed(2));

const Td: React.FC<{ children?: React.ReactNode; strong?: boolean }> = ({ children, strong }) => (
  <td style={{ padding: '11px 12px', borderBottom: '1px solid #F4F6F9', fontSize: 13, color: strong ? '#1E293B' : '#475569', fontWeight: strong ? 700 : 500, whiteSpace: 'nowrap' }}>
    {children}
  </td>
);

const Breakdown: React.FC<{ title: string; subtitle: string; icon: string; accent: any; lines: CommercialLineVM[]; totals: CommercialTotals; isBlurred: boolean; footer?: React.ReactNode }> = ({
  footer,
  title,
  subtitle,
  icon,
  accent,
  lines,
  totals,
  isBlurred,
}) => (
  <DetailCard title={title} subtitle={subtitle} icon={icon} accentColor={accent}>
    {lines.length === 0 ? (
      <EmptyState icon="bi bi-cash-stack" title="No commercials" message="No work areas, rates or costs have been added." />
    ) : (
      /* The padding is room for the blur to spread into: `overflow-x: auto` clips on BOTH
         axes, which cut the edges off the figures in the first and last rows and columns.
         The negative margin cancels it, so the table sits where it did. */
      <div style={{ overflowX: 'auto', padding: '6px', margin: '-6px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'Inter' }}>
          <thead>
            <tr style={{ textAlign: 'left' }}>
              {['#', 'Label', 'Area (sqft)', 'Cost Type', 'Rate', 'Cost'].map(h => (
                <th key={h} style={{ fontSize: 11, fontWeight: 600, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.5, padding: '10px 12px', borderBottom: '1px solid #EEF2F6', whiteSpace: 'nowrap' }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map((c, i) => (
              <tr key={i}>
                <Td>{i + 1}</Td>
                <Td strong>{c.label}</Td>
                <Td>{c.area}</Td>
                <Td>{c.costType}</Td>
                <Td>{c.costType === 'RATE' ? <BlurredAmount value={fmtMoney(c.rate)} isBlurred={isBlurred} /> : DASH}</Td>
                <Td strong><BlurredAmount value={fmtMoney(c.cost)} isBlurred={isBlurred} /></Td>
              </tr>
            ))}
            <tr>
              <Td />
              <Td strong>Total</Td>
              <Td strong>{totals.totalArea ? totals.totalArea.toLocaleString('en-IN') : DASH}</Td>
              <Td />
              {/* Rates do not add up: the total's rate is the total cost over the total area. */}
              <Td strong>
                {totals.totalArea && totals.totalCost
                  ? <BlurredAmount value={fmtAverageRate(totals.totalCost, totals.totalArea)} isBlurred={isBlurred} />
                  : DASH}
              </Td>
              <Td strong><BlurredAmount value={fmtMoney(totals.totalCost)} isBlurred={isBlurred} /></Td>
            </tr>
          </tbody>
        </table>
      </div>
    )}
    {footer}
  </DetailCard>
);

/** The PO uploaded on the lead's Lead Status step — opens in a new tab. */
const PoDocumentLink: React.FC<{ url?: string | null }> = ({ url }) => {
  if (!url) return <>{DASH}</>;
  const name = poDisplayName(url);
  const { icon, color } = poFileIcon(name);
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${name} — open the PO document in a new tab`}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 8, maxWidth: 360, fontWeight: 600, color: '#1E3A8A', textDecoration: 'none' }}
    >
      <i className={`bi ${icon}`} style={{ color, fontSize: 16 }} />
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
      <i className="bi bi-box-arrow-up-right" style={{ fontSize: 11, opacity: 0.7 }} />
    </a>
  );
};

/**
 * Commercials tab — the single home for all money. Lead commercials (the quote)
 * and, once the lead is a project, project commercials (the contracted
 * breakdown) both live here. No separate Financials tab; no duplicate cards.
 */
const CommercialsSection: React.FC<{ vm: EntityVM; rawLead: any }> = ({ vm, rawLead }) => {
  const poStatusOptions = usePoStatusOptions();
  // The eye lives in the page's tab bar, so the switch stays reachable while this
  // section scrolls. State comes from the shared provider rather than from here.
  const { visible } = useSensitiveData();
  const isBlurred = !visible;

  const lead = vm.commercials.lead;
  const project = vm.commercials.project;
  const contractValue = project?.totals.totalCost || lead.totals.totalCost;
  const contractArea = project?.totals.totalArea || lead.totals.totalArea;

  const isProject = vm.isProject;
  const ad = Array.isArray(rawLead?.additionalDetails) ? (rawLead.additionalDetails[0] || {}) : (rawLead?.additionalDetails || {});
  const revisionCount: number | null = rawLead?.revisionCount ?? null;
  const leadId: string = rawLead?.id;

  const saveSection = (section: LeadSectionKey, data: any) =>
    updateLeadSection(leadId, section, data, revisionCount).then(() => {
      if (leadId) eventBus.emit(EVENT_KEYS.leadUpdated, { id: leadId });
    });

  return (
    <div style={{ position: 'relative' }}>
      {/* Blurred, never substituted. Dots threw the real figure away, so the tile lost its
          shape — you could not tell a four-figure quote from a seven-figure one, and the
          number jumped as it was revealed. A blur keeps the value in place and unreadable. */}
      <DetailSummaryBar
        items={[
          { label: project ? 'Contract Value' : 'Estimated Value', value: <BlurredAmount value={fmtMoney(contractValue)} isBlurred={isBlurred} />, icon: 'bi bi-currency-rupee', accentColor: 'green' },
          { label: 'Total Area', value: contractArea ? `${contractArea.toLocaleString('en-IN')} sqft` : DASH, icon: 'bi bi-rulers', accentColor: 'teal' },
          // Only beside a contract: on a lead the estimate IS the quote, and two tiles said it twice.
          ...(project ? [{ label: 'Quoted (Lead)', value: <BlurredAmount value={fmtMoney(lead.totals.totalCost)} isBlurred={isBlurred} />, icon: 'bi bi-tag', accentColor: 'blue' }] : []),
          { label: 'Avg / sqft', value: contractArea ? <BlurredAmount value={fmtAverageRate(contractValue, contractArea)} isBlurred={isBlurred} /> : DASH, icon: 'bi bi-graph-up', accentColor: 'purple' },
        ]}
      />

      <div className="d-flex flex-column gap-5">
        <Breakdown
          title="Lead Commercials"
          subtitle={`Quote · ${lead.totals.lines} area${lead.totals.lines === 1 ? '' : 's'}`}
          icon="bi bi-tag"
          accent="blue"
          lines={lead.lines}
          totals={lead.totals}
          footer={<CategoryRevisionHistory type="LEAD" id={leadId} fieldPrefix="commercials" />}
          isBlurred={isBlurred}
        />
        {project && (
          <Breakdown
            title="Project Commercials"
            subtitle={`Contracted · ${project.totals.lines} area${project.totals.lines === 1 ? '' : 's'}`}
            icon="bi bi-cash-stack"
            accent="green"
            lines={project.lines}
            totals={project.totals}
            isBlurred={isBlurred}
          />
        )}

        {isProject && (
          <div className="row g-5">
            <div className="col-12">
              <EditableDetailCard
                title="Purchase Order"
                subtitle="PO tracking — set from the lead's Lead Status step on receipt"
                icon="bi bi-receipt"
                accentColor="green"
                canEdit={false}
                values={{ poStatus: rawLead?.poStatus || '', poNumber: ad?.poNumber || '', poDate: ad?.poDate || '' }}
                onSave={d => saveSection('purchaseOrder', d)}
              >
                {({ editing, draft, set }) => (
                  editing ? (
                    <>
                      <FieldRow label="PO Status"><SelectEditor value={draft.poStatus} options={poStatusOptions} onChange={v => set({ poStatus: v })} /></FieldRow>
                      <FieldRow label="PO Number"><TextEditor value={draft.poNumber} onChange={v => set({ poNumber: v })} placeholder="PO number" /></FieldRow>
                      <FieldRow label="PO Date" isLast><DateEditor value={draft.poDate} onChange={v => set({ poDate: v })} /></FieldRow>
                    </>
                  ) : (
                    <>
                      <DetailRow label="PO Status" value={rawLead?.poStatus ? <DetailStatusBadge status={String(rawLead.poStatus)} /> : DASH} />
                      <DetailRow label="PO Number" value={ad?.poNumber || DASH} />
                      <DetailRow label="PO Date" value={fmtDate(ad?.poDate)} />
                      <DetailRow label="PO Document" value={<PoDocumentLink url={rawLead?.poFile} />} isLast />
                    </>
                  )
                )}
              </EditableDetailCard>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default CommercialsSection;
