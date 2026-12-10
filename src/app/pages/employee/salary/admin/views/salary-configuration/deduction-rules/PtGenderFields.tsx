import { useFormikContext } from "formik";
import type { ReactNode } from "react";
import { Copy, Trash2 } from "lucide-react";

import Button from "@/components/common/button/Button";
import IconButton from "@/components/common/button/IconButton";
import SelectField from "@/components/form/select-field";
import SwitchField from "@/components/form/switch-field";
import { FieldLegend, FieldSet } from "@/ds/ui/field";
import { NumberField } from "@/ds/ui/number-field";

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { useFormField } from "@app/modules/common/hooks/useFormField";
import { currencyInputFormat } from "@utils/currency";
import {
  MONTH_OPTIONS,
  PtGender,
  type ProfessionalTaxConfig,
  type PtGenderOption,
} from "./deduction-rules";

interface PathProps {
  name: string;
  label: string;
}

function MoneyField({ name, label }: PathProps) {
  const field = useFormField<number | null>(name);
  return (
    <NumberField
      label={label}
      value={field.value ?? Number.NaN}
      onChange={(next) => field.setValue(Number.isNaN(next) ? null : next)}
      onBlur={field.onBlur}
      minValue={0}
      formatOptions={currencyInputFormat()}
      steppers={false}
      isRequired
      isInvalid={field.invalid}
      errorMessage={field.error}
    />
  );
}

function MonthField({ name, label }: PathProps) {
  const field = useFormField<number | null>(name);
  return (
    <SelectField
      label={label}
      required
      options={MONTH_OPTIONS}
      value={field.value == null ? "" : String(field.value)}
      onValueChange={(next) => field.setValue(next === "" ? null : Number(next))}
      error={field.invalid}
      hint={field.error}
    />
  );
}

function ApplySwitch({ name }: { name: string }) {
  const field = useFormField<boolean>(name);
  return (
    <SwitchField
      name={name}
      label="Apply"
      checked={field.value === true}
      onCheckedChange={field.setValue}
      className="sm:pt-3"
    />
  );
}

interface RuleRowProps {
  legend: string;
  children: ReactNode;
  activeName: string;
}

function RuleRow({ legend, children, activeName }: RuleRowProps) {
  return (
    <FieldSet className="gap-0">
      <FieldLegend variant="label">{legend}</FieldLegend>
      <div className="grid items-start gap-3 sm:grid-cols-4">
        {children}
        <ApplySwitch name={activeName} />
      </div>
    </FieldSet>
  );
}

function SlabRows({ path }: { path: string }) {
  return (
    <div className="flex flex-col gap-5">
      <RuleRow legend="Salary up to" activeName={`${path}.till.isActive`}>
        <div className="sm:col-span-2">
          <MoneyField name={`${path}.till.maxValue`} label="Monthly salary up to" />
        </div>
        <MoneyField name={`${path}.till.monthlyTax`} label="Tax a month" />
      </RuleRow>
      <RuleRow legend="Salary between" activeName={`${path}.range.isActive`}>
        <MoneyField name={`${path}.range.minValue`} label="From" />
        <MoneyField name={`${path}.range.maxValue`} label="To" />
        <MoneyField name={`${path}.range.monthlyTax`} label="Tax a month" />
      </RuleRow>
      <RuleRow legend="Salary above" activeName={`${path}.moreThan.isActive`}>
        <div className="sm:col-span-2">
          <MoneyField name={`${path}.moreThan.minValue`} label="Monthly salary above" />
        </div>
        <MoneyField name={`${path}.moreThan.monthlyTax`} label="Tax a month" />
      </RuleRow>
      <RuleRow legend="One month charged differently" activeName={`${path}.lastMonth.isActive`}>
        <div className="sm:col-span-2">
          <MonthField name={`${path}.lastMonth.month`} label="Month" />
        </div>
        <MoneyField name={`${path}.lastMonth.monthlyTax`} label="Tax that month" />
      </RuleRow>
    </div>
  );
}

/**
 * One gender's Professional Tax slabs. "Other Genders" may be absent: then it offers to start from a
 * copy of the Male slab, because payroll leaves those employees out while anyone else is charged.
 */
export default function PtGenderFields({ gender }: { gender: PtGenderOption }) {
  const { values, setFieldValue } = useFormikContext<ProfessionalTaxConfig>();
  const slabs = values[gender.key];
  const isOther = gender.key === PtGender.OTHER;

  return (
    <div className="rounded-2xl border p-4">
      <FieldSet className="gap-4">
        <FieldLegend className="mb-0">{gender.label}</FieldLegend>
        {isOther && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">
              Used for employees whose gender is Other, Non-binary or Prefer not to say.
            </p>
            {slabs && (
              <IconButton
                icon={<Trash2 />}
                label="Remove the slab for other genders"
                tooltip
                variant={ButtonVariant.GHOST}
                size={ButtonSize.SM}
                onClick={() => void setFieldValue(gender.key, undefined)}
              />
            )}
          </div>
        )}
        {slabs ? (
          <SlabRows path={gender.key} />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted p-4">
            <p className="min-w-0 flex-1 basis-64 text-sm">
              No slab yet. While Male or Female employees are charged, payroll leaves these employees out
              until a slab is added.
            </p>
            <Button
              variant={ButtonVariant.OUTLINE}
              size={ButtonSize.SM}
              startIcon={<Copy />}
              onClick={() => void setFieldValue(gender.key, values.male)}
            >
              Add Slab From Male
            </Button>
          </div>
        )}
      </FieldSet>
    </div>
  );
}
