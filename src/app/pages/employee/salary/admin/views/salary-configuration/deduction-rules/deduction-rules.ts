import * as Yup from "yup";

/**
 * The DEDUCTIONS configuration as the payroll engine reads it (backend `salaryCalculations.ts`:
 * `resolvePTFromSlabs` for Professional Tax, `calculateDeductions` for Provident Fund). Key names are
 * the stored JSON's, so they must not change.
 */

export enum PtGender {
  MALE = "male",
  FEMALE = "female",
  OTHER = "other",
}

export interface PtGenderOption {
  key: PtGender;
  label: string;
}

/** Every gender a slab can be set for. "Other" covers Other, Non-binary and Prefer not to say. */
export const PT_GENDERS: ReadonlyArray<PtGenderOption> = [
  { key: PtGender.MALE, label: "Male" },
  { key: PtGender.FEMALE, label: "Female" },
  { key: PtGender.OTHER, label: "Other Genders" },
];

export interface PtTillRule {
  minValue: number;
  maxValue: number;
  monthlyTax: number;
  isActive: boolean;
}

export interface PtRangeRule {
  minValue: number;
  maxValue: number;
  monthlyTax: number;
  isActive: boolean;
}

export interface PtMoreThanRule {
  minValue: number;
  monthlyTax: number;
  isActive: boolean;
}

/** The one month charged a different amount (Maharashtra's ₹300 in February). `month` is 0-based. */
export interface PtLastMonthRule {
  month: number;
  monthlyTax: number;
  isActive: boolean;
}

export interface PtGenderSlabs {
  till: PtTillRule;
  range: PtRangeRule;
  moreThan: PtMoreThanRule;
  lastMonth: PtLastMonthRule;
}

export type ProfessionalTaxConfig = Partial<Record<PtGender, PtGenderSlabs>>;

export interface ProvidentFundConfig {
  name: string;
  type: string;
  deduction: number;
  /** Charge PF on Basic + DA only up to the statutory wage. Absent means on (the engine's default). */
  applyWageCeiling?: boolean;
}

export interface DeductionConfig {
  professionalTax?: ProfessionalTaxConfig;
  providentFund?: ProvidentFundConfig;
  [otherKey: string]: unknown;
}

/** The statutory PF wage ceiling. Mirrors backend `PF_WAGE_CEILING` (`utils/payroll/providentFund.ts`). */
export const PF_WAGE_CEILING = 15_000;

export const DEFAULT_GENDER_SLABS: PtGenderSlabs = {
  till: { minValue: 0, maxValue: 7500, monthlyTax: 0, isActive: true },
  range: { minValue: 7501, maxValue: 10000, monthlyTax: 175, isActive: true },
  moreThan: { minValue: 10000, monthlyTax: 175, isActive: true },
  lastMonth: { month: 1, monthlyTax: 300, isActive: true },
};

export const DEFAULT_PROVIDENT_FUND: ProvidentFundConfig = {
  name: "Provident Fund",
  type: "percentage",
  deduction: 12,
  applyWageCeiling: true,
};

export const MONTH_OPTIONS = Array.from({ length: 12 }, (_, index) => ({
  value: String(index),
  label: new Date(2000, index, 1).toLocaleString("en-IN", { month: "long" }),
}));

export const monthName = (month: number): string => MONTH_OPTIONS[month]?.label ?? "";

/** Rows shown as "rules" on the summary: the last-month rule is an exception to the top slab, not a rule. */
export const activeRuleCount = (slabs: PtGenderSlabs): number =>
  [slabs.till, slabs.range, slabs.moreThan].filter((rule) => rule?.isActive).length;

const hasActiveRow = (slabs?: PtGenderSlabs): boolean =>
  !!slabs && Object.values(slabs).some((rule) => rule?.isActive === true);

/**
 * True when the company charges Professional Tax but has no slab for other genders — the case the
 * payroll run refuses (`PROFESSIONAL_TAX_SLAB_MISSING`), so the screen warns before a run does.
 */
export const otherSlabMissing = (pt?: ProfessionalTaxConfig): boolean =>
  !!pt && !pt.other && (hasActiveRow(pt.male) || hasActiveRow(pt.female));

/** The form starts from what is saved; Male and Female fall back to the defaults, Other stays absent. */
export const ptFormValues = (pt?: ProfessionalTaxConfig): ProfessionalTaxConfig => ({
  male: pt?.male ?? DEFAULT_GENDER_SLABS,
  female: pt?.female ?? DEFAULT_GENDER_SLABS,
  ...(pt?.other ? { other: pt.other } : {}),
});

export const pfFormValues = (pf?: ProvidentFundConfig): ProvidentFundConfig => ({
  ...DEFAULT_PROVIDENT_FUND,
  ...pf,
  applyWageCeiling: pf?.applyWageCeiling !== false,
});

/** The most PF one employee pays in a month while the wage cap is on. */
export const cappedMonthlyPf = (percent: number): number =>
  Math.round(PF_WAGE_CEILING * percent) / 100;

const amount = (label: string) =>
  Yup.number()
    .typeError(`Enter ${label}`)
    .required(`Enter ${label}`)
    .min(0, "Cannot be negative");

const genderSlabsSchema = Yup.object({
  till: Yup.object({
    minValue: Yup.number(),
    maxValue: amount("the salary limit"),
    monthlyTax: amount("the tax"),
    isActive: Yup.boolean(),
  }),
  range: Yup.object({
    minValue: amount("the lower salary"),
    maxValue: amount("the upper salary").when("minValue", ([minValue], schema) =>
      typeof minValue === "number" ? schema.min(minValue, "Must be at least the lower salary") : schema,
    ),
    monthlyTax: amount("the tax"),
    isActive: Yup.boolean(),
  }),
  moreThan: Yup.object({
    minValue: amount("the salary"),
    monthlyTax: amount("the tax"),
    isActive: Yup.boolean(),
  }),
  lastMonth: Yup.object({
    month: Yup.number().typeError("Choose a month").required("Choose a month").min(0).max(11),
    monthlyTax: amount("the tax"),
    isActive: Yup.boolean(),
  }),
});

export const professionalTaxSchema = Yup.object({
  male: genderSlabsSchema,
  female: genderSlabsSchema,
  other: genderSlabsSchema.default(undefined).optional(),
});

export const providentFundSchema = Yup.object({
  deduction: Yup.number()
    .typeError("Enter the PF rate")
    .required("Enter the PF rate")
    .min(0, "Cannot be negative")
    .max(100, "Cannot be more than 100%"),
  applyWageCeiling: Yup.boolean(),
});
