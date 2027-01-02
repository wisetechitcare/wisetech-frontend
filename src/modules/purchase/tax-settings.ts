import type { GstRate, PurchaseLists, TaxTreatment } from '@/services/purchase';

/** The ids of the treatments every company has, and of two it once could pick. Its own have ids of their own. */
export enum TaxTreatmentId {
  TAXABLE = 'taxable',
  NIL = 'nil',
  EXEMPT = 'exempt',
  NON_GST = 'non_gst',
}

const NAMES: Record<string, string> = {
  [TaxTreatmentId.TAXABLE]: 'GST',
  [TaxTreatmentId.NIL]: 'Nil Rated',
  [TaxTreatmentId.EXEMPT]: 'Exempt',
  [TaxTreatmentId.NON_GST]: 'Non-GST',
};
const BUILT_IN: string[] = [TaxTreatmentId.TAXABLE, TaxTreatmentId.NON_GST];

/** For a treatment known by its id alone. */
export const treatmentOf = (id: string, hasRate = id === TaxTreatmentId.TAXABLE): TaxTreatment => ({
  id, name: NAMES[id] ?? id, hasRate, defaultName: BUILT_IN.includes(id) ? NAMES[id] : null,
});

/** What a purchase service from before the named treatments sends: ids and rates alone, or no treatments. */
interface OldLists extends Omit<PurchaseLists, 'taxTreatments' | 'gstRates'> {
  taxTreatments?: (TaxTreatment | string)[];
  gstRates: (GstRate | string)[];
}

export const withTaxSettings = ({ taxTreatments = BUILT_IN, gstRates, ...lists }: OldLists): PurchaseLists => ({
  ...lists,
  taxTreatments: taxTreatments.map((entry) => (typeof entry === 'string' ? treatmentOf(entry) : entry)),
  gstRates: gstRates.map((entry) => (typeof entry === 'string' ? { rate: entry, defaultRate: entry } : entry)),
});

/** Whether an item with this treatment has a GST rate too. */
export const hasGstRate = (id: string, lists?: Pick<PurchaseLists, 'taxTreatments'>) =>
  (lists?.taxTreatments.find((entry) => entry.id === id) ?? treatmentOf(id)).hasRate;
