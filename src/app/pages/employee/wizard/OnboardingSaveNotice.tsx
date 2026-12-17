import { CloudOff, RefreshCw, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import Button from "@/components/common/button/Button";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { Alert, AlertDescription, AlertTitle } from "@/ds/ui/alert";

import type { OnboardingCaseHandle } from "@/hooks/use-onboarding-case";
import { CaseStatus } from "@/lib/onboarding/case-session";
import { formatTime } from "@utils/dateFormats";

/** One quiet line for the header while saving works. Empty until something has been saved. */
export const saveStatusText = ({ status, savedAt }: Pick<OnboardingCaseHandle, "status" | "savedAt">): string => {
  if (status === CaseStatus.SAVING) return "Saving…";
  return status === CaseStatus.SAVED && savedAt ? `All changes saved ${formatTime(savedAt)}` : "";
};

interface Notice {
  variant: "warning" | "danger";
  icon: ReactNode;
  title: string;
  text: string;
  canReload?: boolean;
}

const NOTICES: Partial<Record<CaseStatus, Notice>> = {
  [CaseStatus.FAILED]: {
    variant: "warning",
    icon: <CloudOff aria-hidden />,
    title: "Not saved yet",
    text: "Keep this page open. Your changes are still here and we are trying to save them again.",
  },
  [CaseStatus.STALE]: {
    variant: "danger",
    icon: <TriangleAlert aria-hidden />,
    title: "Someone else changed this form",
    text: "Saving has stopped so their work is not overwritten. Load the newest version, then add your last changes again.",
    canReload: true,
  },
  [CaseStatus.CLOSED]: {
    variant: "danger",
    icon: <TriangleAlert aria-hidden />,
    title: "This onboarding is closed",
    text: "It was cancelled or completed from another screen, so nothing more can be saved here.",
  },
};

interface OnboardingSaveNoticeProps {
  status: CaseStatus;
  onReload?: () => void;
}

/** Says that the form is not being saved, and what to do. Nothing shows while saving works. */
function OnboardingSaveNotice({ status, onReload = () => window.location.reload() }: OnboardingSaveNoticeProps) {
  const notice = NOTICES[status];
  if (!notice) return null;

  return (
    <div className="absolute inset-x-4 bottom-28 z-10 mx-auto max-w-3xl sm:bottom-22">
      <Alert variant={notice.variant}>
        {notice.icon}
        <AlertTitle>{notice.title}</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
          <span className="min-w-0 flex-1 basis-60">{notice.text}</span>
          {notice.canReload && (
            <Button size={ButtonSize.SM} variant={ButtonVariant.OUTLINE} startIcon={<RefreshCw />} onClick={onReload}>
              Load newest version
            </Button>
          )}
        </AlertDescription>
      </Alert>
    </div>
  );
}

export default OnboardingSaveNotice;
