import { useCallback, useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { RotateCw } from "lucide-react";

import Button from "@/components/common/button/Button";
import { EmptyState } from "@/ds/patterns/empty-state";
import { toast } from "@/ds/ui/sonner";
import ProfessionalTaxSection from "./deduction-rules/ProfessionalTaxSection";
import ProvidentFundSection from "./deduction-rules/ProvidentFundSection";

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { DEDUCTIONS } from "@constants/configurations-key";
import { permissionConstToUseWithHasPermission, resourceNameMapWithCamelCase } from "@constants/statistics";
import { createNewConfiguration, fetchConfiguration, updateConfigurationById } from "@services/company";
import { hasPermission } from "@utils/authAbac";
import { safeJsonParse } from "@utils/safeJson";
import type { DeductionConfig, ProfessionalTaxConfig, ProvidentFundConfig } from "./deduction-rules/deduction-rules";

enum LoadState {
  LOADING = "loading",
  READY = "ready",
  FAILED = "failed",
}

/** Salary Configuration → Deduction Rules: Professional Tax slabs and the employee PF share. */
function DeductionRules() {
  const [configurationId, setConfigurationId] = useState<string>("");
  const [config, setConfig] = useState<DeductionConfig>({});
  const [loadState, setLoadState] = useState<LoadState>(LoadState.LOADING);
  const [saving, setSaving] = useState<boolean>(false);

  const canEdit = hasPermission(resourceNameMapWithCamelCase.salary, permissionConstToUseWithHasPermission.editOthers);

  const load = useCallback(async () => {
    setLoadState(LoadState.LOADING);
    try {
      const { data: { configuration } } = await fetchConfiguration(DEDUCTIONS);
      setConfig(safeJsonParse(configuration?.configuration || "{}") as DeductionConfig);
      setConfigurationId(configuration?.id ?? "");
      setLoadState(LoadState.READY);
    } catch {
      setLoadState(LoadState.FAILED);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Writes the whole DEDUCTIONS row, keeping every key this screen does not edit. */
  const save = async (next: DeductionConfig, successText: string): Promise<boolean> => {
    let message = "Could not save the deduction rules. Please try again.";
    let isError = true;
    setSaving(true);
    try {
      const payload = { module: DEDUCTIONS, configuration: next };
      // A company with no DEDUCTIONS row yet gets one; afterwards the row is edited in place.
      const response = configurationId
        ? await updateConfigurationById(configurationId, payload)
        : await createNewConfiguration(payload);
      if (response && !response.hasError) {
        isError = false;
        message = successText;
        setConfig(next);
        if (!configurationId) void load();
      } else {
        message = response?.message || message;
      }
    } catch (error) {
      if (isAxiosError(error)) message = error.response?.data?.message || message;
    } finally {
      if (isError) toast.error(message);
      else toast.success(message);
      setSaving(false);
    }
    return !isError;
  };

  const saveProfessionalTax = (professionalTax: ProfessionalTaxConfig) =>
    save({ ...config, professionalTax }, "Professional Tax slabs saved.");

  const saveProvidentFund = (providentFund: ProvidentFundConfig) =>
    save({ ...config, providentFund: { ...config.providentFund, ...providentFund } }, "Provident Fund saved.");

  if (loadState === LoadState.FAILED) {
    return (
      <EmptyState
        variant="error"
        title="Couldn't Load the Deduction Rules"
        description="Nothing was changed. Try again in a moment."
        action={
          <Button variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} startIcon={<RotateCw />} onClick={() => void load()}>
            Retry
          </Button>
        }
      />
    );
  }

  const loading = loadState === LoadState.LOADING;

  return (
    <div className="flex flex-col gap-5">
      <ProfessionalTaxSection
        professionalTax={config.professionalTax}
        canEdit={canEdit}
        loading={loading}
        saving={saving}
        onSave={saveProfessionalTax}
      />
      <ProvidentFundSection
        providentFund={config.providentFund}
        canEdit={canEdit}
        loading={loading}
        saving={saving}
        onSave={saveProvidentFund}
      />
    </div>
  );
}

export default DeductionRules;
