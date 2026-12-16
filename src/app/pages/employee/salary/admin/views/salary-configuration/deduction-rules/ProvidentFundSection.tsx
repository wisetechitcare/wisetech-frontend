import { useMemo, useState } from "react";
import { useFormikContext } from "formik";
import { Pencil, ShieldCheck } from "lucide-react";

import Button from "@/components/common/button/Button";
import SwitchField from "@/components/form/switch-field";
import { DescriptionList } from "@/ds/patterns/description-list";
import { EmptyState } from "@/ds/patterns/empty-state";
import { SettingsSection } from "@/ds/patterns/settings-section";
import { NumberField } from "@/ds/ui/number-field";
import DeductionFormDialog from "./DeductionFormDialog";

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { useFormField } from "@app/modules/common/hooks/useFormField";
import { formatCurrency } from "@utils/currency";
import {
  PF_WAGE_CEILING,
  cappedMonthlyPf,
  pfFormValues,
  providentFundSchema,
  type ProvidentFundConfig,
} from "./deduction-rules";

const wageCapText = (pf: ProvidentFundConfig): string =>
  pf.applyWageCeiling === false
    ? "None. PF is charged on the full Basic + DA"
    : `${formatCurrency(PF_WAGE_CEILING)}, so at most ${formatCurrency(cappedMonthlyPf(pf.deduction))} a month`;

function ProvidentFundFields() {
  const { values } = useFormikContext<ProvidentFundConfig>();
  const rate = useFormField<number | null>("deduction");
  const cap = useFormField<boolean>("applyWageCeiling");

  return (
    <>
      <NumberField
        label="Employee PF rate (%)"
        description="Charged on the Basic and Dearness Allowance earned in the month."
        value={rate.value ?? Number.NaN}
        onChange={(next) => rate.setValue(Number.isNaN(next) ? null : next)}
        onBlur={rate.onBlur}
        minValue={0}
        maxValue={100}
        step={0.01}
        steppers={false}
        isRequired
        isInvalid={rate.invalid}
        errorMessage={rate.error}
      />
      <div className="flex flex-col gap-1">
        <SwitchField
          name="applyWageCeiling"
          label={`Cap the PF wage at ${formatCurrency(PF_WAGE_CEILING)}`}
          checked={cap.value !== false}
          onCheckedChange={cap.setValue}
        />
        <p className="text-sm text-muted-foreground">
          {values.applyWageCeiling === false
            ? "Off: PF is charged on the full Basic + DA, however high."
            : `On: the statutory limit. Nobody pays more than ${formatCurrency(cappedMonthlyPf(values.deduction ?? 0))} a month.`}
        </p>
      </div>
    </>
  );
}

interface ProvidentFundSectionProps {
  providentFund?: ProvidentFundConfig;
  canEdit: boolean;
  loading: boolean;
  saving: boolean;
  /** Resolves true once saved, which closes the dialog. */
  onSave: (values: ProvidentFundConfig) => Promise<boolean>;
}

export default function ProvidentFundSection({
  providentFund,
  canEdit,
  loading,
  saving,
  onSave,
}: ProvidentFundSectionProps) {
  const [open, setOpen] = useState<boolean>(false);
  const initialValues = useMemo(() => pfFormValues(providentFund), [providentFund]);

  const configure = canEdit ? (
    <Button variant={ButtonVariant.TINTED} size={ButtonSize.SM} startIcon={<Pencil />} onClick={() => setOpen(true)}>
      Configure
    </Button>
  ) : undefined;

  return (
    <>
      <SettingsSection
        title="Employee Provident Fund (EPF)"
        description="The employee's share, charged on Basic + DA"
        icon={<ShieldCheck />}
        tone="cyan"
        loading={loading}
        divided={false}
        action={loading ? undefined : configure}
      >
        {providentFund ? (
          <DescriptionList
            columns="auto"
            rows={[
              { label: "Fund name", value: providentFund.name },
              { label: "Rate", value: `${providentFund.deduction}% of Basic + DA`, strong: true },
              { label: "Wage cap", value: wageCapText(providentFund) },
            ]}
          />
        ) : (
          <EmptyState
            size="sm"
            title="No Provident Fund Set Up"
            description="Nobody is charged PF until a rate is saved."
          />
        )}
      </SettingsSection>

      <DeductionFormDialog<ProvidentFundConfig>
        open={open}
        onOpenChange={setOpen}
        title="Employee Provident Fund"
        description="Changes apply from the next payroll run. Locked months keep what they were paid."
        icon={<ShieldCheck aria-hidden />}
        initialValues={initialValues}
        validationSchema={providentFundSchema}
        saving={saving}
        onSubmit={async (values) => {
          if (await onSave(values)) setOpen(false);
        }}
      >
        <ProvidentFundFields />
      </DeductionFormDialog>
    </>
  );
}
