import { FileText, History, IndianRupee, Ruler } from 'lucide-react';

import { DescriptionList } from '@/ds/patterns/description-list';
import { EntityCard } from '@/ds/patterns/entity-card';

import { ITEM_LABELS, ItemType, TAX_OPTIONS, UNIT_LABEL } from './item-form';
import type { ItemDetail } from '@/services/purchase';
import { formatCurrencyDecimal } from '@utils/currency';
import { formatDate } from '@utils/dateFormats';

/** What the page's header does not already say, under the headings the item's form has. Only what its type can have is listed. */
export default function ItemOverview({ item }: { item: ItemDetail }) {
  const labels = ITEM_LABELS[item.type];
  const isMaterial = item.type === ItemType.MATERIAL;
  const taxLabel = TAX_OPTIONS.find((option) => option.value === item.taxTreatment)?.label;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <EntityCard title={isMaterial ? 'Units and Stock' : 'Unit'} icon={<Ruler />} tone="blue">
        <DescriptionList
          rows={[
            { label: UNIT_LABEL[item.type], value: item.unit },
            ...(isMaterial
              ? [
                  { label: 'Purchase Unit', value: item.purchaseUnit ?? 'Same as base unit' },
                  {
                    label: 'Other Units',
                    value: item.otherUnits.length > 0 && (
                      <ul className="m-0 list-none space-y-1 p-0">
                        {item.otherUnits.map(({ unit, factor }) => <li key={unit}>1 {unit} = {factor} {item.unit}</li>)}
                      </ul>
                    ) || null,
                  },
                  { label: 'Track Stock', value: item.trackStock ? 'Yes' : 'No' },
                  ...(item.trackStock ? [{ label: 'Minimum Stock', value: item.minStock && `${item.minStock} ${item.unit}` }] : []),
                ]
              : []),
          ]}
        />
      </EntityCard>

      <EntityCard title="Price and Tax" icon={<IndianRupee />} tone="green">
        <DescriptionList
          rows={[
            {
              label: 'Rate, excluding GST',
              value: item.rate === null ? null : `${formatCurrencyDecimal(item.rate, 'INR')} per ${item.unit}`,
              strong: item.rate !== null,
            },
            { label: 'Tax Treatment', value: taxLabel },
            { label: 'GST Rate', value: item.gstRate && `${item.gstRate}%` },
            { label: labels.taxCode, value: item.taxCode },
            ...(isMaterial ? [] : [{ label: 'Type of Work for TDS', value: item.tdsWorkType ?? 'Not applicable' }]),
          ]}
        />
      </EntityCard>

      <EntityCard title={labels.description} icon={<FileText />} tone="purple">
        <p className="m-0 text-sm break-words whitespace-pre-wrap">{item.description ?? '—'}</p>
      </EntityCard>

      <EntityCard title="Record" icon={<History />} tone="amber">
        <DescriptionList
          rows={[
            { label: 'Added On', value: formatDate(item.createdAt) },
            { label: 'Last Updated', value: formatDate(item.updatedAt) },
          ]}
        />
      </EntityCard>
    </div>
  );
}
