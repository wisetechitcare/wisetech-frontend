import { useField } from "formik";
import { PartialDateField } from "@/ds/patterns/partial-date-field";
import { YEARLESS_YEAR } from "@utils/birthday";

/**
 * Formik adapter over the kit's `PartialDateField` (day + month, year optional). The only domain
 * fact it adds is `YEARLESS_YEAR`: the year saved when none is known, which the backend shares.
 * `label` is the caption: "Date of Birth" by default, "Anniversary" for the anniversary.
 */
export default function BirthdayField({ name, label = "Date of Birth" }: { name: string; label?: string }) {
  const [field, , helpers] = useField<string>(name);
  return (
    <PartialDateField
      id={name}
      label={label}
      value={field.value}
      onValueChange={helpers.setValue}
      unknownYear={YEARLESS_YEAR}
    />
  );
}
