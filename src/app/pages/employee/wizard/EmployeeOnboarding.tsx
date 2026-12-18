import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import Button from "@/components/common/button/Button";
import { EmptyState } from "@/ds/patterns/empty-state";
import { Spinner } from "@/ds/ui/spinner";
import NewEmployeeWizard from "./NewEmployeeWizard";

import { CASE_PARAM } from "@/hooks/use-onboarding-case";
import { queryKeys } from "@/lib/queryKeys";
import { fetchOnboarding, OPEN_ONBOARDING_STATES } from "@services/onboarding";
import { apiErrorMessage } from "@utils/apiError";
import { restoreDraft } from "./hire-payload";

/** The create form: blank, or the onboarding named in the address. */
function EmployeeOnboarding() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // Read once: a new onboarding puts its own id in the address later, and must not be loaded over itself.
  const [caseId] = useState<string | null>(() => searchParams.get(CASE_PARAM));
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: queryKeys.onboarding.case(caseId),
    queryFn: () => fetchOnboarding(String(caseId)),
    enabled: Boolean(caseId),
    // The form owns the values once it is open. Old values or a refresh in the background would overwrite typing.
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  if (!caseId) return <NewEmployeeWizard editMode={false} openModal />;

  if (data && OPEN_ONBOARDING_STATES.includes(data.case.state)) {
    const { id, revision, draft } = data.case;
    return <NewEmployeeWizard editMode={false} openModal initialCase={{ id, revision, values: restoreDraft(draft, data.previews) }} />;
  }

  if (data) {
    const { employeeId } = data.case;
    const goOn = () => navigate(employeeId ? `/employees/${employeeId}` : "/employees", { replace: true });
    return (
      <EmptyState
        title={employeeId ? "This person has already joined" : "This onboarding was cancelled"}
        description={employeeId ? "Their details are on their employee page now." : "Its form and files were deleted. Start a new one if they are joining after all."}
        action={<Button onClick={goOn}>{employeeId ? "Open employee" : "Back to employees"}</Button>}
      />
    );
  }

  if (error && !isFetching) {
    return (
      <EmptyState
        variant="error"
        title="This onboarding could not be opened"
        description={apiErrorMessage(error, "Check your connection and try again.")}
        action={<Button onClick={() => void refetch()}>Try again</Button>}
      />
    );
  }

  return (
    <div className="grid min-h-60 place-items-center">
      <Spinner className="size-8 text-primary" aria-label="Opening the onboarding" />
    </div>
  );
}

export default EmployeeOnboarding;
