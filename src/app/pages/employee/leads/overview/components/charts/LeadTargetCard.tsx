import { Maximize, Minimize, Settings } from "lucide-react";
import { useState } from "react";

import Button from "@/components/common/button/Button";
import IconButton from "@/components/common/button/IconButton";
import { ChartCard, ChartCardStatus } from "@/ds/patterns/chart-card";
import { PeriodNavigator } from "@/ds/patterns/period-navigator";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";
import ManageTargetModal from "../modals/ManageTargetModal";

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { LeadValueType } from "@/lib/constants/leads/lead-value-type";
import { cn } from "@/lib/utils";
import { canSection } from "@/utils/can";

const CHART_HEIGHT = 320;
// What stands above and below the chart in full screen.
const FULL_SCREEN_CHROME = 440;
const RECEIVED_TINT = { "--tint": "var(--cta-success)" } as React.CSSProperties;

interface LeadTargetCardProps<TOption extends string> {
  title: string;
  /** Whose targets the button edits. */
  targetType: LeadValueType;
  targetLabel?: string;
  year: number;
  period: { label: string; unit: "month" | "year"; onStep: (step: number) => void };
  toggle: {
    label: string;
    options: { value: TOption; label: string }[];
    value: TOption;
    onChange: (value: TOption) => void;
  };
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  /** Loads the chart again: after an error, and after its targets change. */
  onReload: () => void;
  footer?: React.ReactNode;
  children: (chartHeight: number) => React.ReactNode;
}

/** The frame of the Leads target charts: their own period, a switch, the target editor and full screen. */
const LeadTargetCard = <TOption extends string>({
  title,
  targetType,
  targetLabel = "Set Target",
  year,
  period,
  toggle,
  isLoading,
  isError,
  isEmpty,
  onReload,
  footer,
  children,
}: LeadTargetCardProps<TOption>) => {
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(false);

  const getStatus = () => {
    if (isLoading) return ChartCardStatus.LOADING;
    if (isError) return ChartCardStatus.ERROR;
    return isEmpty ? ChartCardStatus.EMPTY : undefined;
  };
  const status = getStatus();

  return (
    <div className={cn("min-w-0", isFullScreen && "fixed inset-0 z-(--z-modal) overflow-y-auto bg-background p-4")}>
      <ChartCard
        // The buttons share the title's line, so the period and the switch below keep the full width.
        title={
          <div className="flex flex-wrap items-center justify-between gap-2">
            {title}
            <div className="flex items-center gap-2">
              {canSection("crm.leads", "write") && (
                <Button
                  variant={ButtonVariant.TINTED}
                  size={ButtonSize.SM}
                  startIcon={<Settings aria-hidden />}
                  style={targetType === LeadValueType.RECEIVED ? RECEIVED_TINT : undefined}
                  onClick={() => setIsEditing(true)}
                >
                  {targetLabel}
                </Button>
              )}
              <IconButton
                variant={ButtonVariant.OUTLINE}
                size={ButtonSize.SM}
                icon={isFullScreen ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
                label={isFullScreen ? "Exit full screen" : "Full screen"}
                onClick={() => setIsFullScreen((isFull) => !isFull)}
              />
            </div>
          </div>
        }
        className={isFullScreen ? "min-h-full" : "h-full"}
        // In the description, not the body: the controls stay when the chart is loading, empty or failed.
        description={
          <div className="flex flex-wrap items-center gap-3 pt-1 text-foreground">
            <PeriodNavigator
              label={period.label}
              unit={period.unit}
              onPrevious={() => period.onStep(-1)}
              onNext={() => period.onStep(1)}
            />
            <ToggleGroup
              aria-label={toggle.label}
              variant="outline"
              size="sm"
              spacing={0}
              value={[toggle.value]}
              onValueChange={([next]) => next && toggle.onChange(next as TOption)}
            >
              {toggle.options.map(({ value, label }) => (
                <ToggleGroupItem key={value} value={value}>
                  {label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        }
        status={status}
        message={isError ? "Check your connection and try again." : "No data available for this period."}
        onRetry={onReload}
        footer={status ? undefined : footer}
      >
        {!status && children(isFullScreen ? Math.max(CHART_HEIGHT, window.innerHeight - FULL_SCREEN_CHROME) : CHART_HEIGHT)}
      </ChartCard>
      <ManageTargetModal
        show={isEditing}
        onHide={() => setIsEditing(false)}
        targetType={targetType}
        initialYear={year}
        onSave={onReload}
      />
    </div>
  );
};

export default LeadTargetCard;
