import { useEffect, useState, useMemo } from "react";
import { useDispatch } from "react-redux";
import { CalendarRange, Plus, SlidersHorizontal } from "lucide-react";

import PeriodFilter, {
  type PeriodRange,
} from "@app/modules/common/components/PeriodFilter";
import PeriodTabs from "@app/modules/common/components/PeriodTabs";
import ChartVisibilityModal from "@pages/company/settings/ChartVisibilityModal";
import Custom from "./Custom";
import LeadsPeriodOverview from "./LeadsPeriodOverview";
import LeadBulkImport from "@pages/employee/leads/lead/LeadBulkImport";
import LeadWizardModal from "@pages/employee/leads/lead/LeadWizardModal";
import SelectLeadOrganizationDialog from "@pages/employee/leads/lead/SelectLeadOrganizationDialog";
import Button from "@/components/common/button/Button";
import IconButton from "@/components/common/button/IconButton";
import { EmptyState } from "@/ds/patterns/empty-state";
import { PageHeader } from "@/ds/patterns/page-header";

import { fetchRolesAndPermissions } from "@redux/slices/rolesAndPermissions";
import { generateFiscalYearFromGivenYear } from "@utils/file";
import { canSection, canViewCommercial } from "@utils/can";
import eventBus from "@utils/EventBus";
import { ChartMetric } from "@pages/dashboard/leadAnalytics";
import { PROJECT_CHART_SETTINGS_MODAL_TYPE } from "@constants/configurations-key";
import { EVENT_KEYS } from "@constants/eventKeys";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { PeriodMode } from "@/constants/common";

const DASHBOARD_MODES = [PeriodMode.MONTHLY, PeriodMode.YEARLY, PeriodMode.ALL_YEAR];

interface MaterialToggleProps {
  dateSettingsEnabled: boolean;
}

const LeadsOverviewToggle = ({
  dateSettingsEnabled,
}: MaterialToggleProps) => {
  const dispatch = useDispatch();
  const canWrite = canSection("crm.leads", "write");

  const [period, setPeriod] = useState<PeriodRange | null>(null);
  const isDashboard = !!period && DASHBOARD_MODES.includes(period.mode);
  const [formValues, setFormValues] = useState<any | null>(null);
  const [showOrgPicker, setShowOrgPicker] = useState<boolean>(false);
  const [showBulkImport, setShowBulkImport] = useState<boolean>(false);
  const [showChartSettingsModal, setShowChartSettingsModal] = useState<boolean>(false);
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0);

  // Plot lead COUNT or lead VALUE. Lives here (not in each period view) so one
  // switch covers Daily/Weekly/Monthly/Yearly/All Time/Custom, and the choice
  // survives switching period. Pure display toggle — no refetch.
  const [metric, setMetric] = useState<ChartMetric>("count");

  useEffect(() => {
    dispatch(fetchRolesAndPermissions() as any);
  }, []);

  // If user loses access to amount view, revert to count
  useEffect(() => {
    if (metric === "amount" && !canViewCommercial("crm.leads")) {
      setMetric("count");
    }
  }, [metric]);

  // Compute metric options based on user permissions (must be at component level, not conditional)
  const metricOptions = useMemo(() => {
    const baseOptions = [{ label: "Number", value: "count" }];
    // Only show "Amount" if the user may see lead money
    if (canViewCommercial("crm.leads")) {
      baseOptions.push({ label: "Amount", value: "amount" });
    }
    return baseOptions;
  }, []);

  useEffect(() => {
    const handleChartSettingsUpdate = () => {
      setRefreshTrigger((prev) => prev + 1);
    };

    const handleCloseModal = () => {
      setShowChartSettingsModal(false);
    };

    eventBus.on(EVENT_KEYS.chartSettingsUpdated, handleChartSettingsUpdate);
    eventBus.on(EVENT_KEYS.closeChartDialogModal, handleCloseModal);

    return () => {
      eventBus.off(EVENT_KEYS.chartSettingsUpdated, handleChartSettingsUpdate);
      eventBus.off(EVENT_KEYS.closeChartDialogModal, handleCloseModal);
    };
  }, []);

  const handleOpenChartSettingsModal = () => {
    setShowChartSettingsModal(true);
  };

  const handleCloseChartSettingsModal = () => {
    setShowChartSettingsModal(false);
  };

  const renderContent = () => {
    if (!period) return null;
    const { mode, start, end } = period;

    if (isDashboard) {
      return (
        <LeadsPeriodOverview key={`${mode}-${refreshTrigger}`} period={period} metric={metric} />
      );
    }
    if (!start || !end) {
      return (
        <EmptyState
          icon={<CalendarRange />}
          title="Pick a date range"
          description="Choose a start and end date above to see the leads in it."
        />
      );
    }
    return (
      <Custom
        key={`${mode}-${start.valueOf()}-${refreshTrigger}`}
        startDate={start}
        endDate={end}
      />
    );
  };

  return (
    <>
      <PageHeader
        className="mb-4"
        title="Overview"
        actions={
          <>
            <IconButton
              icon={<SlidersHorizontal aria-hidden />}
              label="Chart settings"
              size={ButtonSize.SM}
              tooltip
              onClick={handleOpenChartSettingsModal}
            />
            {canWrite && (
              <>
                <Button
                  variant={ButtonVariant.TINTED}
                  size={ButtonSize.SM}
                  onClick={() => setShowBulkImport(true)}
                >
                  Bulk Import
                </Button>
                <Button
                  size={ButtonSize.SM}
                  startIcon={<Plus aria-hidden />}
                  onClick={() => setShowOrgPicker(true)}
                >
                  New Lead
                </Button>
              </>
            )}
          </>
        }
      />

      <div className="d-flex flex-column flex-lg-row justify-content-between align-items-stretch align-items-lg-start mb-6 gap-3 w-100">
        {/* Same stacking as Projects Overview: full-width controls on phones, one row from md up. */}
        <div
          className="d-flex flex-column flex-md-row flex-md-wrap align-items-stretch align-items-md-center gap-3"
          style={{ flex: "1 1 auto", minWidth: 0 }}
        >
          <PeriodFilter
            onChange={setPeriod}
            initialMode={PeriodMode.YEARLY}
            storageKey="leadsOverviewPeriodMode"
            useFiscalYear={true}
            clampYearToToday={dateSettingsEnabled}
            getFiscalYearRange={generateFiscalYearFromGivenYear}
          />
        </div>

        {/* Right side controls: Metric selector & Tab slot grouped together */}
        <div
          className="d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center gap-3 justify-content-lg-end"
          style={{ flexShrink: 0, minWidth: 0 }}
        >
          {isDashboard && metricOptions.length > 1 && (
              <div className="d-flex align-items-center gap-2">
                <span
                  style={{
                    fontFamily: "Inter, sans-serif",
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: "#94A3B8",
                    whiteSpace: "nowrap",
                  }}
                >
                  Based on
                </span>
                <PeriodTabs
                  value={metric}
                  options={metricOptions}
                  onChange={(val) => setMetric(val as ChartMetric)}
                  // The app's standard selection look, same as Projects Overview's measure switch.
                  ariaLabel="measure selection"
                />
              </div>
            )}

          {/* Sub-tabs (Summary / Services / Sources / Insights) portal into here */}
          {/* Full width on phones so the tab bar spans the screen; natural width on desktop. */}
          <div
            id="leadOverviewTabSlot"
            className="d-flex align-items-center w-100 w-lg-auto"
            style={{ minWidth: 0 }}
          />
        </div>
      </div>

      {renderContent()}

      {/* Same pre-step as the Leads tab. The organization fixes the lead's prefix and
          number series, so it has to be chosen before the wizard opens — skipping it
          here sent the wizard in with no organizationId and the create failed server-side. */}
      <SelectLeadOrganizationDialog
        open={showOrgPicker}
        onClose={() => setShowOrgPicker(false)}
        onContinue={(organizationId) => {
          setShowOrgPicker(false);
          setFormValues({ leadTemplateId: "blank", organizationId });
        }}
      />

      <LeadWizardModal
        key={formValues ? `new-${formValues.leadTemplateId}` : "new-lead-modal"}
        open={!!formValues}
        onClose={() => setFormValues(null)}
        onSubmit={() => {
          setRefreshTrigger((prev) => prev + 1);
          setFormValues(null);
        }}
        initialFormData={formValues}
        isEditMode={false}
        leadTemplateId={formValues?.leadTemplateId}
        title="New Lead"
      />

      <LeadBulkImport
        show={showBulkImport}
        onHide={() => setShowBulkImport(false)}
      />

      {/* Chart Settings Modal */}
      <ChartVisibilityModal
        show={showChartSettingsModal}
        onHide={handleCloseChartSettingsModal}
        type={PROJECT_CHART_SETTINGS_MODAL_TYPE.LEAD}
      />
    </>
  );
};

export default LeadsOverviewToggle;
