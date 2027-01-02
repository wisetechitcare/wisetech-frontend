import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/ds/ui/badge";
import IconButton from "@/components/common/button/IconButton";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import "@app/pages/employee/forms/shared/Workspace.css";

export interface WizardFrameProps {
  /** `data-form-module` on the root, e.g. "contact". */
  module: string;
  icon: React.ReactNode;
  headerTitle?: React.ReactNode;
  headerSub?: React.ReactNode;
  headerActions?: React.ReactNode;
  /** The steps, on the left: a WizardRail. */
  rail: React.ReactNode;
  canvasRef?: React.Ref<HTMLElement>;
  /** While a save runs: the fields can be neither focused nor changed. */
  canvasInert?: boolean;
  stepIndex: number;
  stepCount: number;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  titleAdornment?: React.ReactNode;
  children: React.ReactNode;
  summaryTitle: string;
  /** On the right of a wide screen: a SummarySidebar. */
  summary: React.ReactNode;
  summaryFooter?: React.ReactNode;
  /** Above the footer, e.g. why a save was refused. */
  notice?: React.ReactNode;
  /** A WizardFooterActions. */
  footer: React.ReactNode;
}

/**
 * How every steps wizard looks: header, steps on the left, the step, summary on the right, footer. It knows
 * nothing of the form library, so Formik hosts (EnterpriseFormWizard) and react-hook-form hosts share it.
 */
export function WizardFrame({
  module, icon, headerTitle, headerSub, headerActions, rail, canvasRef, canvasInert, stepIndex, stepCount,
  title, subtitle, titleAdornment, children, summaryTitle, summary, summaryFooter, notice, footer,
}: WizardFrameProps) {
  const [summaryCollapsed, setSummaryCollapsed] = useState<boolean>(false);

  return (
    // `enterprise-wizard` + data-form-module: the fullscreen-modal height rules and per-module
    // field layouts (crmWizardTheme.css) hook onto these. data-slot gives the kit's px scale.
    <div data-slot="enterprise-wizard" data-form-module={module} className="enterprise-wizard flex h-full flex-col overflow-hidden bg-muted/40 text-foreground">

      <header className="relative z-10 flex min-h-[92px] shrink-0 flex-wrap items-center justify-between gap-3 bg-linear-90 from-[#2C56C4] via-[#1E3A8A] to-[#15265C] px-4 py-3 shadow-[0_1px_3px_rgb(0_0_0/0.06)] md:flex-nowrap md:px-8">
        <div className="flex min-w-0 items-center gap-3 md:gap-4">
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white text-2xl text-[#1E3A8A] shadow-[0_4px_12px_rgb(8_15_40/0.28)] md:size-16 md:text-3xl">
            {icon}
          </span>
          <div className="min-w-0">
            <h1 className="m-0 truncate font-[Barlow,sans-serif] text-base leading-tight font-bold tracking-[-0.3px] text-white md:text-[22px]">
              {headerTitle}
            </h1>
            {headerSub && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-white/85">{headerSub}</div>
            )}
          </div>
        </div>
        {/* The host modal floats its close button over the right edge — leave it room. */}
        <div className="mr-14 ml-auto flex shrink-0 items-center gap-2 md:mr-10">{headerActions}</div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        {rail}

        <main ref={canvasRef} role="main" inert={canvasInert} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
          <div className="sticky top-0 z-20 shrink-0 border-b border-border bg-card px-4 pt-4 pb-3.5 md:px-8 md:pt-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
              <Badge variant="brand" className="h-6 border-0! px-3 text-[11px] font-bold tracking-wider uppercase ring-1 ring-primary/15">
                Step {stepIndex + 1} of {stepCount}
              </Badge>
              <span className="text-[11px] font-medium text-muted-foreground">
                <span className="font-bold text-destructive">*</span> Required fields
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="m-0 font-[Barlow,sans-serif] text-lg leading-tight font-bold tracking-[-0.3px] text-foreground md:text-[22px]">
                {title}
              </h2>
              {titleAdornment}
            </div>
            {subtitle && <p className="m-0 mt-1 text-xs font-medium text-muted-foreground">{subtitle}</p>}
          </div>

          <div key={stepIndex} className="wt-step-animate flex flex-1 flex-col gap-5 px-4 py-4 md:px-8 md:py-7">
            {children}
          </div>
        </main>

        {summaryCollapsed ? (
          <aside aria-label={`${summaryTitle} (collapsed)`} className="hidden w-10 shrink-0 flex-col items-center gap-3 border-l border-border bg-card pt-3 min-[1100px]:flex">
            <IconButton type="button" variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} icon={<ChevronLeft />} label="Expand summary" tooltip onClick={() => setSummaryCollapsed(false)} />
            <span className="rotate-180 text-[11px] font-bold tracking-wider text-muted-foreground uppercase select-none [writing-mode:vertical-rl]">
              {summaryTitle}
            </span>
          </aside>
        ) : (
          <aside aria-label={summaryTitle} className="hidden w-[260px] shrink-0 flex-col overflow-hidden border-l border-border bg-card min-[1100px]:flex xl:w-[296px]">
            <div className="flex justify-end px-2 pt-2">
              <IconButton type="button" variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} icon={<ChevronRight />} label="Collapse summary" tooltip onClick={() => setSummaryCollapsed(true)} />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {summary}
            </div>
            {summaryFooter}
          </aside>
        )}
      </div>

      {notice}
      <div role="navigation" aria-label="Step navigation" className="z-30 flex min-h-[68px] shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-card px-4 py-2.5 shadow-[0_-4px_16px_rgb(0_0_0/0.05)] md:px-8">
        {footer}
      </div>
    </div>
  );
}
