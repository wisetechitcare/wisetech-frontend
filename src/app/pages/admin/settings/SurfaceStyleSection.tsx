/**
 * Glass vs Material — the kit's Surface Style section (ADR-001), replacing the MUI block that
 * used to live inside `AppearancePanel`. Frosted Glass applies only to chrome (header, sidebar):
 * data surfaces (cards, tables, dialogs) stay flat in both styles, per the kit's performance
 * principle (`src/storybook/docs/Introduction.mdx` — no blur on data surfaces).
 *
 * Two-tier, same as before: an org admin sets the organization default (`company.interfaceStyle`),
 * and each user can follow it ("Org default") or pin their own. State and persistence are
 * untouched — this only replaces the MUI presentation with kit components.
 */
import { useCallback, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Layers } from 'lucide-react';
import { toast } from '@/ds/ui/sonner';
import { ToggleGroup, ToggleGroupItem } from '@/ds/ui/toggle-group';
import { SettingsSection, SettingsRow } from '@/ds/patterns/settings-section';
import { usePermission } from '@hooks/usePermission';
import { saveCurrentCompanyInfo } from '@redux/slices/company';
import type { RootState } from '@redux/store';
import { updateCompanyOverview } from '@services/company';
import { useAppearance } from '@app/theme/ColorMode';
import type { SurfacePreference, SurfaceStyle } from '@app/theme/appearance';

const USER_OPTIONS: ReadonlyArray<{ value: SurfacePreference; label: string }> = [
  { value: 'inherit', label: 'Org default' },
  { value: 'material', label: 'Material' },
  { value: 'glass', label: 'Glass' },
];

const ORG_OPTIONS: ReadonlyArray<{ value: SurfaceStyle; label: string }> = [
  { value: 'material', label: 'Material' },
  { value: 'glass', label: 'Glass' },
];

/** Org admin's default for everyone on "Org default". Same save path and permission as before. */
function OrgSurfaceDefaultRow() {
  const dispatch = useDispatch();
  const canManageOrg = usePermission('settings.manage.all');
  const { orgSurface } = useAppearance();
  // The whole record: saveCurrentCompanyInfo REPLACES currentCompany rather than merging.
  const currentCompany = useSelector((s: RootState) => (s as any)?.company?.currentCompany);
  const companyId: string | undefined = currentCompany?.id;
  const [saving, setSaving] = useState(false);

  const save = useCallback(async (next: SurfaceStyle) => {
    if (!companyId) {
      toast.error('Could not load your organization', { description: 'Reload the page and try again.' });
      return;
    }
    setSaving(true);
    try {
      const res = await updateCompanyOverview(companyId, { interfaceStyle: next } as any);
      if (!res || res.hasError) throw new Error('Update rejected');
      dispatch(saveCurrentCompanyInfo({ ...currentCompany, interfaceStyle: next }) as any);
      toast.success(`Organization default is now ${next === 'glass' ? 'Glass' : 'Material'}`);
    } catch {
      toast.error('Could not save the organization interface style');
    } finally {
      setSaving(false);
    }
  }, [companyId, currentCompany, dispatch]);

  if (!canManageOrg) return null;

  return (
    <SettingsRow
      label="Organization default"
      description={
        orgSurface
          ? 'Applies to everyone on "Org default".'
          : 'Not set — everyone on "Org default" sees Material.'
      }
      control={
        <ToggleGroup
          aria-label="Organization interface style"
          variant="outline"
          size="sm"
          spacing={0}
          value={[orgSurface ?? 'material']}
          onValueChange={(next) => next[0] && save(next[0] as SurfaceStyle)}
        >
          {ORG_OPTIONS.map((o) => (
            <ToggleGroupItem key={o.value} value={o.value} disabled={saving || !companyId}>
              {o.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      }
    />
  );
}

export function SurfaceStyleSection() {
  const { surface, surfacePreference, setSurface } = useAppearance();

  return (
    <SettingsSection
      tone="info"
      icon={<Layers aria-hidden />}
      title="interface style"
      description="Frosted translucent chrome, or opaque surfaces throughout."
    >
      <SettingsRow
        label="Your interface style"
        description={
          surfacePreference === 'inherit'
            ? `Following your organization: ${surface === 'glass' ? 'Glass' : 'Material'}.`
            : surface === 'glass'
              ? 'Glass: the header and sidebar are translucent and blur what is behind them. Cards, tables and dialogs stay flat.'
              : 'Material: every surface is opaque, separated by elevation instead of blur — steadier on low-powered devices and easier to read over busy backgrounds.'
        }
        control={
          <ToggleGroup
            aria-label="Your interface style"
            variant="outline"
            size="sm"
            spacing={0}
            value={[surfacePreference]}
            onValueChange={(next) => next[0] && setSurface(next[0] as SurfacePreference)}
          >
            {USER_OPTIONS.map((o) => (
              <ToggleGroupItem key={o.value} value={o.value}>
                {o.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        }
      />
      <OrgSurfaceDefaultRow />
    </SettingsSection>
  );
}

export default SurfaceStyleSection;
