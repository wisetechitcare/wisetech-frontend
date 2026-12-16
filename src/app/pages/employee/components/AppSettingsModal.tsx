import React, { useId, useState, useEffect } from "react";
import { Alert, AlertDescription } from '@/ds/ui/alert';
import { CircleAlert, Settings } from 'lucide-react';

import { WtChoiceField } from "@app/modules/common/components/ui";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { Formik, Form as FormikForm, useFormikContext } from "formik";
import * as Yup from "yup";
import { fetchWizardData, updateEmployee, fetchAllEmployees, saveEmployeeAccessSettings } from "@services/employee";
import { fetchRoles } from "@services/roles";
import { successConfirmation, errorConfirmation } from "@utils/modal";
import DropDownInput from "@app/modules/common/inputs/DropdownInput";
import TextInput from "@app/modules/common/inputs/TextInput";
import AppRoleField from "@pages/employee/wizard/forms/AppRoleField";
import { MonthPickerField } from "@/ds/ui/month-picker-field";
import Loader from "@app/modules/common/utils/Loader";
import ApprovalSettings, { emptyApprovalChains, persistApprovalChains } from "@app/components/ApprovalSettings";
import { useSalaryMaster } from "@/modules/payroll/hooks/useSalaryComponentNames";
import { AppIcon } from '@app/modules/common/components/ui/AppIcon';
import { RateField } from "@/ds/patterns/rate-field";
import { PAY_BASIS_UNIT_OPTIONS, payRateHint, type PayBasis } from "@modules/payroll/payBasis";
import { canViewCommercial } from "@utils/can";
import { PAYMENT_MODE_OVERRIDE_OPTIONS, PAYMENT_MODE_OVERRIDE_HELPER } from "@modules/payroll/payTypeMap";
import { useCurrencyCode } from "@hooks/useCurrency";
import { useDefaultPayBasis } from "@modules/payroll/hooks/useDefaultPayBasis";
import { formatCurrencyRounded } from "@utils/currency";
import { MIN_VALID_ANNUAL_CTC } from "@utils/ctc";
import { apiErrorMessage } from '@utils/apiError';
// Leave Settings section removed — no longer needed
// import LeaveAllocationStep from "@app/pages/employee/wizard/forms/LeaveAllocationStep";

// ─── Professional fees helpers (mirror of NewEmployeeWizard) ─────────────────
function readProfessionalFeesEnabled(raw: unknown): "true" | "false" {
    if (raw === null || raw === undefined) return "false";
    if (raw === false || raw === 0 || raw === "0" || raw === "false" || raw === "FALSE") return "false";
    if (raw === true || raw === 1 || raw === "1" || raw === "true" || raw === "TRUE") return "true";
    if (typeof raw === "object" && raw !== null && "data" in (raw as any)) {
        return (raw as any).data?.[0] ? "true" : "false";
    }
    return "false";
}

function buildProfessionalFeesPayload(values: any) {
    const enabled = readProfessionalFeesEnabled(values.professionalFeesEnabled) === "true";
    const type = values.professionalFeesType === "PERCENTAGE" ? "PERCENTAGE" : "FIXED";
    if (!enabled) {
        return { professionalFeesEnabled: false, professionalFeesType: "FIXED" as const, professionalFeesAmount: null, professionalFeesPercentage: null };
    }
    const amt = type === "FIXED" ? (parseFloat(String(values.professionalFeesAmount).replace(/,/g, "")) || null) : null;
    const pct = type === "PERCENTAGE" ? (parseFloat(String(values.professionalFeesPercentage).replace(/,/g, "")) || null) : null;
    return { professionalFeesEnabled: true, professionalFeesType: type, professionalFeesAmount: amt, professionalFeesPercentage: pct };
}

function buildTds2Payload(values: any) {
    const raw = values.tds2Enabled;
    const enabled = raw === true || raw === 1 || raw === "1" || raw === "true";
    const type = values.tds2Type === "PERCENTAGE" ? "PERCENTAGE" : "FIXED";
    if (!enabled) {
        return { tds2Enabled: false, tds2Type: "FIXED" as const, tds2Amount: null, tds2Percentage: null };
    }
    const parse = (v: any) => { const n = parseFloat(String(v || "").replace(/,/g, "")); return isFinite(n) ? n : null; };
    return {
        tds2Enabled: true,
        tds2Type: type,
        tds2Amount: type === "FIXED" ? parse(values.tds2Amount) : null,
        tds2Percentage: type === "PERCENTAGE" ? parse(values.tds2Percentage) : null,
    };
}

// Retention (fresher bond): monthly deduction active between start & end dates.
// Blank start date falls back to the employee's Date of Joining.
function buildRetentionPayload(values: any) {
    const raw = values.retentionEnabled;
    const enabled = raw === true || raw === 1 || raw === "1" || raw === "true";
    const type = values.retentionType === "PERCENTAGE" ? "PERCENTAGE" : "FIXED";
    if (!enabled) {
        return { retentionEnabled: false, retentionType: "FIXED" as const, retentionAmount: null, retentionPercentage: null, retentionStartDate: null, retentionEndDate: null };
    }
    const parse = (v: any) => { const n = parseFloat(String(v || "").replace(/,/g, "")); return isFinite(n) ? n : null; };
    return {
        retentionEnabled: true,
        retentionType: type,
        retentionAmount: type === "FIXED" ? parse(values.retentionAmount) : null,
        retentionPercentage: type === "PERCENTAGE" ? parse(values.retentionPercentage) : null,
        retentionStartDate: values.retentionStartDate || values.dateOfJoining || null,
        retentionEndDate: values.retentionEndDate || null,
    };
}

// ─── Section components (all use useFormikContext, identical to wizard) ───────

function GeneralSettings() {
    return (
        <div className="row g-4">
            <div className="col-sm-6">
                <WtChoiceField name="isAdmin" label="Show App Settings" variant="switch" />
            </div>
            <div className="col-sm-6">
                <WtChoiceField name="allowOverTime" label="Allow Overtime" variant="switch" />
            </div>
            {/* Escape hatch for the company-wide "Require Approval for Site & Hybrid Attendance"
                setting (Attendance Settings). Yes = this employee's On-site/Hybrid punches are
                marked immediately and never enter the approval queue. */}
            <div className="col-sm-6">
                <WtChoiceField name="exemptFromSiteHybridApproval" label="Exempt from Site & Hybrid Attendance Approval" variant="switch" />
            </div>
            {canViewCommercial("users") && <div className="col-12">
                <WtChoiceField
                    name="paymentMode"
                    label="Pay Type Override"
                    variant="segmented"
                    options={PAYMENT_MODE_OVERRIDE_OPTIONS}
                    helperText={PAYMENT_MODE_OVERRIDE_HELPER}
                />
            </div>}
        </div>
    );
}

// Leave Settings section removed — no longer needed
// function LeaveSection() {
//     return (
//         <LeaveAllocationStep />
//     );
// }

/**
 * Controlled, so the chains ride in this modal's Formik state and are written by its single
 * "Save Changes" — the same model the onboarding wizard uses. Mounting it uncontrolled left
 * the section with no way to persist anything once the per-row Save buttons were removed.
 */
function ApprovalSection({ employeeId }: { employeeId: string }) {
    const { values, setFieldValue } = useFormikContext<any>();
    return (
        <ApprovalSettings
            employeeId={employeeId}
            value={values.approvalChains ?? emptyApprovalChains()}
            onChange={(next) => setFieldValue('approvalChains', next)}
        />
    );
}

function ReportingSection({ managerOptions }: { managerOptions: any[] }) {
    return (
        <div className="row">
            <div className="col-sm-8">
                <DropDownInput
                    isRequired={false}
                    formikField="reportsToId"
                    inputLabel="Reporting Manager"
                    options={managerOptions}
                />
            </div>
        </div>
    );
}

function FinancialSection() {
    const formik = useFormikContext<any>();
    const { values, setFieldValue, submitCount } = formik;
    const formatIN = (val: any) => val ? Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(Number(val)) : "";
    const parseIN = (val: string) => val.replace(/,/g, "");
    const pfEnabled = String(values.professionalFeesEnabled) === "true";
    const pfType = values.professionalFeesType === "PERCENTAGE" ? "PERCENTAGE" : "FIXED";
    const tds2Enabled = String(values.tds2Enabled) === "true";
    const tds2Type = values.tds2Type === "PERCENTAGE" ? "PERCENTAGE" : "FIXED";
    const retentionEnabled = String(values.retentionEnabled) === "true";
    const retentionType = values.retentionType === "PERCENTAGE" ? "PERCENTAGE" : "FIXED";

    // Retention start month auto-fills from the joining month when the toggle
    // is switched on — stays editable afterwards. Month-only: stored as the
    // first day of the month ('YYYY-MM-01').
    useEffect(() => {
        if (retentionEnabled && !values.retentionStartDate && values.dateOfJoining) {
            setFieldValue("retentionStartDate", `${String(values.dateOfJoining).slice(0, 7)}-01`);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [retentionEnabled]);

    const { resolveComponent } = useSalaryMaster();
    const tds1Comp = resolveComponent('Professional Fees');
    const tds2Comp = resolveComponent('TDS 2');

    const tds1Label = tds1Comp ? (tds1Comp.shortCode ? `${tds1Comp.displayName} (${tds1Comp.shortCode})` : tds1Comp.displayName) : "Tax Deducted at Source (TDS)";
    const tds2Label = tds2Comp ? tds2Comp.displayName : "TDS 2 (Additional)";
    const tds2ShortLabel = tds2Comp ? (tds2Comp.shortCode || tds2Comp.displayName) : "TDS 2";

    const currency = useCurrencyCode();
    const defaultBasis = useDefaultPayBasis(false);

    const ctcValue = parseFloat(values.ctcInLpa || "0");
    const isCTCReadonly = ctcValue > 0;

    const basis: PayBasis = values.payBasis ?? defaultBasis;
    const rateAmount: number | null = values.rateAmount != null ? Number(values.rateAmount) : (ctcValue || null);
    const hint = payRateHint(basis, rateAmount, null, null, currency);

    const rateAmountProblem = (() => {
        if (rateAmount == null || !Number.isFinite(rateAmount) || rateAmount <= 0) return 'Enter an amount greater than zero.';
        if (basis === 'ANNUAL' && rateAmount < MIN_VALID_ANNUAL_CTC) return `Annual CTC must be at least ${formatCurrencyRounded(MIN_VALID_ANNUAL_CTC, currency)}.`;
        if (basis === 'MONTHLY' && rateAmount * 12 < MIN_VALID_ANNUAL_CTC) return `Monthly salary must be at least ${formatCurrencyRounded(Math.ceil(MIN_VALID_ANNUAL_CTC / 12), currency)}.`;
        return null;
    })();

    const handleRateChange = (next: { unit: string; amount: number | null }) => {
        const nextBasis = next.unit as PayBasis;
        setFieldValue('payBasis', nextBasis);
        setFieldValue('rateAmount', next.amount);
        if (nextBasis === 'ANNUAL') {
            setFieldValue('ctcInLpa', next.amount ?? '');
        } else if (nextBasis === 'MONTHLY') {
            setFieldValue('ctcInLpa', next.amount != null ? next.amount * 12 : '');
        } else {
            setFieldValue('ctcInLpa', '');
        }
    };

    return (
        <>
            <div className="mb-4">
                <RateField
                    unitLabel="Paid Per"
                    units={PAY_BASIS_UNIT_OPTIONS}
                    unit={basis}
                    amount={rateAmount}
                    currency={currency}
                    hint={hint}
                    error={submitCount > 0 && rateAmountProblem ? rateAmountProblem : undefined}
                    disabled={isCTCReadonly}
                    lockedUnit={isCTCReadonly}
                    lockedUnitReason={isCTCReadonly ? "Salary cannot be updated here — use the Increment option in the Salary module." : undefined}
                    onChange={handleRateChange}
                />
            </div>
            <div className="row g-4">
                <div className="col-sm-6 col-md-4">
                    <WtChoiceField name="professionalFeesEnabled" label="Employee Type" variant="cards" options={[
                        { label: "Contract Based", value: "true" },
                        { label: "Salary Based", value: "false" },
                    ]} />
                </div>
                {pfEnabled && (
                    <>
                        <div className="col-sm-6 col-md-4">
                            <WtChoiceField name="professionalFeesType" label="Type" variant="segmented" options={[
                                { label: "Fixed", value: "FIXED" },
                                { label: "Percentage", value: "PERCENTAGE" },
                            ]} />
                        </div>
                        <div className="col-sm-6 col-md-4">
                            {pfType === "PERCENTAGE" ? (
                                <TextInput isRequired={false} label={`${tds1Label} %`} formikField="professionalFeesPercentage" />
                            ) : (
                                <TextInput isRequired={false} label={`${tds1Label} Amount`} formikField="professionalFeesAmount" formatter={formatIN} parser={parseIN} />
                            )}
                        </div>
                    </>
                )}
            </div>

            {/* TDS2 — fully independent from TDS1/PTAX */}
            <div className="separator separator-dashed my-6" />
            <div className="row g-4">
                <div className="col-sm-6 col-md-4">
                    <WtChoiceField name="tds2Enabled" label={tds2Label} variant="switch" clearRevealOnDisable clearOnDisable={["tds2Type", "tds2Amount", "tds2Percentage"]} />
                </div>
                {tds2Enabled && (
                    <>
                        <div className="col-sm-6 col-md-4">
                            <WtChoiceField name="tds2Type" label={`${tds2ShortLabel} Type`} variant="segmented" options={[
                                { label: "Fixed", value: "FIXED" },
                                { label: "Percentage", value: "PERCENTAGE" },
                            ]} />
                        </div>
                        <div className="col-sm-6 col-md-4">
                            {tds2Type === "PERCENTAGE" ? (
                                <TextInput isRequired={false} label={`${tds2ShortLabel} %`} formikField="tds2Percentage" />
                            ) : (
                                <TextInput isRequired={false} label={`${tds2ShortLabel} Amount`} formikField="tds2Amount" formatter={formatIN} parser={parseIN} />
                            )}
                        </div>
                    </>
                )}
            </div>

            {/* Retention (fresher bond) — monthly deduction between start & end dates */}
            <div className="separator separator-dashed my-6" />
            <div className="row g-4">
                <div className="col-sm-6 col-md-4">
                    <WtChoiceField name="retentionEnabled" label="Retention (Fresher Bond)" variant="switch" clearRevealOnDisable clearOnDisable={["retentionType", "retentionAmount", "retentionPercentage", "retentionStartDate", "retentionEndDate"]} />
                </div>
                {retentionEnabled && (
                    <>
                        <div className="col-sm-6 col-md-4">
                            <MonthPickerField
                                label="Retention Start Month"
                                placeholder="Auto-filled from joining month"
                                value={values.retentionStartDate}
                                onChange={(iso) => setFieldValue("retentionStartDate", iso, true)}
                            />
                        </div>
                        <div className="col-sm-6 col-md-4">
                            <MonthPickerField
                                label="Retention End Month"
                                placeholder="Retention End Month"
                                value={values.retentionEndDate}
                                minValue={values.retentionStartDate || undefined}
                                onChange={(iso) => setFieldValue("retentionEndDate", iso, true)}
                                errorMessage="Retention end month cannot be before the start month"
                            />
                        </div>
                        <div className="col-sm-6 col-md-4">
                            <WtChoiceField name="retentionType" label="Retention Type" variant="segmented" options={[
                                { label: "Fixed", value: "FIXED" },
                                { label: "Percentage", value: "PERCENTAGE" },
                            ]} />
                        </div>
                        <div className="col-sm-6 col-md-4">
                            {retentionType === "PERCENTAGE" ? (
                                <TextInput isRequired={false} label="Retention % (per month)" formikField="retentionPercentage" />
                            ) : (
                                <TextInput isRequired={false} label="Retention Amount (per month)" formikField="retentionAmount" formatter={formatIN} parser={parseIN} />
                            )}
                        </div>
                    </>
                )}
            </div>
        </>
    );
}

function AccessSection({ employeeId, roleOptions }: { employeeId: string; roleOptions: any[] }) {
    return (
        <div className="row g-4">
            <div className="col-sm-6">
                <WtChoiceField name="isEmployeeActive" label="Is Employee Active" variant="switch" />
            </div>
            <div className="col-sm-6">
                <AppRoleField employeeId={employeeId} roles={roleOptions} isRequired={false} />
            </div>
        </div>
    );
}

function ReimbursementSection() {
    return (
        <div className="row g-4">
            <div className="col-sm-6">
                <TextInput
                    isRequired={false}
                    label="Reimbursement Limit Per Request"
                    formikField="reimbursementLimitPerRequest"
                />
            </div>
        </div>
    );
}

function PrivacySection() {
    return (
        <div className="d-flex align-items-start justify-content-between gap-4">
            <div className="flex-grow-1">
                <div className="fw-semibold text-gray-800 fs-6 mb-1">Hide From Staff Directory</div>
                <div className="text-muted fs-7">
                    When enabled, this employee profile will only be visible to Admin users and the employee themselves.
                </div>
            </div>
            <div className="flex-shrink-0 pt-1 text-center">
                <WtChoiceField name="isHiddenFromStaff" label="Hide From Staff Directory" variant="switch" />
            </div>
        </div>
    );
}

// ─── Section nav config ───────────────────────────────────────────────────────
const SECTIONS = [
    { id: "general",   label: "General App Settings",              icon: "setting-3"   },
    // Leave Settings section removed — no longer needed
    // { id: "leaves",    label: "Leave Allocation",                  icon: "calendar"    },
    { id: "approval",  label: "Approval Workflow",                 icon: "verify"      },
    { id: "reporting", label: "Reporting Config",                  icon: "profile-user" },
    { id: "financial", label: "Financial Config",                  icon: "wallet"      },
    { id: "reimbursement",  label: "Reimbursement Config",    icon: "wallet"       },
    { id: "access",    label: "System Access",                     icon: "setting-2"   },
    { id: "privacy",   label: "Privacy Controls",                  icon: "shield-tick" },
];

// ─── Inner modal content (inside Formik) ─────────────────────────────────────
function ModalContent({
    employeeId, managerOptions, roleOptions, isSubmitting, error, onClose,
}: {
    employeeId: string;
    managerOptions: any[];
    roleOptions: any[];
    isSubmitting: boolean;
    error: string | null;
    onClose: () => void;
}) {
    const [activeSection, setActiveSection] = useState("general");
    const { values } = useFormikContext<any>();
    const showPay = values.payLoaded && canViewCommercial("users");

    const sectionContent: Record<string, React.ReactNode> = {
        general:   <GeneralSettings />,
        // Leave Settings section removed — no longer needed
        // leaves:    <LeaveSection />,
        approval:  <ApprovalSection employeeId={employeeId} />,
        reporting: <ReportingSection managerOptions={managerOptions} />,
        financial: showPay ? <FinancialSection /> : null,
        reimbursement:  <ReimbursementSection />,
        access:    <AccessSection employeeId={employeeId} roleOptions={roleOptions} />,
        privacy:   <PrivacySection />,
    };

    const activeLabel = SECTIONS.find(s => s.id === activeSection)?.label ?? "";

    return (
        <div className="flex min-h-[480px]">
                {/* ── Left sidebar ── */}
                <div className="app-settings-sidebar" role="tablist" aria-orientation="vertical" aria-label="Sections">
                    <div className="app-settings-sidebar-label">SECTIONS</div>
                    {SECTIONS.filter(s => s.id !== "financial" || showPay).map(s => (
                        <button
                            key={s.id}
                            type="button"
                            role="tab"
                            aria-selected={activeSection === s.id}
                            className={`app-settings-nav-item${activeSection === s.id ? " active" : ""}`}
                            onClick={() => setActiveSection(s.id)}
                        >
                            <AppIcon name={s.icon} className="fs-5 me-2" />
                            {s.label}
                        </button>
                    ))}
                </div>

                {/* ── Right content ── */}
                <div className="app-settings-content">
                    <div className="app-settings-content-header">
                        <AppIcon name={SECTIONS.find(s => s.id === activeSection)?.icon ?? ''} className="fs-4 me-2" />
                        <span>{activeLabel}</span>
                    </div>

                    {error && (
                      <Alert variant="danger" className="mb-4">
                        <CircleAlert aria-hidden />
                        <AlertDescription>{error}</AlertDescription>
                      </Alert>
                    )}

                    <div>{sectionContent[activeSection]}</div>
                </div>
        </div>
    );
}

// ─── Main modal ───────────────────────────────────────────────────────────────
interface AppSettingsModalProps {
    show: boolean;
    onClose: () => void;
    onSuccess?: () => void;
    employeeId: string;
}

const AppSettingsModal: React.FC<AppSettingsModalProps> = ({ show, onClose, onSuccess, employeeId }) => {
    const formId = useId();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [managerOptions, setManagerOptions] = useState<any[]>([]);
    const [roleOptions, setRoleOptions] = useState<any[]>([]);

    const [initialValues, setInitialValues] = useState<any>({
        // general
        isAdmin: "0",
        allowOverTime: "0",
        paymentMode: "inherit",
        exemptFromSiteHybridApproval: "0",
        // Seeded by ApprovalSettings once it loads this employee's saved chains.
        approvalChains: emptyApprovalChains(),
        // leave
        leaveAllocations: [],
        branchId: "",
        employeeId: "",
        // reporting
        reportsToId: "",
        // financial — payLoaded: the server sent it, so saving it back cannot blank it
        payLoaded: false,
        ctcInLpa: "",
        payBasis: null as PayBasis | null,
        rateAmount: null as number | null,
        professionalFeesEnabled: "false",
        professionalFeesType: "FIXED",
        professionalFeesAmount: "",
        professionalFeesPercentage: "",
        // TDS2
        tds2Enabled: "false",
        tds2Type: "FIXED",
        tds2Amount: "",
        tds2Percentage: "",
        // Retention (fresher bond)
        retentionEnabled: "false",
        retentionType: "FIXED",
        retentionAmount: "",
        retentionPercentage: "",
        retentionStartDate: "",
        retentionEndDate: "",
        dateOfJoining: "",
        // access
        isEmployeeActive: "1",
        appRole: "",
        reimbursementLimitPerRequest: "",
        // privacy
        isHiddenFromStaff: false,
        userId: "",
    });

    useEffect(() => {
        if (!show || !employeeId) return;
        setIsLoading(true);
        setError(null);

        Promise.all([
            fetchWizardData(employeeId, false),
            fetchAllEmployees().catch(() => ({ data: { employees: [] } })),
            fetchRoles().catch(() => ({ data: [] })),
        ])
            .then(([wizardRes, empRes, rolesRes]) => {
                const w = wizardRes?.data?.wizardData ?? {};

                setInitialValues({
                    // general
                    isAdmin: w?.isAdmin ? "1" : "0",
                    allowOverTime: w?.allowOverTime ?? "0",
                    paymentMode: w?.paymentMode === "Hour Based" || w?.paymentMode === "Day Based" || w?.paymentMode === "Monthly" ? w.paymentMode : "inherit",
                    // The column is a Boolean; the radio group speaks "1"/"0".
                    exemptFromSiteHybridApproval:
                        w?.exemptFromSiteHybridApproval === true || w?.exemptFromSiteHybridApproval === "1" ? "1" : "0",
                    // leave
                    leaveAllocations: [],
                    branchId: w?.branchId ?? "",
                    employeeId,
                    // reporting
                    reportsToId: w?.reportsToId ?? "",
                    // financial
                    payLoaded: w?.tds2Enabled !== undefined,
                    ctcInLpa: w?.ctcInLpa ?? "",
                    payBasis: w?.payBasis ?? null,
                    rateAmount: w?.rateAmount != null ? Number(w.rateAmount) : null,
                    professionalFeesEnabled: readProfessionalFeesEnabled(w?.professionalFeesEnabled ?? (w as any)?.professional_fees_enabled),
                    professionalFeesType: w?.professionalFeesType ?? (w as any)?.professional_fees_type ?? "FIXED",
                    professionalFeesAmount: (() => { const v = w?.professionalFeesAmount ?? (w as any)?.professional_fees_amount; return v != null && v !== "" ? String(v) : ""; })(),
                    professionalFeesPercentage: (() => { const v = (w as any)?.professionalFeesPercentage ?? (w as any)?.professional_fees_percentage; return v != null && v !== "" ? String(v) : ""; })(),
                    // TDS2
                    tds2Enabled: (() => { const v = w?.tds2Enabled; return (v === true || v === 1 || v === "1" || v === "true") ? "true" : "false"; })(),
                    tds2Type: w?.tds2Type ?? "FIXED",
                    tds2Amount: (() => { const v = w?.tds2Amount; return v != null && v !== "" ? String(v) : ""; })(),
                    tds2Percentage: (() => { const v = w?.tds2Percentage; return v != null && v !== "" ? String(v) : ""; })(),
                    // Retention (fresher bond) — dates trimmed to YYYY-MM-DD for the pickers
                    retentionEnabled: (() => { const v = (w as any)?.retentionEnabled; return (v === true || v === 1 || v === "1" || v === "true") ? "true" : "false"; })(),
                    retentionType: (w as any)?.retentionType ?? "FIXED",
                    retentionAmount: (() => { const v = (w as any)?.retentionAmount; return v != null && v !== "" ? String(v) : ""; })(),
                    retentionPercentage: (() => { const v = (w as any)?.retentionPercentage; return v != null && v !== "" ? String(v) : ""; })(),
                    retentionStartDate: (() => { const v = (w as any)?.retentionStartDate; return v ? String(v).slice(0, 10) : ""; })(),
                    retentionEndDate: (() => { const v = (w as any)?.retentionEndDate; return v ? String(v).slice(0, 10) : ""; })(),
                    dateOfJoining: (() => { const v = (w as any)?.dateOfJoining; return v ? String(v).slice(0, 10) : ""; })(),
                    // access
                    isEmployeeActive: w?.isActive ? "1" : "0",
                    appRole: w?.roles?.[0]?.id ?? "",
                    reimbursementLimitPerRequest: w?.reimbursementLimitPerRequest != null ? String(w.reimbursementLimitPerRequest) : "",
                    // privacy
                    isHiddenFromStaff: w?.isHiddenFromStaff === true,
                    userId: w?.userId ?? "",
                });

                // manager options
                const employees: any[] = empRes?.data?.employees ?? empRes?.data ?? [];
                setManagerOptions(
                    employees
                        .filter((e: any) => e?.id && e.id !== employeeId)
                        .map((e: any) => ({
                            value: e.id,
                            label: `${e.users?.firstName || e.firstName || ""} ${e.users?.lastName || e.lastName || ""}`.trim(),
                        }))
                );

                // role options
                const roles: any[] = rolesRes?.data ?? [];
                setRoleOptions(roles); // raw roles: AppRoleField decides which can be given
            })
            .catch((err) => {
                console.error("AppSettingsModal load error:", err);
                setError("Failed to load employee settings");
            })
            .finally(() => setIsLoading(false));
    }, [show, employeeId]);

    const handleSubmit = async (values: any) => {
        setError(null);
        setIsSubmitting(true);
        try {
            const reimbLimitRaw = values.reimbursementLimitPerRequest;
            const reimbursementLimitPerRequest =
                reimbLimitRaw !== "" && reimbLimitRaw != null && !isNaN(Number(reimbLimitRaw))
                    ? Number(reimbLimitRaw)
                    : null;

            const payload: any = {
                id: employeeId,
                isAdmin: values.isAdmin === "1",
                allowOverTime: values.allowOverTime,
                paymentMode: values.paymentMode || "inherit",
                exemptFromSiteHybridApproval: values.exemptFromSiteHybridApproval,
                reportsToId: values.reportsToId || null,
                isActive: values.isEmployeeActive === "1",
                isHiddenFromStaff: values.isHiddenFromStaff === true,
                reimbursementLimitPerRequest,
                ...(Array.isArray(values.leaveAllocations) && values.leaveAllocations.length > 0
                    ? { leaveAllocations: values.leaveAllocations }
                    : {}),
                // Leave Settings section removed — no longer needed
                // ...(Array.isArray(values.leaveAllocations) && values.leaveAllocations.length > 0
                //     ? { leaveAllocations: values.leaveAllocations }
                //     : {}),
                ...(values.payLoaded && {
                    ctcInLpa: values.ctcInLpa || null,
                    ...(values.payBasis && { payBasis: values.payBasis }),
                    ...(values.rateAmount != null && { rateAmount: values.rateAmount }),
                    ...buildProfessionalFeesPayload(values),
                    ...buildTds2Payload(values),
                    ...buildRetentionPayload(values),
                }),
            };

            const roleId = values.appRole || null;
            const isAdmin = values.isAdmin === "1";

            const oldRoleId = initialValues.appRole || null;
            const oldIsAdmin = initialValues.isAdmin === "1";

            await saveEmployeeAccessSettings(
                employeeId,
                initialValues.userId,
                payload,
                roleId,
                isAdmin,
                oldRoleId,
                oldIsAdmin
            );
            // Approval chains live on their own endpoint, keyed by employee — written after
            // the employee payload lands, same order the onboarding wizard uses. Shared
            // helper so both screens agree on what a valid chain is.
            await persistApprovalChains(values.approvalChains, employeeId);
            successConfirmation("Settings saved.");
            if (onSuccess) onSuccess();
            onClose();
        } catch (err: any) {
            const msg = apiErrorMessage(err, "Failed to save settings");
            setError(msg);
            errorConfirmation(msg);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <>
        {isLoading ? (
            <FormDialog
                open={show}
                onOpenChange={(open) => {
                    if (!open) onClose();
                }}
                title="App Settings"
                description="Configure employee app preferences"
                icon={<Settings aria-hidden />}
                size="2xl"
            >
                <div className="flex min-h-[300px] items-center justify-center">
                    <Loader />
                </div>
            </FormDialog>
        ) : (
            <Formik initialValues={initialValues} onSubmit={handleSubmit} enableReinitialize>
                {(fk) => (
                    <FormDialog
                        open={show}
                        onOpenChange={(open) => {
                            if (!open) onClose();
                        }}
                        title="App Settings"
                        description="Configure employee app preferences"
                        icon={<Settings aria-hidden />}
                        size="2xl"
                        formId={formId}
                        submitLabel={isSubmitting ? "Saving…" : "Save Changes"}
                        submitting={isSubmitting}
                        dirty={fk.dirty}
                    >
                        <FormikForm id={formId}>
                            <ModalContent
                                employeeId={employeeId}
                                managerOptions={managerOptions}
                                roleOptions={roleOptions}
                                isSubmitting={isSubmitting}
                                error={error}
                                onClose={onClose}
                            />
                        </FormikForm>
                    </FormDialog>
                )}
            </Formik>
        )}

            <style>{`
                /* Sidebar */
                .app-settings-sidebar {
                    width: 220px;
                    min-width: 220px;
                    background: #f9fafb;
                    border-right: 1px solid #f0f0f0;
                    padding: 20px 12px;
                    display: flex;
                    flex-direction: column;
                    gap: 2px;
                }
                .app-settings-sidebar-label {
                    font-size: 10px;
                    font-weight: 700;
                    color: #9ca3af;
                    letter-spacing: .08em;
                    padding: 0 8px 10px;
                }
                .app-settings-nav-item {
                    display: flex;
                    align-items: center;
                    width: 100%;
                    background: none;
                    border: none;
                    text-align: left;
                    padding: 9px 10px;
                    border-radius: 7px;
                    font-size: 13px;
                    font-weight: 500;
                    color: #6b7280;
                    cursor: pointer;
                    transition: background .15s, color .15s;
                }
                .app-settings-nav-item:hover { background: #f0f0f5; color: #374151; }
                .app-settings-nav-item.active { background: #fef2f2; color: #1E3A8A; font-weight: 600; border-left: 3px solid #1E3A8A; }

                /* Content panel */
                .app-settings-content {
                    flex: 1;
                    padding: 24px 28px;
                    overflow-y: auto;
                    max-height: calc(100vh - 200px);
                }
                .app-settings-content-header {
                    display: flex;
                    align-items: center;
                    font-size: 15px;
                    font-weight: 600;
                    color: #1a1a1a;
                    margin-bottom: 20px;
                    padding-bottom: 14px;
                    border-bottom: 1px solid #f0f0f0;
                }
                @media (max-width: 600px) {
                    .app-settings-sidebar { display: none; }
                }
            `}</style>
        </>
    );
};

export default AppSettingsModal;
