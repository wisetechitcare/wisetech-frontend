import React, { useState, useEffect, useCallback } from "react";
import { UserX, Clock, Banknote, Save, ArrowRight, Info } from "lucide-react";
import { safeJsonParse } from "@utils/safeJson";
import { fetchAllEmployeesSelectedData } from "@services/employee";
import { EmployeeSelectionDialog } from "@app/modules/common/components/EmployeeSelectionDialog";
import { TimePickerField } from "@/ds/ui/time-picker-field";
import {
  fetchConfiguration,
  updateConfigurationById,
  createNewConfiguration,
} from "@services/company";
import {
  EXCLUDE_FROM_LATE_ATTENDANCE,
  PAYMENT_MODE,
} from "@constants/configurations-key";
import { PAY_BASIS } from "@constants/configurations-key";
import { successConfirmation } from "@utils/modal";
import {
  fetchCheckinDeadlineOverrides,
  saveCheckinDeadlineOverrides,
  ICheckinDeadlineSaveItem,
} from "@services/employee";
import { Button } from "@/ds/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ds/ui/select";
import { Switch } from "@/ds/ui/switch";
import { Badge } from "@/ds/ui/badge";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import { NumberField } from "@/ds/ui/number-field";
import { SettingsSection, SettingsRow } from "@/ds/patterns/settings-section";
import { confirmDialog } from "@app/modules/common/components/ui";
import {
  PAYMENT_MODES,
  PAY_BASES,
  type PayBasis,
  type PaymentMode,
} from "@modules/payroll/payBasis";
import {
  type PayType,
  PAY_TYPE_OPTIONS,
  PAY_TYPE_META,
  payTypeToFields,
  fieldsToPayType,
  payTypeLabel,
} from "@modules/payroll/payTypeMap";

const HHMM_24H = /^([01]\d|2[0-3]):([0-5]\d)$/;
const to24hDefault = (t?: string | null): string => {
  if (!t) return "";
  const s = String(t).trim();
  if (HHMM_24H.test(s)) return s;
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(s);
  if (!m) return "";
  let h = Number(m[1]);
  const ap = m[3].toUpperCase();
  if (ap === "PM" && h < 12) h += 12;
  if (ap === "AM" && h === 12) h = 0;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
};

interface IEmployee {
  id: string;
  name: string;
  designation: string;
  avatar: string;
  gender: string | number | null;
}

const transformEmployeeData = (apiData: any): IEmployee[] => {
  if (!apiData?.data?.employees) return [];
  return apiData.data.employees
    .filter((emp: any) => emp.isActive !== false)
    .map((emp: any) => ({
      id: emp.id || "",
      name: emp.users
        ? `${emp.users.firstName || ""} ${emp.users.lastName || ""}`.trim()
        : "Unknown",
      designation: emp.designations?.role || "N/A",
      avatar: emp.avatar || "",
      gender: emp.gender ?? null,
    }));
};

/** Parse the legacy paymentMode config (may be a bare string, an array, or an object). */
function parsePaymentModeConfig(raw: unknown): {
  mode: PaymentMode;
  fixedPayableDays: number | null;
} {
  if (!raw) return { mode: "Hour Based", fixedPayableDays: null };
  if (typeof raw === "string") {
    const m = (PAYMENT_MODES as readonly string[]).includes(raw)
      ? (raw as PaymentMode)
      : "Hour Based";
    return { mode: m, fixedPayableDays: null };
  }
  if (Array.isArray(raw)) {
    const first = raw[0];
    if (
      typeof first === "string" &&
      (PAYMENT_MODES as readonly string[]).includes(first)
    ) {
      return { mode: first as PaymentMode, fixedPayableDays: null };
    }
    return { mode: "Hour Based", fixedPayableDays: null };
  }
  if (typeof raw === "object" && raw !== null) {
    const obj = raw as Record<string, unknown>;
    const mode =
      typeof obj.mode === "string" &&
      (PAYMENT_MODES as readonly string[]).includes(obj.mode)
        ? (obj.mode as PaymentMode)
        : "Hour Based";
    const fpd =
      typeof obj.fixedPayableDays === "number" &&
      obj.fixedPayableDays >= 20 &&
      obj.fixedPayableDays <= 31
        ? obj.fixedPayableDays
        : null;
    return { mode, fixedPayableDays: fpd };
  }
  return { mode: "Hour Based", fixedPayableDays: null };
}

interface PayBasisPolicy {
  defaultBasis: PayBasis;
  payHolidaysForRateBased: boolean;
  payWeeklyOffsForRateBased: boolean;
  fullDayForShortDailyShift: boolean;
}

function parsePayBasisPolicy(raw: unknown): PayBasisPolicy {
  const defaults: PayBasisPolicy = {
    defaultBasis: "ANNUAL",
    payHolidaysForRateBased: false,
    payWeeklyOffsForRateBased: false,
    fullDayForShortDailyShift: false,
  };
  if (!raw || typeof raw !== "object") return defaults;
  const obj = raw as Record<string, unknown>;
  const basis = String(obj.defaultBasis ?? "").toUpperCase();
  return {
    defaultBasis: (PAY_BASES as readonly string[]).includes(basis)
      ? (basis as PayBasis)
      : defaults.defaultBasis,
    payHolidaysForRateBased: obj.payHolidaysForRateBased === true,
    payWeeklyOffsForRateBased: obj.payWeeklyOffsForRateBased === true,
    fullDayForShortDailyShift: obj.fullDayForShortDailyShift === true,
  };
}

const PAYABLE_DAYS_MIN = 20;
const PAYABLE_DAYS_MAX = 31;

function GeneralSettings() {
  // Unified pay type (replaces separate paymentMode + payBasisPolicy state)
  const [payType, setPayType] = useState<PayType>("SALARIED_HOUR_PRORATED");
  const [savedPayType, setSavedPayType] = useState<PayType>(
    "SALARIED_HOUR_PRORATED",
  );
  const [fixedPayableDays, setFixedPayableDays] = useState<number | null>(null);
  const [payHolidaysForRateBased, setPayHolidaysForRateBased] = useState(false);
  const [payWeeklyOffsForRateBased, setPayWeeklyOffsForRateBased] =
    useState(false);
  const [fullDayForShortDailyShift, setFullDayForShortDailyShift] =
    useState(false);
  const [paymentModeConfigId, setPaymentModeConfigId] = useState<string>("");
  const [payBasisConfigId, setPayBasisConfigId] = useState<string>("");
  const [payTypeDirty, setPayTypeDirty] = useState(false);

  // Excluded employees
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [employees, setEmployees] = useState<IEmployee[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(true);
  const [excludeConfigId, setExcludeConfigId] = useState<string>("");

  // Custom check-in deadlines
  const [showDeadlineModal, setShowDeadlineModal] = useState(false);
  const [deadlines, setDeadlines] = useState<Record<string, string>>({});
  const [companyCheckinTime, setCompanyCheckinTime] = useState<string | null>(
    null,
  );

  // Draft selections while a dialog is open
  const [tempExcludeIds, setTempExcludeIds] = useState<string[]>([]);
  const [tempDeadlines, setTempDeadlines] = useState<Record<string, string>>(
    {},
  );

  useEffect(() => {
    async function fetchAllData() {
      try {
        setLoadingEmployees(true);
        const [
          employeesResponse,
          configResponse,
          paymentModeResponse,
          payBasisResponse,
          deadlineResponse,
        ] = await Promise.all([
          fetchAllEmployeesSelectedData().catch(() => ({
            statusCode: 500,
            data: { employees: [] },
          })),
          fetchConfiguration(EXCLUDE_FROM_LATE_ATTENDANCE).catch(() => null),
          fetchConfiguration(PAYMENT_MODE).catch(() => null),
          fetchConfiguration(PAY_BASIS).catch(() => null),
          fetchCheckinDeadlineOverrides().catch(() => null),
        ]);

        if (deadlineResponse) {
          setCompanyCheckinTime(deadlineResponse.companyCheckinTime ?? null);
          const map: Record<string, string> = {};
          (deadlineResponse.overrides || []).forEach((o: any) => {
            map[o.employeeId] = o.deadline;
          });
          setDeadlines(map);
        }

        if (employeesResponse.statusCode === 200) {
          setEmployees(transformEmployeeData(employeesResponse));
        }

        if (configResponse?.data?.configuration) {
          const parsed = safeJsonParse(
            configResponse.data.configuration.configuration || "{}",
          );
          setExcludeConfigId(configResponse.data.configuration.id);
          if (Array.isArray(parsed)) setSelectedEmployeeIds(parsed);
        }

        // Payment mode config
        const pmRaw =
          typeof paymentModeResponse?.data?.configuration?.configuration ===
          "string"
            ? safeJsonParse(
                paymentModeResponse.data.configuration.configuration,
              )
            : paymentModeResponse?.data?.configuration?.configuration;
        const pm = parsePaymentModeConfig(pmRaw);
        setFixedPayableDays(pm.fixedPayableDays);
        setPaymentModeConfigId(
          paymentModeResponse?.data?.configuration?.id ?? "",
        );

        // Pay basis policy config
        const pbRaw =
          typeof payBasisResponse?.data?.configuration?.configuration ===
          "string"
            ? safeJsonParse(payBasisResponse.data.configuration.configuration)
            : payBasisResponse?.data?.configuration?.configuration;
        const pbPolicy = parsePayBasisPolicy(pbRaw);
        setPayHolidaysForRateBased(pbPolicy.payHolidaysForRateBased);
        setPayWeeklyOffsForRateBased(pbPolicy.payWeeklyOffsForRateBased);
        setFullDayForShortDailyShift(pbPolicy.fullDayForShortDailyShift);
        setPayBasisConfigId(payBasisResponse?.data?.configuration?.id ?? "");

        // Derive unified pay type from both configs
        const derived = fieldsToPayType(pbPolicy.defaultBasis, pm.mode);
        setPayType(derived);
        setSavedPayType(derived);
      } catch {
        setEmployees([]);
        setSelectedEmployeeIds([]);
      } finally {
        setLoadingEmployees(false);
      }
    }
    fetchAllData();
  }, []);

  const doSavePayType = useCallback(async () => {
    const { payBasis, paymentMode } = payTypeToFields(payType);

    // Save payment mode config (same backend shape)
    const pmConfig = {
      mode: paymentMode,
      fixedPayableDays: PAY_TYPE_META[payType].fixedPayableDaysAllowed
        ? fixedPayableDays
        : null,
    };
    const pmPayload = { module: PAYMENT_MODE, configuration: pmConfig };
    if (paymentModeConfigId) {
      await updateConfigurationById(paymentModeConfigId, pmPayload);
    } else {
      const res = await createNewConfiguration(pmPayload);
      setPaymentModeConfigId(res?.data?.configuration?.id ?? "");
    }

    // Save pay basis config (same backend shape)
    const pbConfig = {
      defaultBasis: payBasis,
      payHolidaysForRateBased,
      payWeeklyOffsForRateBased,
      fullDayForShortDailyShift,
    };
    const pbPayload = { module: PAY_BASIS, configuration: pbConfig };
    if (payBasisConfigId) {
      await updateConfigurationById(payBasisConfigId, pbPayload);
    } else {
      const res = await createNewConfiguration(pbPayload);
      setPayBasisConfigId(res?.data?.configuration?.id ?? "");
    }

    setSavedPayType(payType);
    setPayTypeDirty(false);
    successConfirmation("Pay type settings updated.");
  }, [
    payType,
    fixedPayableDays,
    payHolidaysForRateBased,
    payWeeklyOffsForRateBased,
    fullDayForShortDailyShift,
    paymentModeConfigId,
    payBasisConfigId,
  ]);

  const handleSavePayType = useCallback(async () => {
    if (payType !== savedPayType) {
      const confirmed = await confirmDialog({
        icon: "warning",
        title: "Change Pay Type",
        text: `Changing from ${payTypeLabel(savedPayType)} to ${payTypeLabel(payType)} will affect salary calculations for all unlocked months. Already locked/paid months are not affected.`,
        confirmText: "Save",
      });
      if (!confirmed) return;
    }
    await doSavePayType();
  }, [payType, savedPayType, doSavePayType]);

  const handleSaveEmployees = async (selectedIds: string[]) => {
    setSelectedEmployeeIds(selectedIds);
    const payload = {
      module: EXCLUDE_FROM_LATE_ATTENDANCE,
      configuration: selectedIds,
    };
    if (excludeConfigId) {
      await updateConfigurationById(excludeConfigId, payload);
    } else {
      const res = await createNewConfiguration(payload);
      setExcludeConfigId(res?.data?.configuration?.id);
    }
    successConfirmation("Excluded from late attendance deduction updated.");
    setShowModal(false);
  };

  const handleSaveDeadlines = async (next: Record<string, string>) => {
    const items: ICheckinDeadlineSaveItem[] = [];
    Object.entries(next).forEach(([employeeId, deadline]) =>
      items.push({ employeeId, enabled: true, deadline }),
    );
    Object.keys(deadlines).forEach((employeeId) => {
      if (!(employeeId in next))
        items.push({ employeeId, enabled: false, deadline: null });
    });
    if (items.length > 0) await saveCheckinDeadlineOverrides(items);
    setDeadlines(next);
    successConfirmation("Custom check-in deadlines updated.");
    setShowDeadlineModal(false);
  };

  const markDirty = () => setPayTypeDirty(true);

  const salariedOptions = PAY_TYPE_OPTIONS.filter(
    (o) => o.group === "Salaried",
  );

  // "A Short Day Pays a Full Day" is a daily-proration concept; irrelevant for hourly pay types.
  const showDailyRateConfig =
    PAY_TYPE_META[payType].prorationMethod !== "hours";

  return (
    <div className="flex flex-col gap-5">
      {/* Unified Pay Type */}
      <SettingsSection
        title="PAY TYPE"
        description="How employees are paid by default"
        icon={<Banknote />}
        tone="blue"
      >
        <SettingsRow
          label="Default Pay Type"
          description="How payroll calculates earnings for salaried employees. Rate-based pay (daily/hourly) is configured per employee during onboarding."
          htmlFor="pay-type"
          control={
            <Select
              value={payType}
              onValueChange={(v) => {
                setPayType(v as PayType);
                markDirty();
              }}
            >
              <SelectTrigger id="pay-type" className="w-56">
                <SelectValue>{payTypeLabel(payType)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {salariedOptions.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
        />
        {PAY_TYPE_META[payType].fixedPayableDaysAllowed && (
          <SettingsRow
            label="Payable Days"
            description="The divisor for the daily deduction rate. Calendar uses the actual days in the month (28–31)."
            htmlFor="payable-days-mode"
            control={
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <Select
                    value={fixedPayableDays != null ? "Fixed" : "Calendar"}
                    onValueChange={(v) => {
                      setFixedPayableDays(v === "Fixed" ? 26 : null);
                      markDirty();
                    }}
                  >
                    <SelectTrigger id="payable-days-mode" className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Calendar">Calendar</SelectItem>
                      <SelectItem value="Fixed">Fixed</SelectItem>
                    </SelectContent>
                  </Select>
                  {fixedPayableDays != null && (
                    <NumberField
                      aria-label="Fixed payable days"
                      minValue={PAYABLE_DAYS_MIN}
                      maxValue={PAYABLE_DAYS_MAX}
                      value={fixedPayableDays}
                      onChange={(v) => {
                        if (Number.isNaN(v)) return;
                        setFixedPayableDays(
                          Math.min(
                            PAYABLE_DAYS_MAX,
                            Math.max(PAYABLE_DAYS_MIN, v),
                          ),
                        );
                        markDirty();
                      }}
                      className="w-32"
                      placeholder="26"
                    />
                  )}
                </div>
                {fixedPayableDays != null && (
                  <span className="max-w-66 text-xs text-muted-foreground tabular-nums">
                    Every month is divided by this number of days. Enter{" "}
                    {PAYABLE_DAYS_MIN}–{PAYABLE_DAYS_MAX}.
                  </span>
                )}
              </div>
            }
          />
        )}
        <SettingsRow
          label="Pay Public Holidays to Rate-Based Staff"
          description="When enabled, hourly and daily staff are paid for public holidays they don't work."
          htmlFor="pay-holidays"
          control={
            <Switch
              id="pay-holidays"
              checked={payHolidaysForRateBased}
              onCheckedChange={(v) => {
                setPayHolidaysForRateBased(v);
                markDirty();
              }}
            />
          }
        />
        <SettingsRow
          label="Pay Weekly Offs to Rate-Based Staff"
          description="When enabled, hourly and daily staff are paid for their weekly off days."
          htmlFor="pay-weekly-offs"
          control={
            <Switch
              id="pay-weekly-offs"
              checked={payWeeklyOffsForRateBased}
              onCheckedChange={(v) => {
                setPayWeeklyOffsForRateBased(v);
                markDirty();
              }}
            />
          }
        />
        {showDailyRateConfig && (
          <SettingsRow
            label="A Short Day Pays a Full Day (Daily-Rated Staff)"
            description="Required in some states for daily-rated staff — check your labour rules."
            htmlFor="full-day-short"
            control={
              <Switch
                id="full-day-short"
                checked={fullDayForShortDailyShift}
                onCheckedChange={(v) => {
                  setFullDayForShortDailyShift(v);
                  markDirty();
                }}
              />
            }
          />
        )}
        {payTypeDirty && (
          <div className="flex justify-end pt-1">
            <Button size="sm" onClick={handleSavePayType}>
              <Save aria-hidden /> Save Pay Type
            </Button>
          </div>
        )}
        <Alert variant="info" className="mt-1">
          <Info />
          <AlertDescription>
            This setting determines how salary is calculated for unlocked
            months. Already locked or paid months retain their original
            calculation and are never affected by this change.
          </AlertDescription>
        </Alert>
      </SettingsSection>

      {/* Excluded from late attendance deduction */}
      <SettingsSection
        title="Excluded from Late Attendance Deduction"
        description="Manage employees exempt from late attendance penalties"
        icon={<UserX />}
        tone="cyan"
        loading={loadingEmployees}
        action={
          <div className="flex items-center gap-2">
            {selectedEmployeeIds.length > 0 && (
              <Badge variant="neutral">
                {selectedEmployeeIds.length} selected
              </Badge>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setTempExcludeIds(selectedEmployeeIds);
                setShowModal(true);
              }}
            >
              Configure <ArrowRight aria-hidden />
            </Button>
          </div>
        }
      />

      {/* Custom check-in deadlines */}
      <SettingsSection
        title="Custom Check-in Deadlines"
        description="Give selected employees a personal on-time cutoff (applies to attendance, salary & KPI)"
        icon={<Clock />}
        tone="purple"
        action={
          <div className="flex items-center gap-2">
            {Object.keys(deadlines).length > 0 && (
              <Badge variant="neutral">
                {Object.keys(deadlines).length} custom
              </Badge>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setTempDeadlines(deadlines);
                setShowDeadlineModal(true);
              }}
            >
              Configure <ArrowRight aria-hidden />
            </Button>
          </div>
        }
      />

      <EmployeeSelectionDialog
        open={showModal}
        onClose={() => setShowModal(false)}
        title="Exclude from Late Attendance Deduction"
        subtitle="Selected employees are exempt from the late-attendance salary deduction"
        icon="profile-circle"
        tone="cyan"
        employees={employees}
        selectedIds={tempExcludeIds}
        onToggle={(id) =>
          setTempExcludeIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
          )
        }
        onSave={() => handleSaveEmployees(tempExcludeIds)}
        footerNote="Excluded employees are never marked late in payroll."
      />

      <EmployeeSelectionDialog
        open={showDeadlineModal}
        onClose={() => setShowDeadlineModal(false)}
        title="Custom Check-in Deadlines"
        subtitle="Give selected employees a personal on-time cutoff"
        icon="time"
        tone="purple"
        employees={employees}
        selectedIds={Object.keys(tempDeadlines)}
        onToggle={(id) =>
          setTempDeadlines((prev) => {
            if (id in prev) {
              const { [id]: _omit, ...rest } = prev;
              return rest;
            }
            return { ...prev, [id]: to24hDefault(companyCheckinTime) };
          })
        }
        renderTrailing={(emp) => {
          const val = tempDeadlines[emp.id] || "";
          return (
            <TimePickerField
              aria-label={`Check-in deadline for ${emp.name}`}
              value={val}
              onChange={(v) =>
                setTempDeadlines((prev) => ({ ...prev, [emp.id]: v }))
              }
              isInvalid={!HHMM_24H.test(val)}
            />
          );
        }}
        saveDisabled={Object.keys(tempDeadlines).some(
          (id) => !HHMM_24H.test(tempDeadlines[id] || ""),
        )}
        onSave={() => handleSaveDeadlines(tempDeadlines)}
        footerNote="Check-in at/before the time = on-time; after = late."
      />
    </div>
  );
}

export default GeneralSettings;
