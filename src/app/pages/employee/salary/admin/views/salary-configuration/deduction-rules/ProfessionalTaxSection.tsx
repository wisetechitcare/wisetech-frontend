import { useMemo, useState } from "react";
import { Landmark, Pencil, TriangleAlert } from "lucide-react";

import Button from "@/components/common/button/Button";
import { DescriptionList, type DescriptionRow } from "@/ds/patterns/description-list";
import { EmptyState } from "@/ds/patterns/empty-state";
import { SectionHeader } from "@/ds/patterns/section-header";
import { SettingsSection } from "@/ds/patterns/settings-section";
import { Alert, AlertDescription, AlertTitle } from "@/ds/ui/alert";
import { Badge } from "@/ds/ui/badge";
import DeductionFormDialog from "./DeductionFormDialog";
import PtGenderFields from "./PtGenderFields";

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { formatCurrency } from "@utils/currency";
import {
  PT_GENDERS,
  activeRuleCount,
  monthName,
  otherSlabMissing,
  professionalTaxSchema,
  ptFormValues,
  type ProfessionalTaxConfig,
  type PtGenderSlabs,
} from "./deduction-rules";

const perMonth = (tax: number) => (tax === 0 ? "Nil" : `${formatCurrency(tax)} a month`);

function slabRows(slabs: PtGenderSlabs): DescriptionRow[] {
  const rows: DescriptionRow[] = [];
  const { till, range, moreThan, lastMonth } = slabs;
  if (till?.isActive) rows.push({ label: `Up to ${formatCurrency(till.maxValue)}`, value: perMonth(till.monthlyTax) });
  if (range?.isActive) {
    rows.push({
      label: `${formatCurrency(range.minValue)} to ${formatCurrency(range.maxValue)}`,
      value: perMonth(range.monthlyTax),
    });
  }
  if (moreThan?.isActive) {
    const exception = lastMonth?.isActive
      ? `, ${formatCurrency(lastMonth.monthlyTax)} in ${monthName(lastMonth.month)}`
      : "";
    rows.push({ label: `Above ${formatCurrency(moreThan.minValue)}`, value: `${perMonth(moreThan.monthlyTax)}${exception}` });
  }
  return rows;
}

interface ProfessionalTaxSectionProps {
  professionalTax?: ProfessionalTaxConfig;
  canEdit: boolean;
  loading: boolean;
  saving: boolean;
  /** Resolves true once saved, which closes the dialog. */
  onSave: (values: ProfessionalTaxConfig) => Promise<boolean>;
}

export default function ProfessionalTaxSection({
  professionalTax,
  canEdit,
  loading,
  saving,
  onSave,
}: ProfessionalTaxSectionProps) {
  const [open, setOpen] = useState<boolean>(false);
  const initialValues = useMemo(() => ptFormValues(professionalTax), [professionalTax]);
  const configured = PT_GENDERS.filter((gender) => professionalTax?.[gender.key]);

  const configure = canEdit ? (
    <Button variant={ButtonVariant.TINTED} size={ButtonSize.SM} startIcon={<Pencil />} onClick={() => setOpen(true)}>
      Configure
    </Button>
  ) : undefined;

  return (
    <>
      <SettingsSection
        title="Professional Tax"
        description="Monthly tax by salary slab, set for each gender"
        icon={<Landmark />}
        tone="blue"
        loading={loading}
        divided={false}
        action={loading ? undefined : configure}
      >
        {configured.length === 0 ? (
          <EmptyState
            size="sm"
            title="No Professional Tax Set Up"
            description="Nobody is charged Professional Tax until the slabs are added."
          />
        ) : (
          <div className="flex flex-col gap-6">
            {otherSlabMissing(professionalTax) && (
              <Alert variant="warning">
                <TriangleAlert aria-hidden />
                <AlertTitle>No Slab for Other Genders</AlertTitle>
                <AlertDescription>
                  Payroll leaves out employees whose gender is Other, Non-binary or Prefer not to say, and lists
                  them with this reason, until a slab is added for them.
                </AlertDescription>
              </Alert>
            )}
            <div className="grid gap-6 lg:grid-cols-3">
              {configured.map((gender) => {
                const slabs = professionalTax?.[gender.key] as PtGenderSlabs;
                const count = activeRuleCount(slabs);
                return (
                  <section key={gender.key} className="flex flex-col gap-3">
                    <SectionHeader
                      as="h3"
                      title={gender.label}
                      action={<Badge variant="neutral">{count === 1 ? "1 rule" : `${count} rules`}</Badge>}
                    />
                    <DescriptionList rows={slabRows(slabs)} columns={1} emptyText="No rule is applied." />
                  </section>
                );
              })}
            </div>
          </div>
        )}
      </SettingsSection>

      <DeductionFormDialog<ProfessionalTaxConfig>
        open={open}
        onOpenChange={setOpen}
        title="Professional Tax Slabs"
        description="Changes apply from the next payroll run. Locked months keep what they were paid."
        icon={<Landmark aria-hidden />}
        size="xl"
        initialValues={initialValues}
        validationSchema={professionalTaxSchema}
        saving={saving}
        onSubmit={async (values) => {
          if (await onSave(values)) setOpen(false);
        }}
      >
        {PT_GENDERS.map((gender) => (
          <PtGenderFields key={gender.key} gender={gender} />
        ))}
      </DeductionFormDialog>
    </>
  );
}
