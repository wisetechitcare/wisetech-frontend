import { useState } from 'react';

import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/ds/ui/alert-dialog';
import Button from '@/components/common/button/Button';
import { ButtonVariant } from '@/components/common/button/button-variants';
import { ToggleGroup, ToggleGroupItem } from '@/ds/ui/toggle-group';

import { AREA_UNIT_LABEL, isFilled } from './format';
import type { SaveSection } from './use-project-spec';

import type { AreaUnit, ProjectSpec } from './types';

interface AreaUnitControlProps {
  spec: ProjectSpec;
  canEdit: boolean;
  onSave: SaveSection;
}

const AREA_COLUMNS = ['plotArea', 'builtUpArea', 'carpetArea', 'saleableArea', 'fsiArea', 'landscapeArea', 'openArea'];

const hasAreas = (spec: ProjectSpec) =>
  AREA_COLUMNS.some((c) => isFilled(spec[c]))
  || ['floors', 'serviceRooms'].some((c) => ((spec[c] ?? []) as Array<{ area?: number }>).some((row) => isFilled(row.area)));

export function AreaUnitControl({ spec, canEdit, onSave }: AreaUnitControlProps) {
  const [asking, setAsking] = useState<AreaUnit | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  const change = async (areaUnit: AreaUnit, convert: boolean) => {
    setSaving(true);
    await onSave('areaUnit', { areaUnit, convert });
    setSaving(false);
    setAsking(null);
  };

  const pick = (next: AreaUnit | undefined) => {
    if (!next || next === spec.areaUnit) return;
    if (hasAreas(spec)) setAsking(next);
    else change(next, false);
  };

  return (
    <div className="flex items-center gap-2">
      <span id="area-unit-label" className="text-sm text-muted-foreground">Area unit</span>
      {canEdit ? (
        <ToggleGroup aria-labelledby="area-unit-label" variant="outline" size="sm" spacing={0} disabled={saving}
          value={[spec.areaUnit]} onValueChange={(v) => pick(v[0] as AreaUnit | undefined)}>
          {(Object.keys(AREA_UNIT_LABEL) as AreaUnit[]).map((unit) => (
            <ToggleGroupItem key={unit} value={unit}>{AREA_UNIT_LABEL[unit]}</ToggleGroupItem>
          ))}
        </ToggleGroup>
      ) : (
        <span className="text-sm font-medium text-foreground">{AREA_UNIT_LABEL[spec.areaUnit]}</span>
      )}
      <AlertDialog open={!!asking} onOpenChange={(open) => !open && !saving && setAsking(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change the area unit to {asking ? AREA_UNIT_LABEL[asking] : ''}?</AlertDialogTitle>
            <AlertDialogDescription>
              Convert the numbers if they were entered in {AREA_UNIT_LABEL[spec.areaUnit]}. Only change the label if they were already in the new unit.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <Button type="button" variant={ButtonVariant.OUTLINE} disabled={saving} onClick={() => asking && change(asking, false)}>Only change the label</Button>
            <Button type="button" loading={saving} onClick={() => asking && change(asking, true)}>Convert the numbers</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
