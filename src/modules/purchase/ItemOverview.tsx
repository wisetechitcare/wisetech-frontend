import { FileText, History, IndianRupee, QrCode, Ruler } from 'lucide-react';

import { DescriptionList } from '@/ds/patterns/description-list';
import { EntityCard } from '@/ds/patterns/entity-card';
import ItemLabelPanel from './ItemLabelPanel';

import { ITEM_LABELS, ItemType, UNIT_LABEL, listsFor } from './item-form';
import { usePurchaseLists } from './usePurchaseLists';
import type { ItemDetail } from '@/services/purchase';
import { formatCurrencyDecimal } from '@utils/currency';
import { formatDate } from '@utils/dateFormats';

/** What the page's header does not already say, under the headings the item's form has. Only what its type can have is listed. */
export default function ItemOverview({ item }: { item: ItemDetail }) {
  const labels = ITEM_LABELS[item.type];
  const isMaterial = item.type === ItemType.MATERIAL;
  const lists = usePurchaseLists();
  const taxLabel = listsFor(lists.data, item)?.taxTreatments.find((entry) => entry.id === item.taxTreatment)?.name;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <EntityCard title="Unit" icon={<Ruler />} tone="blue">
        <DescriptionList
          rows={[
            { label: UNIT_LABEL[item.type], value: item.unit },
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

      {isMaterial && (
        <EntityCard title="QR Code" icon={<QrCode />} tone="brand">
          <div className="space-y-4">
            <DescriptionList
              rows={[
                { label: labels.code, value: item.code },
                // Typed in before, when the form asked for it.
                ...(item.barcode ? [{ label: 'Manufacturer Barcode', value: item.barcode }] : []),
              ]}
            />
            <ItemLabelPanel item={item} />
          </div>
        </EntityCard>
      )}
    </div>
  );
}
