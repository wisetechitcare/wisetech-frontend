import { useFormikContext } from "formik";
import { Utensils } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";
import type { CandidateFormValues } from "./candidateProfile";
import { FormCard } from "./FormCard";

const MEAL_OPTIONS = [
  { value: "0", label: "Vegetarian" },
  { value: "1", label: "Non-Vegetarian" },
  { value: "2", label: "Vegan" },
] as const;

/**
 * Candidate Additional Details leaf — meal preference only.
 * Omits dead hobbies/notes from MealPreference.tsx; does not edit that shared form.
 */
export function CandidateMealSection({ disabled }: { disabled?: boolean }) {
  const { values, setFieldValue } = useFormikContext<CandidateFormValues>();

  return (
    <FormCard icon={<Utensils />} tone="green" title="Dietary preference" description="Optional — used for office catering when they join.">
      <ToggleGroup
        aria-label="Meal preference"
        variant="outline"
        className="flex-wrap"
        value={values.meal ? [values.meal] : []}
        // Pressing the chosen one again keeps it: the old control had no "none" either.
        onValueChange={(next) => { if (next[0]) void setFieldValue("meal", next[0]); }}
        disabled={disabled}
      >
        {MEAL_OPTIONS.map((o) => <ToggleGroupItem key={o.value} value={o.value}>{o.label}</ToggleGroupItem>)}
      </ToggleGroup>
    </FormCard>
  );
}

export default CandidateMealSection;
