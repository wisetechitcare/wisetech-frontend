import { useState, type FormEvent } from 'react';

import Button from '@/components/common/button/Button';
import CheckboxField from '@/components/form/checkbox-field/CheckboxField';
import Input from '@/components/form/input/Input';
import { FormDialog } from '@/ds/patterns/form-dialog';

import { ButtonVariant } from '@/components/common/button/button-variants';
import { useSaveTaxSettings } from './useSaveTaxSettings';
import type { TaxSettings, TaxSettingsBody } from '@/services/purchase';

const FORM_ID = 'tax-settings';
/** The service's limit. */
const MAX_NAME = 60;

/** "12.50 %" is 12.5. Nothing for what cannot be a rate. */
const readRate = (typed: string) => {
  const text = typed.replace('%', '').trim();
  const rate = Number(text);
  return /^\d{1,3}(\.\d{1,2})?$/.test(text) && rate > 0 && rate <= 100 ? String(rate) : undefined;
};

/** Each is changed on its own. */
export enum TaxPart {
  TREATMENT = 'Tax Treatment',
  RATE = 'GST Rate',
}

interface TaxSettingsDialogProps {
  part: TaxPart;
  /** The id of the treatment, or the rate, being changed. None: a new one. */
  editing?: string;
  settings: TaxSettings;
  onClose: () => void;
}

/** One treatment or rate that the item forms offer, for the whole company. */
export default function TaxSettingsDialog({ part, editing, settings, onClose }: TaxSettingsDialogProps) {
  const { taxTreatments, gstRates } = settings;
  const isRate = part === TaxPart.RATE;
  const before = (isRate ? editing : taxTreatments.find((one) => one.id === editing)?.name) ?? '';
  const [value, setValue] = useState<string>(before);
  const [hasRate, setHasRate] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const save = useSaveTaxSettings();
  const change = (next: string) => {
    setValue(next);
    setError('');
  };
  /** What is wrong, or the settings to save. */
  const read = (): string | TaxSettingsBody => {
    if (isRate) {
      const rate = readRate(value);
      if (!rate) return 'Enter a rate above 0, up to 100, with at most 2 decimals';
      if (rate !== editing && gstRates.some((one) => one.rate === rate)) return `${rate}% is already there`;
      return {
        taxTreatments,
        gstRates: editing
          ? gstRates.map((one) => (one.rate === editing ? { ...one, rate } : one))
          : [...gstRates, { rate, defaultRate: null }],
      };
    }
    const name = value.trim();
    if (!name) return 'Enter a name';
    if (name.length > MAX_NAME) return `Use ${MAX_NAME} characters or fewer`;
    if (taxTreatments.some((one) => one.id !== editing && one.name.toLowerCase() === name.toLowerCase())) return `${name} is already there`;
    return {
      gstRates,
      taxTreatments: editing
        ? taxTreatments.map((one) => (one.id === editing ? { ...one, name } : one))
        : [...taxTreatments, { name, hasRate }],
    };
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSaving) return;
    const next = read();
    if (typeof next === 'string') return setError(next);
    setIsSaving(true);
    const isSaved = await save(next, `${part} ${editing ? 'updated' : 'added'}`);
    setIsSaving(false);
    if (isSaved) onClose();
  };

  return (
    <FormDialog
      open
      onOpenChange={(next) => !next && onClose()}
      title={`${editing ? 'Edit' : 'New'} ${part}`}
      size="sm"
      dirty={value !== before || hasRate}
      submitting={isSaving}
      footer={(requestClose) => (
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant={ButtonVariant.OUTLINE} disabled={isSaving} onClick={requestClose}>Cancel</Button>
          <Button type="submit" form={FORM_ID} loading={isSaving}>{editing ? 'Update' : 'Save'}</Button>
        </div>
      )}
    >
      <form id={FORM_ID} noValidate onSubmit={submit}>
        {isRate ? (
          <Input
            id="gst-rate"
            label="GST Rate (%)"
            required
            inputMode="decimal"
            autoComplete="off"
            value={value}
            onChange={(event) => change(event.target.value)}
            error={!!error}
            hint={error || (editing ? 'Items already saved keep the old rate' : 'Such as 12 or 0.25')}
          />
        ) : (
          <div className="flex flex-col gap-4">
            <Input
              id="tax-treatment"
              label={part}
              required
              autoComplete="off"
              value={value}
              onChange={(event) => change(event.target.value)}
              error={!!error}
              hint={error || (editing ? 'Items already saved show the new name too' : 'Such as Exempt or Import Duty')}
            />
            {!editing && (
              <CheckboxField
                id="has-rate"
                label="Has a GST Rate"
                hint="The item form then asks for the rate too. This can’t be changed later."
                checked={hasRate}
                onCheckedChange={setHasRate}
              />
            )}
          </div>
        )}
      </form>
    </FormDialog>
  );
}
