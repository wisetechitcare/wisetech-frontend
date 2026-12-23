// Sample lists for the screen-only build. Each becomes a per-tenant setting when saving lands.
import type { ItemType } from './item-form';

export const CATEGORIES: Record<ItemType, string[]> = {
  material: ['Electrical', 'Plumbing', 'HVAC', 'Fire Fighting', 'Civil / Misc'],
  service: ['Design & Drafting', 'Testing & Commissioning', 'Site Survey', 'Statutory Approvals', 'Maintenance (AMC)'],
  labour: ['Electrician', 'Plumber', 'Fitter', 'Welder', 'Helper', 'Supervisor'],
};

export const SUB_CATEGORIES: Record<string, string[]> = {
  Electrical: ['Cables & wires', 'Cable trays', 'Switchgear & panels', 'Lighting'],
  Plumbing: ['Pipes', 'Fittings', 'Valves', 'Pumps'],
  HVAC: ['Ducting', 'AC units', 'Insulation'],
  'Fire Fighting': ['Sprinklers', 'Hydrants', 'Fire pumps'],
  'Civil / Misc': ['Cement & masonry', 'Paint', 'Fasteners'],
};

export const UNITS: Record<ItemType, string[]> = {
  material: ['Nos', 'Mtr', 'Kg', 'Bag', 'Set', 'Sq.m'],
  service: ['Job', 'Visit', 'Day', 'Hour', 'Lump sum'],
  labour: ['Day', 'Hour', 'Mtr', 'Sq.ft', 'Lump sum'],
};

/** GST rates change by notification, so they are dated. Oldest first. */
export const GST_RATE_SETS: { from: string; rates: string[] }[] = [
  { from: '2025-09-22', rates: ['0.25', '3', '5', '18', '40'] },
];

/** `date` is YYYY-MM-DD. */
export function gstRatesOn(date: string): string[] {
  return GST_RATE_SETS.filter((set) => set.from <= date).at(-1)?.rates ?? [];
}

export const TDS_WORK_TYPES = ['Contract', 'Professional', 'Technical'];

export const SAMPLE_SUPPLIERS = ['Sample Supplier A', 'Sample Supplier B', 'Sample Supplier C'];

export const toOptions = (values: string[]) => values.map((value) => ({ value, label: value }));
