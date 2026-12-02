import React from "react";
import { ArrowLeft, Funnel, X } from "lucide-react";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import { Button } from "@/ds/ui/button";

/**
 * "You are looking at one project, not everything."
 *
 * A Billing list opened by drilling down from a project's Financial Workspace is
 * pre-filtered by `?projectId=`. Without this the user sees a short list and
 * reasonably concludes rows are missing — a silent filter is the fastest way to
 * make people distrust a screen. So the filter announces itself and offers the
 * way out.
 */
const ProjectFilterBanner: React.FC<{
  projectName?: string | null;
  onClear: () => void;
  onBackToProject?: () => void;
}> = ({ projectName, onClear, onBackToProject }) => (
  <Alert variant="info" className="mb-1.5 py-2.5">
    <Funnel aria-hidden />
    <AlertDescription className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <p className="min-w-0 flex-1 text-[12.5px] text-foreground">
        Filtered to <strong>{projectName || "one project"}</strong>
      </p>
      <div className="flex shrink-0 flex-row gap-1.5">
        {onBackToProject && (
          <Button variant="ghost" size="sm" onClick={onBackToProject}>
            <ArrowLeft data-icon="inline-start" aria-hidden />
            Back to project
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={onClear}>
          <X data-icon="inline-start" aria-hidden />
          Show all
        </Button>
      </div>
    </AlertDescription>
  </Alert>
);

export default ProjectFilterBanner;
