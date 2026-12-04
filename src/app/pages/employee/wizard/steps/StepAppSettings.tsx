import { useEffect, useState } from "react";
import { useFormikContext } from "formik";
import { fetchAllEmployees } from "@services/employee";
import {
  ToneChip,
  WtChoiceField,
  WtFieldFormik,
} from "@app/modules/common/components/ui";
import { MonthPickerField } from "@/ds/ui/month-picker-field";
// Leave Settings section removed — no longer needed
// import LeaveAllocationStep from "../forms/LeaveAllocationStep";
import AppSettings from "../forms/AppSettings";
import WizardSectionLayout from "./WizardSectionLayout";
import { useSalaryMaster } from "@modules/payroll/hooks/useSalaryComponentNames";
import { RateField } from "@/ds/patterns/rate-field";
import {
  PAY_BASIS_UNIT_OPTIONS,
  payRateHint,
  type PayBasis,
} from "@modules/payroll/payBasis";
import { useCurrencyCode } from "@hooks/useCurrency";
import { useDefaultPayBasis } from "@modules/payroll/hooks/useDefaultPayBasis";
import { formatCurrencyRounded } from "@utils/currency";
import { MIN_VALID_ANNUAL_CTC } from "@utils/ctc";
import "./Step2.css";

// ── 1. Reporting Config ───────────────────────────────────────────────────────
function ReportingConfig() {
  const [managerOptions, setManagerOptions] = useState<any[]>([]);

  useEffect(() => {
    async function getManagers() {
      const {
        data: { employees },
      } = await fetchAllEmployees();
      const options = employees.map((emp: any) => ({
        value: emp.id,
        label: `${emp.users.firstName} ${emp.users.lastName}`,
      }));
      setManagerOptions(options);
    }
    getManagers();
  }, []);

  return (
    <div className="row">
      <div className="col-lg-6 col-md-6 col-sm-12">
        <WtFieldFormik
          name="reportsToId"
          label="Reporting Manager"
          placeholder="Select reporting manager"
          options={managerOptions}
          searchable
          clearable
        />
      </div>
    </div>
  );
}

// ── 2. Financial Config ───────────────────────────────────────────────────────
function FinancialConfig({
  formikProps,
  editMode,
}: {
  formikProps: any;
  editMode: boolean;
}) {
  const { resolveComponent } = useSalaryMaster();
  const currency = useCurrencyCode();
  const defaultBasis = useDefaultPayBasis(!editMode);
  const tds1Comp = resolveComponent("Professional Fees");
  const tds2Comp = resolveComponent("TDS 2");
  const tds1Name = tds1Comp?.shortCode
    ? tds1Comp.shortCode
    : tds1Comp?.displayName
      ? tds1Comp.displayName
      : "Tax Deducted at Source (TDS)";
  const tds2Name = tds2Comp?.shortCode
    ? tds2Comp.shortCode
    : tds2Comp?.displayName
      ? tds2Comp.displayName
      : "TDS 2";

  const formatINNumber = (val: any) => {
    if (!val) return "";
    return Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(
      Number(val),
    );
  };
  const parseINNumber = (val: string) => val.replace(/,/g, "");

  const ctcValue = parseFloat(formikProps.values.ctcInLpa || "0");
  const isCTCReadonly = editMode && ctcValue > 0;

  const basis: PayBasis = formikProps.values.payBasis ?? defaultBasis;
  const rateAmount: number | null =
    formikProps.values.rateAmount != null
      ? Number(formikProps.values.rateAmount)
      : ctcValue || null;
  const hint = payRateHint(basis, rateAmount, null, null, currency);

  const rateAmountProblem = (() => {
    if (rateAmount == null || !Number.isFinite(rateAmount) || rateAmount <= 0)
      return "Enter an amount greater than zero.";
    if (basis === "ANNUAL" && rateAmount < MIN_VALID_ANNUAL_CTC)
      return `Annual CTC must be at least ${formatCurrencyRounded(MIN_VALID_ANNUAL_CTC, currency)}.`;
    if (basis === "MONTHLY" && rateAmount * 12 < MIN_VALID_ANNUAL_CTC)
      return `Monthly salary must be at least ${formatCurrencyRounded(Math.ceil(MIN_VALID_ANNUAL_CTC / 12), currency)}.`;
    return null;
  })();

  const handleRateChange = (next: { unit: string; amount: number | null }) => {
    const nextBasis = next.unit as PayBasis;
    formikProps.setFieldValue("payBasis", nextBasis);
    formikProps.setFieldValue("rateAmount", next.amount);
    if (nextBasis === "ANNUAL") {
      formikProps.setFieldValue("ctcInLpa", next.amount ?? "");
    } else if (nextBasis === "MONTHLY") {
      formikProps.setFieldValue(
        "ctcInLpa",
        next.amount != null ? next.amount * 12 : "",
      );
    } else {
      formikProps.setFieldValue("ctcInLpa", "");
    }
  };

  const pfEnabled =
    String(formikProps.values.professionalFeesEnabled) === "true";
  const pfType =
    formikProps.values.professionalFeesType === "PERCENTAGE"
      ? "PERCENTAGE"
      : "FIXED";
  const tds2Enabled = String(formikProps.values.tds2Enabled) === "true";
  const tds2Type =
    formikProps.values.tds2Type === "PERCENTAGE" ? "PERCENTAGE" : "FIXED";
  const retentionEnabled =
    String(formikProps.values.retentionEnabled) === "true";
  const retentionType =
    formikProps.values.retentionType === "PERCENTAGE" ? "PERCENTAGE" : "FIXED";

  // Retention start month auto-fills from the joining month the moment HR
  // enables the toggle — stays editable afterwards. Month-only: stored as
  // the first day of the month ('YYYY-MM-01').
  useEffect(() => {
    if (
      retentionEnabled &&
      !formikProps.values.retentionStartDate &&
      formikProps.values.dateOfJoining
    ) {
      formikProps.setFieldValue(
        "retentionStartDate",
        `${String(formikProps.values.dateOfJoining).slice(0, 7)}-01`,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retentionEnabled]);

  return (
    <>
      {/* Pay rate (replaces the old CTC-only input) */}
      <div className="mb-4">
        <RateField
          unitLabel="Paid Per"
          units={PAY_BASIS_UNIT_OPTIONS}
          unit={basis}
          amount={rateAmount}
          currency={currency}
          hint={hint}
          error={
            formikProps.submitCount > 0 && rateAmountProblem
              ? rateAmountProblem
              : undefined
          }
          disabled={isCTCReadonly}
          lockedUnit={isCTCReadonly}
          lockedUnitReason={
            isCTCReadonly
              ? "Salary cannot be updated here — use the Increment option in the Salary module."
              : undefined
          }
          onChange={handleRateChange}
        />
      </div>

      {/* Professional Fees (TDS1) */}
      <div className="row">
        <div className="col-lg-4 col-md-4 col-sm-12 mb-3 mb-lg-0">
          <WtChoiceField
            name="professionalFeesEnabled"
            label="Employee Type"
            variant="cards"
            required
            options={[
              { label: "Contract Based", value: "true" },
              { label: "Salary Based", value: "false" },
            ]}
          />
        </div>

        {pfEnabled && (
          <>
            <div className="col-lg-4 col-md-4 col-sm-12 mb-3 mb-lg-0">
              <WtChoiceField
                name="professionalFeesType"
                label="Type"
                variant="segmented"
                required
                options={[
                  { label: "Fixed", value: "FIXED" },
                  { label: "Percentage", value: "PERCENTAGE" },
                ]}
              />
            </div>

            <div className="col-lg-4 col-md-4 col-sm-12">
              {pfType === "PERCENTAGE" ? (
                <WtFieldFormik
                  required
                  label={`${tds1Name} %`}
                  name="professionalFeesPercentage"
                  inputMode="decimal"
                />
              ) : (
                <WtFieldFormik
                  required
                  label={`${tds1Name} Amount`}
                  name="professionalFeesAmount"
                  formatValue={formatINNumber}
                  parseValue={parseINNumber}
                  inputMode="decimal"
                />
              )}
            </div>
          </>
        )}
      </div>

      {/* TDS2 — independent from TDS1 / PTAX */}
      <div className="separator separator-dashed my-6" />
      <div className="row">
        <div className="col-lg-4 col-md-4 col-sm-12 mb-3 mb-lg-0">
          <WtChoiceField
            name="tds2Enabled"
            label={`${tds2Name} (Additional)`}
            variant="switch"
            required
            clearRevealOnDisable
            clearOnDisable={["tds2Type", "tds2Amount", "tds2Percentage"]}
          />
        </div>

        {tds2Enabled && (
          <>
            <div className="col-lg-4 col-md-4 col-sm-12 mb-3 mb-lg-0">
              <WtChoiceField
                name="tds2Type"
                label={`${tds2Name} Type`}
                variant="segmented"
                required
                options={[
                  { label: "Fixed", value: "FIXED" },
                  { label: "Percentage", value: "PERCENTAGE" },
                ]}
              />
            </div>
            <div className="col-lg-4 col-md-4 col-sm-12">
              {tds2Type === "PERCENTAGE" ? (
                <WtFieldFormik
                  required
                  label={`${tds2Name} %`}
                  name="tds2Percentage"
                  inputMode="decimal"
                />
              ) : (
                <WtFieldFormik
                  required
                  label={`${tds2Name} Amount`}
                  name="tds2Amount"
                  formatValue={formatINNumber}
                  parseValue={parseINNumber}
                  inputMode="decimal"
                />
              )}
            </div>
          </>
        )}
      </div>

      {/* Retention (fresher bond) — monthly deduction between start & end dates */}
      <div className="separator separator-dashed my-6" />
      <div className="row">
        <div className="col-lg-4 col-md-4 col-sm-12 mb-3 mb-lg-0">
          <WtChoiceField
            name="retentionEnabled"
            label="Retention (Fresher Bond)"
            variant="switch"
            required
            clearRevealOnDisable
            clearOnDisable={[
              "retentionType",
              "retentionAmount",
              "retentionPercentage",
              "retentionStartDate",
              "retentionEndDate",
            ]}
          />
        </div>

        {retentionEnabled && (
          <>
            <div className="col-lg-4 col-md-4 col-sm-12 mb-3 mb-lg-0">
              <MonthPickerField
                label="Retention Start Month"
                placeholder="Auto-filled from joining month"
                isRequired
                value={formikProps.values.retentionStartDate}
                onChange={(iso) =>
                  formikProps.setFieldValue("retentionStartDate", iso, true)
                }
                isInvalid={
                  !!(
                    formikProps.touched.retentionStartDate &&
                    formikProps.errors.retentionStartDate
                  )
                }
                errorMessage={formikProps.errors.retentionStartDate}
              />
            </div>
            <div className="col-lg-4 col-md-4 col-sm-12">
              <MonthPickerField
                label="Retention End Month"
                placeholder="Retention End Month"
                isRequired
                value={formikProps.values.retentionEndDate}
                minValue={formikProps.values.retentionStartDate || undefined}
                onChange={(iso) =>
                  formikProps.setFieldValue("retentionEndDate", iso, true)
                }
                isInvalid={
                  !!(
                    formikProps.touched.retentionEndDate &&
                    formikProps.errors.retentionEndDate
                  )
                }
                errorMessage={
                  formikProps.errors.retentionEndDate ||
                  "Retention end month cannot be before the start month"
                }
              />
            </div>
          </>
        )}
      </div>

      {retentionEnabled && (
        <div className="row mt-4">
          <div className="col-lg-4 col-md-4 col-sm-12 mb-3 mb-lg-0">
            <WtChoiceField
              name="retentionType"
              label="Retention Type"
              variant="segmented"
              required
              options={[
                { label: "Fixed", value: "FIXED" },
                { label: "Percentage", value: "PERCENTAGE" },
              ]}
            />
          </div>
          <div className="col-lg-4 col-md-4 col-sm-12">
            {retentionType === "PERCENTAGE" ? (
              <WtFieldFormik
                required
                label="Retention % (per month)"
                name="retentionPercentage"
                inputMode="decimal"
              />
            ) : (
              <WtFieldFormik
                required
                label="Retention Amount (per month)"
                name="retentionAmount"
                formatValue={formatINNumber}
                parseValue={parseINNumber}
                inputMode="decimal"
              />
            )}
          </div>
        </div>
      )}
    </>
  );
}

// ── 4. Reimbursement Config ───────────────────────────────────────────────────
function ReimbursementConfig() {
  return (
    <div className="row">
      <div className="col-lg-6 col-md-6 col-sm-12">
        <WtFieldFormik
          label="Reimbursement Limit Per Request"
          name="reimbursementLimitPerRequest"
          inputMode="decimal"
        />
      </div>
    </div>
  );
}

// ── 5. Privacy Controls ───────────────────────────────────────────────────────
function PrivacyControls() {
  const { values } = useFormikContext<any>();
  const isHidden: boolean = values.isHiddenFromStaff === true;

  return (
    <div className="d-flex align-items-start justify-content-between gap-4">
      <div className="grow">
        <div className="fw-semibold text-gray-800 fs-6 mb-1">
          Hide From Staff Directory
        </div>
        <div className="text-muted fs-7">
          When enabled, this employee profile will only be visible to Admin
          users and the employee themselves. They retain full access to their
          own attendance, payroll, and leave — only their discoverability is
          restricted.
        </div>
      </div>
      <div className="shrink-0 pt-1">
        <WtChoiceField
          name="isHiddenFromStaff"
          label="Hide From Staff Directory"
          variant="switch"
        />
        <div className="text-center mt-1">
          <ToneChip
            dense
            tone={isHidden ? "danger" : "success"}
            label={isHidden ? "Hidden" : "Visible"}
          />
        </div>
      </div>
    </div>
  );
}

// ── Root component ────────────────────────────────────────────────────────────
function StepAppSettings({
  formikProps,
  editMode,
  sidebarProfile,
  activeSection,
  onSectionChange,
}: {
  formikProps: any;
  editMode: boolean;
  sidebarProfile?: any;
  activeSection: string;
  onSectionChange: (id: string) => void;
}) {
  useEffect(() => {
    if (!formikProps.submitCount) return;
    const errors = formikProps.errors || {};
    if (errors.reportsToId) {
      onSectionChange("reporting");
      return;
    }
    if (
      errors.ctcInLpa ||
      errors.rateAmount ||
      errors.professionalFeesPercentage ||
      errors.professionalFeesAmount
    ) {
      onSectionChange("financial");
      return;
    }
    if (errors.appRole) {
      onSectionChange("access");
      return;
    }
  }, [formikProps.submitCount, formikProps.errors, onSectionChange]);

  const sections = [
    { id: "reporting", title: "Reporting Config", icon: "profile-user" },
    { id: "financial", title: "Financial Config", icon: "wallet" },
    // Leave Settings section removed — no longer needed
    // { id: "leaves", title: "Custom Leave Allocation (optional)", icon: "calendar" },
    { id: "reimbursement", title: "Reimbursement Config", icon: "wallet" },
    { id: "access", title: "System Access Settings", icon: "setting-2" },
    { id: "privacy", title: "Privacy Controls", icon: "shield-tick" },
  ];

  const sectionContent: Record<string, any> = {
    reporting: <ReportingConfig />,
    financial: (
      <FinancialConfig formikProps={formikProps} editMode={editMode} />
    ),
    // Leave Settings section removed — no longer needed
    // leaves: (
    //     <LeaveAllocationStep />
    // ),
    reimbursement: <ReimbursementConfig />,
    access: <AppSettings />,
    privacy: <PrivacyControls />,
  };

  return (
    <WizardSectionLayout
      sections={sections}
      activeSection={activeSection}
      onSectionChange={onSectionChange}
      sidebarProfile={sidebarProfile}
    >
      {sectionContent[activeSection]}
    </WizardSectionLayout>
  );
}

export default StepAppSettings;
