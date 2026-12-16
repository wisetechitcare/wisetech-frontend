import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import ProfessionalTaxSection from "./ProfessionalTaxSection";
import ProvidentFundSection from "./ProvidentFundSection";

import { animationsSettled } from "@/ds/lib/motion";
import { formatCurrency } from "@utils/currency";
import {
  DEFAULT_GENDER_SLABS,
  type DeductionConfig,
  type ProfessionalTaxConfig,
  type ProvidentFundConfig,
} from "./deduction-rules";

const FEMALE_SLABS = {
  ...DEFAULT_GENDER_SLABS,
  till: { ...DEFAULT_GENDER_SLABS.till, maxValue: 25000 },
  range: { ...DEFAULT_GENDER_SLABS.range, isActive: false },
  moreThan: { ...DEFAULT_GENDER_SLABS.moreThan, minValue: 25000, monthlyTax: 200 },
};

const MALE_AND_FEMALE: DeductionConfig = {
  professionalTax: { male: DEFAULT_GENDER_SLABS, female: FEMALE_SLABS },
  // Saved before the wage cap existed: no applyWageCeiling key, which payroll reads as capped.
  providentFund: { name: "Provident Fund", type: "percentage", deduction: 12 },
};

interface DemoProps {
  initial: DeductionConfig;
  canEdit: boolean;
  onSave: (config: DeductionConfig) => void;
}

/** Both sections over one in-memory DEDUCTIONS row, saved the way the screen saves it. */
function Demo({ initial, canEdit, onSave }: DemoProps) {
  const [config, setConfig] = useState<DeductionConfig>(initial);
  const save = async (next: DeductionConfig) => {
    onSave(next);
    setConfig(next);
    return true;
  };
  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <ProfessionalTaxSection
        professionalTax={config.professionalTax}
        canEdit={canEdit}
        loading={false}
        saving={false}
        onSave={(professionalTax: ProfessionalTaxConfig) => save({ ...config, professionalTax })}
      />
      <ProvidentFundSection
        providentFund={config.providentFund}
        canEdit={canEdit}
        loading={false}
        saving={false}
        onSave={(providentFund: ProvidentFundConfig) =>
          save({ ...config, providentFund: { ...config.providentFund, ...providentFund } })
        }
      />
    </div>
  );
}

/**
 * Salary Configuration → Deduction Rules. Professional Tax is set per gender, including a slab for
 * employees whose gender is Other, Non-binary or Prefer not to say; payroll leaves those employees out,
 * with the reason, while anyone else is charged and that slab is missing. Provident Fund is charged on
 * Basic + DA, capped at the ₹15,000 PF wage unless the company turns the cap off.
 */
const meta = {
  title: "Screens/Payroll/Deduction Rules",
  component: Demo,
  args: { initial: MALE_AND_FEMALE, canEdit: true, onSave: fn() },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Male and Female are charged and Other has no slab: the screen warns, and one click adds it. */
export const OtherGendersSlabMissing: Story = {
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText("No Slab for Other Genders")).toBeVisible();
    await expect(canvas.getByText(`Up to ${formatCurrency(25000)}`)).toBeVisible();

    const ptSection = canvas.getByRole("heading", { level: 2, name: /Professional Tax/ }).closest("[data-slot=card]");
    await userEvent.click(within(ptSection as HTMLElement).getByRole("button", { name: "Configure" }));
    const dialog = await screen.findByRole("dialog", { name: /Professional Tax Slabs/ });
    await animationsSettled();

    await userEvent.click(within(dialog).getByRole("button", { name: "Add Slab From Male" }));
    await expect(within(dialog).getByRole("group", { name: "Other Genders" })).toBeVisible();
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(args.onSave).toHaveBeenCalledTimes(1));
    const saved = (args.onSave as ReturnType<typeof fn>).mock.calls[0][0] as DeductionConfig;
    await expect(saved.professionalTax?.other).toEqual(DEFAULT_GENDER_SLABS);
    await expect(saved.professionalTax?.female).toEqual(FEMALE_SLABS);
    await waitFor(() => expect(canvas.queryByText("No Slab for Other Genders")).not.toBeInTheDocument());
    await animationsSettled();
  },
};

/** A PF row saved before the cap existed reads as capped; turning the cap off is saved as false. */
export const ProvidentFundWageCap: Story = {
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText(`${formatCurrency(15000)}, so at most ${formatCurrency(1800)} a month`)).toBeVisible();

    const pfSection = canvas.getByRole("heading", { level: 2, name: /Provident Fund/ }).closest("[data-slot=card]");
    await userEvent.click(within(pfSection as HTMLElement).getByRole("button", { name: "Configure" }));
    const dialog = await screen.findByRole("dialog", { name: /Employee Provident Fund/ });
    await animationsSettled();

    const cap = within(dialog).getByRole("switch", { name: /cap the pf wage/i });
    await expect(cap).toBeChecked();
    await userEvent.click(cap);
    await expect(within(dialog).getByText(/Off: PF is charged on the full Basic \+ DA/)).toBeVisible();
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(args.onSave).toHaveBeenCalledTimes(1));
    const saved = (args.onSave as ReturnType<typeof fn>).mock.calls[0][0] as DeductionConfig;
    await expect(saved.providentFund).toEqual({
      name: "Provident Fund",
      type: "percentage",
      deduction: 12,
      applyWageCeiling: false,
    });
    await waitFor(() => expect(canvas.getByText("None. PF is charged on the full Basic + DA")).toBeVisible());
    await animationsSettled();
  },
};

/** Nothing saved yet: each section says what happens until it is set up. */
export const NotSetUp: Story = {
  args: { initial: {} },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No Professional Tax Set Up")).toBeVisible();
    await expect(canvas.getByText("No Provident Fund Set Up")).toBeVisible();
    await expect(canvas.queryByText("No Slab for Other Genders")).not.toBeInTheDocument();
  },
};

/** Without the salary edit permission the rules are shown but cannot be configured. */
export const ReadOnly: Story = {
  args: { canEdit: false },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "Configure" })).not.toBeInTheDocument();
    await expect(canvas.getByText("12% of Basic + DA")).toBeVisible();
  },
};
