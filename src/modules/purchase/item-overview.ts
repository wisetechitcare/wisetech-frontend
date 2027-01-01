import {
  ITEM_LABELS, ITEM_TYPE_OPTIONS, ItemType, STEP_FIELDS, UNIT_LABEL, isAmount, nextCodeOf, validateItem, type ItemFormValues,
} from './item-form';
import { hasGstRate } from './tax-settings';

import type { WizardRailStep } from '@/shared/form-engine/components/WizardSidebar/WizardSidebar';
import type { SummaryRow } from '@/shared/form-engine/types/formEngine.types';
import type { PurchaseLists } from '@/services/purchase';
import { formatCurrencyDecimal } from '@utils/currency';

/** The words around the form, by type. */
export const FORM_TEXT = {
  [ItemType.MATERIAL]: {
    title: 'Material Item', short: 'Item', add: 'Add Item', details: 'Item Details',
    detailsHint: 'Picture, QR code, name, category, unit and rate', taxHint: 'GST and HSN code',
  },
  [ItemType.SERVICE]: {
    title: 'Service Item', short: 'Service', add: 'Add Service', details: 'Service Details',
    detailsHint: 'Picture, name, category, unit, rate and scope of work', taxHint: 'GST, SAC code and TDS',
  },
  [ItemType.LABOUR]: {
    title: 'Labour Work', short: 'Labour', add: 'Add Labour Entry', details: 'Work Details',
    detailsHint: 'Picture, work title, category, pay basis, rate and description', taxHint: 'GST, SAC code and TDS',
  },
};

export const stepsFor = (type: ItemType) => {
  const { short, details, detailsHint, taxHint } = FORM_TEXT[type];
  const { suppliers } = ITEM_LABELS[type];
  return [
    { id: 'item', label: short, title: details, subtitle: detailsHint },
    { id: 'tax', label: 'Tax', title: 'Tax', subtitle: taxHint },
    // A material's are added on its own page.
    ...(type === ItemType.MATERIAL ? [] : [{ id: 'suppliers', label: suppliers, title: suppliers, subtitle: 'Who you buy it from' }]),
  ];
};
const SUPPLIERS_STEP = 2;

/** The steps for the list on the left. A step is done when nothing in it would stop a save. */
export function itemSteps(values: ItemFormValues, errors: object, current: number, lists?: PurchaseLists): WizardRailStep[] {
  const wrong = new Set(Object.keys(validateItem(values, lists)).map((path) => path.split('.')[0]));
  return stepsFor(values.type).map(({ id, label, subtitle }, index) => {
    const fields: string[] = STEP_FIELDS[index];
    const valid = !fields.some((field) => wrong.has(field));
    // Nothing is required of the suppliers, so blank they count only once passed.
    const isDone = valid && (index !== SUPPLIERS_STEP || index < current || values.suppliers.length > 0);
    const hasShownError = fields.some((field) => field in errors);
    const status = hasShownError ? 'error' : index === current ? 'active' : isDone ? 'completed' : 'pending';
    return { id, label, subtitle, status, isDone: isDone && !hasShownError };
  });
}

/** What has been filled in so far, for the panel on the right. An empty value shows as a dash. */
export function itemSummary(values: ItemFormValues, code?: string, lists?: PurchaseLists): SummaryRow[] {
  const labelOf = (options: { value: string; label: string }[], value: string) =>
    options.find((option) => option.value === value)?.label ?? value;
  const gst = hasGstRate(values.taxTreatment, lists)
    ? values.gstRate && `${values.gstRate}%`
    : lists?.taxTreatments.find((entry) => entry.id === values.taxTreatment)?.name;
  const labels = ITEM_LABELS[values.type];
  return [
    { label: labels.name, value: values.name.trim(), isStrong: true },
    { label: labels.code, value: code ?? nextCodeOf(values, lists) ?? 'Automatic' },
    { label: 'Type', value: labelOf(ITEM_TYPE_OPTIONS, values.type) },
    { label: 'Category', value: [values.category, values.subCategory, values.subService].filter(Boolean).join(' › ') },
    ...(values.parent ? [{ label: 'Variant of', value: values.parent.code }] : []),
    { label: UNIT_LABEL[values.type], value: values.unit },
    { label: labels.rate, value: isAmount(values.rate) ? formatCurrencyDecimal(values.rate.trim(), 'INR') : '' },
    { label: 'GST', value: gst },
    ...(values.type === ItemType.MATERIAL ? [] : [
      { label: labels.suppliers, value: values.suppliers.length ? String(values.suppliers.length) : '' },
      { label: labels.preferred, value: values.supplierDetails.find((row) => row.supplierId === values.preferredSupplier)?.name },
    ]),
  ];
}
