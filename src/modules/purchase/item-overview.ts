import { ITEM_TYPE_OPTIONS, STEP_FIELDS, TAX_OPTIONS, TaxTreatment, isAmount, validateItem, type ItemFormValues } from './item-form';

import type { WizardRailStep } from '@/shared/form-engine/components/WizardSidebar/WizardSidebar';
import type { SummaryRow } from '@/shared/form-engine/types/formEngine.types';
import type { PurchaseLists } from '@/services/purchase';
import { formatCurrencyDecimal } from '@utils/currency';

export const ITEM_STEPS = [
  { id: 'item', label: 'Item', title: 'Item Details', subtitle: 'Picture, name, category and codes' },
  { id: 'units', label: 'Units & Tax', title: 'Units & Tax', subtitle: 'Units, GST, rate and stock' },
  { id: 'suppliers', label: 'Suppliers', title: 'Suppliers', subtitle: 'Who you buy it from' },
];
const SUPPLIERS_STEP = 2;

/** The steps for the list on the left. A step is done when nothing in it would stop a save. */
export function itemSteps(values: ItemFormValues, errors: object, current: number, lists?: PurchaseLists): WizardRailStep[] {
  const wrong = new Set(Object.keys(validateItem(values, lists)).map((path) => path.split('.')[0]));
  return ITEM_STEPS.map(({ id, label, subtitle }, index) => {
    const fields: string[] = STEP_FIELDS[index];
    const valid = !fields.some((field) => wrong.has(field));
    // Nothing is required of the suppliers, so blank they count only once passed.
    const isDone = valid && (index !== SUPPLIERS_STEP || index < current || values.suppliers.length > 0 || !!values.barcode);
    const hasShownError = fields.some((field) => field in errors);
    const status = hasShownError ? 'error' : index === current ? 'active' : isDone ? 'completed' : 'pending';
    return { id, label, subtitle, status, isDone: isDone && !hasShownError };
  });
}

/** What has been filled in so far, for the panel on the right. An empty value shows as a dash. */
export function itemSummary(values: ItemFormValues, code?: string): SummaryRow[] {
  const labelOf = (options: { value: string; label: string }[], value: string) =>
    options.find((option) => option.value === value)?.label ?? value;
  const gst = values.taxTreatment === TaxTreatment.TAXABLE
    ? values.gstRate && `${values.gstRate}%`
    : labelOf(TAX_OPTIONS, values.taxTreatment);
  return [
    { label: 'Name', value: values.name.trim(), isStrong: true },
    { label: 'Code', value: code ?? (values.code.trim() || 'Automatic') },
    { label: 'Type', value: labelOf(ITEM_TYPE_OPTIONS, values.type) },
    { label: 'Category', value: [values.category, values.subCategory].filter(Boolean).join(' › ') },
    { label: 'Base Unit', value: values.unit },
    { label: 'Rate', value: isAmount(values.rate) ? formatCurrencyDecimal(values.rate.trim(), 'INR') : '' },
    { label: 'GST', value: gst },
    { label: 'Suppliers', value: values.suppliers.length ? String(values.suppliers.length) : '' },
    { label: 'Preferred', value: values.supplierDetails.find((row) => row.supplierId === values.preferredSupplier)?.name },
  ];
}
