import { ReactNode, useState } from 'react';
import { ArrowUpDown, Building2, Car, Droplets, Layers, LandPlot, Plus, ShieldCheck, Warehouse, Wind } from 'lucide-react';

import { AreaUnitControl } from './AreaUnitControl';
import { DialogSpecCard } from './DialogSpecCard';
import { InlineSpecCard } from './InlineSpecCard';
import { SpecSectionDialog } from './SpecSectionDialog';
import { EmptyState } from '@/ds/patterns/empty-state';
import { StatCard } from '@/ds/patterns/stat-card';
import Button from '@/components/common/button/Button';
import { ButtonVariant } from '@/components/common/button/button-variants';
import { Skeleton } from '@/ds/ui/skeleton';

import { canSection } from '@utils/can';
import { CARDS } from './cards';
import { fillCount, floorShort, formatValue } from './format';
import { useProjectSpec } from './use-project-spec';

import type { CardDef, ProjectSpec } from './types';

interface ProjectSpecSheetProps {
  projectId: string;
  /** Plot and built-up area as the lead form holds them, shown while the sheet's own are empty. */
  leadAreas?: Record<string, string>;
}

const ICONS: Record<CardDef['section'], ReactNode> = {
  plotArea: <LandPlot />,
  structure: <Building2 />,
  parking: <Car />,
  services: <Warehouse />,
  waterDrainage: <Droplets />,
  envelopeOccupancy: <Wind />,
  lifts: <ArrowUpDown />,
  regulatory: <ShieldCheck />,
};

const INLINE: CardDef['section'][] = ['plotArea', 'envelopeOccupancy'];
const DASH = '—';

const keyFigures = (spec: ProjectSpec) => {
  const n = (key: string) => Number(spec[key]) || 0;
  const builtUp = formatValue(spec.builtUpArea, { key: 'builtUpArea', label: 'Built-up', type: 'number', unit: 'area' }, spec.areaUnit);
  const lifts = [
    n('passengerLiftCount') ? String(n('passengerLiftCount')) : '',
    n('serviceLiftCount') ? `${n('serviceLiftCount')} service` : '',
    n('fireLiftCount') ? `${n('fireLiftCount')} fire` : '',
  ].filter(Boolean).join(' + ');
  const cars = formatValue(spec.carParkingSlots, { key: 'carParkingSlots', label: 'Car parking', type: 'number' }, spec.areaUnit);
  return [
    { label: 'Built-up', value: builtUp || DASH, icon: <LandPlot />, tone: 'brand' },
    { label: 'Floors', value: floorShort(spec) || DASH, icon: <Layers />, tone: 'brand' },
    { label: 'Car parking', value: cars || DASH, icon: <Car />, tone: 'brand' },
    { label: 'Lifts', value: lifts || DASH, icon: <ArrowUpDown />, tone: 'brand' },
  ];
};

export function ProjectSpecSheet({ projectId, leadAreas }: ProjectSpecSheetProps) {
  const { spec, loading, failed, reload, save } = useProjectSpec(projectId);
  const [editing, setEditing] = useState<CardDef | null>(null);
  const [showAll, setShowAll] = useState<boolean>(false);
  const canEdit = canSection('projects', 'write');

  if (loading) {
    return (
      <div aria-busy="true" aria-label="Loading specifications" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-40 w-full rounded-xl" />)}
      </div>
    );
  }
  if (failed || !spec) {
    return (
      <EmptyState
        variant="error"
        size="sm"
        title="The specification sheet did not load"
        action={<Button type="button" variant={ButtonVariant.OUTLINE} onClick={() => reload()}>Retry</Button>}
      />
    );
  }

  const nothingYet = CARDS.every((card) => fillCount(card, spec).filled === 0);
  const floorsCard = CARDS.find((c) => c.section === 'structure') as CardDef;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <AreaUnitControl spec={spec} canEdit={canEdit} onSave={save} />
      </div>

      {nothingYet && !showAll ? (
        <EmptyState
          icon={<Layers />}
          title="No specifications yet"
          description={canEdit ? 'Start with the floors. The other sections can follow as the drawings arrive.' : 'Nobody has added this project’s specifications.'}
          action={canEdit ? (
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" startIcon={<Plus />} onClick={() => setEditing(floorsCard)}>Add floors</Button>
              <Button type="button" variant={ButtonVariant.OUTLINE} onClick={() => setShowAll(true)}>Show all sections</Button>
            </div>
          ) : undefined}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {keyFigures(spec).map((figure) => <StatCard key={figure.label} {...figure} hoverable={false} />)}
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {CARDS.map((card) => (INLINE.includes(card.section) ? (
              <InlineSpecCard key={card.section} card={card} spec={spec} icon={ICONS[card.section]} canEdit={canEdit}
                onSave={save} onReload={reload} hints={card.section === 'plotArea' ? leadAreas : undefined} />
            ) : (
              <DialogSpecCard key={card.section} card={card} spec={spec} icon={ICONS[card.section]} canEdit={canEdit} onEdit={() => setEditing(card)} />
            )))}
          </div>
        </>
      )}

      {editing && <SpecSectionDialog card={editing} spec={spec} onClose={() => setEditing(null)} onSave={save} onReload={reload} />}
    </div>
  );
}
