import React, { useMemo, useState, useCallback, useRef } from "react";
import { useFormikContext } from "formik";
import { toast } from '@/ds/ui/sonner';
import { FileText } from "lucide-react";
import { EnterpriseWizardStep, WizardActionConfig, WizardReviewConfig, WizardSummaryConfig } from "../../types/formEngine.types";
import { GroupedWizard, type GroupedWizardProps } from "./GroupedWizard";
import { WizardFooterActions } from "./WizardFooterActions";
import { WizardFrame } from "./WizardFrame";
import { Badge } from "@/ds/ui/badge";
import { Button } from "@/ds/ui/button";
import { cn } from "@/ds/lib/utils";
import { SummarySidebar } from "../SummarySidebar/SummarySidebar";
import { WizardSidebar } from "../WizardSidebar/WizardSidebar";
import { AppIcon } from '@app/modules/common/components/ui/AppIcon';

interface EnterpriseFormWizardProps<TValues = any, TStepProps = any> {
  layout?: "steps";
  module: string;
  steps: EnterpriseWizardStep<TStepProps>[];
  stepProps?: TStepProps;
  summary: WizardSummaryConfig<TValues>;
  actions: WizardActionConfig;
  headerTitle?: string;
  headerSub?: React.ReactNode;
  headerActions?: React.ReactNode;
  /** Bootstrap-icon class for the header avatar. Defaults per `module`. */
  moduleIcon?: string;
  /** Alias of moduleIcon. */
  icon?: string;
  /** Accepted for API compatibility; the steps layout renders no review step. */
  review?: WizardReviewConfig;
  sidebarTitle?: string;
  breadcrumb?: string[];
  onStepChange?: (step: number) => void;
  initialStep?: number;
}

/** Pill for the wizard header's subtitle line (revision, status, prefix…), readable on the brand gradient. */
export function WizardHeaderBadge({ icon, accent, children }: { icon?: string; accent?: boolean; children: React.ReactNode }) {
  return (
    <Badge className={cn("h-6 border-0! px-2.5 font-semibold text-white ring-1 ring-white/30", accent ? "bg-white/25" : "bg-white/20")}>
      {icon && <AppIcon name={icon} aria-hidden />}
      {children}
    </Badge>
  );
}

/**
 * One entry point, two layouts. `sections` (Employee onboarding, Job, Candidate) renders
 * GroupedWizard; the steps layout serves Lead, Company, Sub-company, Branch and Contact.
 */
export function EnterpriseFormWizard<TValues = any, TStepProps = any>(
  props: EnterpriseFormWizardProps<TValues, TStepProps> | (GroupedWizardProps<TStepProps> & { layout: "sections" }),
) {
  return props.layout === "sections"
    ? <GroupedWizard {...props} />
    : <StepWizard {...props} />;
}

function StepWizard<TValues = any, TStepProps = any>({
  module,
  steps,
  stepProps,
  summary,
  actions,
  headerTitle,
  headerSub,
  headerActions,
  moduleIcon: moduleIconProp,
  icon,
  sidebarTitle,
  onStepChange,
  initialStep = 0,
}: EnterpriseFormWizardProps<TValues, TStepProps>) {
  const moduleIcon = moduleIconProp ?? icon;
  const { values, submitForm, validateForm, setFieldTouched } = useFormikContext<TValues>();
  const visibleSteps = useMemo(() => steps.filter((step) => !step.hidden), [steps]);
  const [currentStep, setCurrentStep] = useState(initialStep);
  const canvasRef = useRef<HTMLElement>(null);

  const isLastStep = currentStep === visibleSteps.length - 1;
  const isFirstStep = currentStep === 0;
  const currentStepDef = visibleSteps[currentStep];
  const summaryRows = typeof summary.rows === "function" ? summary.rows(values, currentStepDef) : summary.rows;
  const summaryExtra = typeof summary.extra === "function" ? summary.extra(values, currentStepDef) : summary.extra;
  const isSaveStep = isLastStep || !!currentStepDef?.isSubmitStep;
  const StepComponent = currentStepDef?.component;

  const goToStep = useCallback((idx: number) => {
    if (idx >= 0 && idx < visibleSteps.length && idx !== currentStep) {
      setCurrentStep(idx);
      canvasRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      onStepChange?.(idx);
    }
  }, [currentStep, visibleSteps.length, onStepChange]);

  const handleNext = useCallback(async () => {
    const errors = await validateForm();
    const currentFields = visibleSteps[currentStep]?.fields || [];
    const hasErrorInCurrentStep = currentFields.some((field: string) =>
      Object.keys(errors).some((errKey) => errKey === field || errKey.startsWith(field + "[") || errKey.startsWith(field + ".")),
    );

    if (hasErrorInCurrentStep) {
      toast.error("Please fill in all required fields in this step before proceeding.");
      currentFields.forEach((field: string) => setFieldTouched(field, true));
      return;
    }

    if (isSaveStep) {
      if (Object.keys(errors).length > 0) {
        toast.error("Please fill in all required fields before submitting.");
        Object.keys(errors).forEach((key) => setFieldTouched(key, true));
        return;
      }
      if (actions.onFinalSave) actions.onFinalSave();
      else submitForm();
    } else {
      goToStep(currentStep + 1);
    }
  }, [isSaveStep, currentStep, goToStep, submitForm, actions, validateForm, setFieldTouched, visibleSteps]);

  const handleBack = useCallback(() => {
    if (!isFirstStep) goToStep(currentStep - 1);
  }, [isFirstStep, currentStep, goToStep]);

  // Whole-form validation, then save — from any step, same as Save & Continue on the last one.
  const saveAfterValidation = async (save: () => void) => {
    const errors = await validateForm();
    if (Object.keys(errors).length > 0) {
      toast.error("Please fill in all required fields before submitting.");
      Object.keys(errors).forEach((key) => setFieldTouched(key, true));
      return;
    }
    save();
  };
  const handleDirectSave = () => saveAfterValidation(actions.onFinalSave ?? submitForm);

  return (
    <WizardFrame
      module={module}
      icon={<AppIcon name={moduleIcon || (module === "project" ? "bi-buildings-fill" : "bi-building")} />}
      headerTitle={headerTitle}
      headerSub={headerSub}
      headerActions={headerActions}
      rail={<WizardSidebar sections={visibleSteps} currentStep={currentStep} onStepClick={goToStep} title={sidebarTitle} />}
      canvasRef={canvasRef}
      stepIndex={currentStep}
      stepCount={visibleSteps.length}
      title={currentStepDef?.title}
      subtitle={currentStepDef?.subtitle}
      titleAdornment={currentStepDef?.titleAdornment}
      summaryTitle={summary.title}
      summary={<SummarySidebar title={summary.title} rows={summaryRows} warningMessage={summary.warningMessage} extra={summaryExtra} />}
      summaryFooter={
            isSaveStep && (actions.exportPdf || actions.exportDocx) && (
              <div className="flex flex-wrap justify-center gap-2 border-t border-border px-4 py-3">
                {actions.exportPdf && (
                  <Button variant="outline" className="flex-1" onClick={actions.exportPdf} title="Export to PDF">
                    <FileText data-icon="inline-start" className="text-destructive" />
                    Export PDF
                  </Button>
                )}
                {actions.exportDocx && (
                  <Button variant="outline" className="flex-1" onClick={actions.exportDocx} title="Export to Word Document">
                    <FileText data-icon="inline-start" className="text-primary" />
                    Export DOCX
                  </Button>
                )}
              </div>
            )
      }
      footer={
        <WizardFooterActions
          isSubmitting={!!actions.isSubmitting}
          onCancel={actions.onCancel}
          onDirectSave={handleDirectSave}
          directSaveLabel={actions.isEditMode ? "Save Changes" : "Save"}
          directSaveDisabled={actions.submitDisabled}
          leftExtra={actions.onSaveDraft && (
            <Button type="button" variant="ghost" onClick={actions.onSaveDraft} disabled={actions.isSubmitting || actions.isSavingDraft}>
              {actions.isSavingDraft ? "Saving…" : "Save draft"}
            </Button>
          )}
          onBack={handleBack}
          backDisabled={isFirstStep}
          onNext={handleNext}
          nextLabel={isSaveStep ? actions.submitText || (actions.isEditMode ? "Save Changes" : "Create") : "Save & Continue"}
          nextDisabled={isSaveStep && actions.submitDisabled}
          nextSlot={isSaveStep && !actions.onFinalSave && actions.onSaveUpdate && actions.onSaveRevision ? (
            <>
              <Button type="button" variant="inverted" onClick={() => saveAfterValidation(actions.onSaveUpdate!)} disabled={actions.isSubmitting || actions.submitDisabled}>
                {actions.isSubmitting ? "Saving…" : "Save as Update"}
              </Button>
              <Button type="button" onClick={() => saveAfterValidation(actions.onSaveRevision!)} disabled={actions.isSubmitting || actions.submitDisabled}>
                {actions.isSubmitting ? "Saving…" : "Save as Revision"}
              </Button>
            </>
          ) : undefined}
        />
      }
    >
        {currentStepDef?.render
          ? currentStepDef.render(stepProps as TStepProps)
          : StepComponent
          ? React.createElement(StepComponent as React.ComponentType<any>, stepProps || {})
          : null}
    </WizardFrame>
  );
}

export default EnterpriseFormWizard;
