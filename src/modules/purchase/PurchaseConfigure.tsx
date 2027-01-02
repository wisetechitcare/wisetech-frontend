import { useState } from 'react';
import { Hash, Percent, Plus, ReceiptIndianRupee } from 'lucide-react';

import Button from '@/components/common/button/Button';
import { ConfirmDialog } from '@/ds/patterns/confirm-dialog';
import { EmptyState } from '@/ds/patterns/empty-state';
import { ConfigItemChip, ConfigPageLayout, ConfigSectionCard } from '@app/modules/configuration';
import DepartmentCodeDialog from './DepartmentCodeDialog';
import TaxSettingsDialog, { TaxPart } from './TaxSettingsDialog';

import { SP } from '@app/modules/configuration';
import { usePurchaseLists } from './usePurchaseLists';
import { useSaveTaxSettings } from './useSaveTaxSettings';
import type { Department, TaxSettings } from '@/services/purchase';

interface Entry {
  part: TaxPart;
  id: string;
  name: string;
  /** Of a built-in one. */
  defaultName: string | null;
}

/** A built-in one gets its default back; another goes. */
const without = ({ taxTreatments, gstRates }: TaxSettings, { part, id }: Entry): TaxSettings =>
  part === TaxPart.TREATMENT
    ? {
        gstRates,
        taxTreatments: taxTreatments.flatMap((one) =>
          one.id !== id ? one : one.defaultName ? { ...one, name: one.defaultName } : []),
      }
    : {
        taxTreatments,
        gstRates: gstRates.flatMap((one) =>
          one.rate !== id ? one : one.defaultRate ? { ...one, rate: one.defaultRate } : []),
      };

const CHIPS = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(280px, 100%), 1fr))', gap: SP.md, marginTop: SP.md };

/** The Configure tab of Item Master, for those with Write: what the item forms offer. */
export default function PurchaseConfigure() {
  const { data, isPending, isError, refetch } = usePurchaseLists();
  const [form, setForm] = useState<{ part: TaxPart; editing?: string } | null>(null);
  const [removing, setRemoving] = useState<Entry | null>(null);
  const [department, setDepartment] = useState<Department | null>(null);
  const save = useSaveTaxSettings();

  if (isError && !data) {
    return (
      <EmptyState
        title="The settings could not be loaded"
        description="Check your connection and try again."
        action={<Button onClick={() => void refetch()}>Retry</Button>}
      />
    );
  }

  const sections = [
    {
      part: TaxPart.TREATMENT,
      title: 'Tax Treatments',
      description: 'Options offered in the item form’s Tax Treatment picker',
      icon: ReceiptIndianRupee,
      entries: (data?.taxTreatments ?? []).map(({ id, name, defaultName }) => ({ part: TaxPart.TREATMENT, id, name, defaultName })),
    },
    {
      part: TaxPart.RATE,
      title: 'GST Rates',
      description: 'Options offered in the item form’s GST Rate picker',
      icon: Percent,
      entries: (data?.gstRates ?? []).map(({ rate, defaultRate }) => ({
        part: TaxPart.RATE, id: rate, name: `${rate}%`, defaultName: defaultRate && `${defaultRate}%`,
      })),
    },
  ];

  const confirmRemove = async (entry: Entry) => {
    if (!data) return;
    const isSaved = await save(without(data, entry), entry.defaultName ? `${entry.defaultName} restored` : `${entry.name} deleted`);
    // Thrown, it keeps the question open for another try.
    if (!isSaved) throw new Error('Not saved');
  };

  return (
    <ConfigPageLayout>
      <div style={{ display: 'flex', flexDirection: 'column', gap: SP.lg }}>
        {data?.departments && (
          <ConfigSectionCard
            title="Department Codes"
            description="The letters an item’s code starts with. Fixed once an item has them."
            icon={Hash}
            iconColor="primary"
            badge={{ label: String(data.departments.length) }}
          >
            <div style={CHIPS}>
              {data.departments.map((one) => (
                <ConfigItemChip
                  key={one.id}
                  item={{
                    id: one.id, name: `${one.code} · ${one.name}`, isBuiltin: one.locked, lockReason: `Items already have ${one.code} codes, so it can’t be changed`,
                  }}
                  canWrite
                  onEdit={() => setDepartment(one)}
                />
              ))}
            </div>
          </ConfigSectionCard>
        )}
        {sections.map(({ part, title, description, icon, entries }) => (
          <ConfigSectionCard
            key={part}
            title={title}
            description={description}
            icon={icon}
            iconColor="primary"
            badge={{ label: String(entries.length) }}
            loading={isPending}
            primaryAction={{
              label: `New ${part}`, icon: Plus, variant: 'primary', onClick: () => setForm({ part }),
            }}
          >
            <div style={CHIPS}>
              {entries.map((entry) => (
                <ConfigItemChip
                  key={entry.id}
                  item={entry}
                  canWrite
                  onEdit={({ id }) => setForm({ part, editing: id })}
                  onDelete={() => setRemoving(entry)}
                  onRestore={entry.defaultName ? setRemoving : undefined}
                />
              ))}
            </div>
          </ConfigSectionCard>
        ))}
      </div>
      {department && <DepartmentCodeDialog department={department} onClose={() => setDepartment(null)} />}
      {form && data && <TaxSettingsDialog {...form} settings={data} onClose={() => setForm(null)} />}
      {removing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setRemoving(null)}
          {...(removing.defaultName
            ? {
                title: 'Restore the default?',
                description: `“${removing.name}” goes back to its default, ${removing.defaultName}. It is built in, so it can’t be deleted.`,
                confirmLabel: 'Restore Default',
              }
            : {
                variant: 'delete' as const,
                title: `Delete ${removing.name}?`,
                description: removing.part === TaxPart.RATE
                  ? 'The item form no longer offers it. Items already saved with it keep it.'
                  : 'The item form no longer offers it. One that items use can’t be deleted.',
                confirmLabel: 'Delete',
              })}
          onConfirm={() => confirmRemove(removing)}
        />
      )}
    </ConfigPageLayout>
  );
}
