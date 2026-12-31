import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2, UserRoundPlus } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import Button from "@/components/common/button/Button";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { ConfirmDialog, ConfirmDialogKind } from "@/components/common/modal/ConfirmDialog";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { RowAction } from "@/ds/patterns/row-action";
import { Badge } from "@/ds/ui/badge";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/ds/ui/item";
import { toast } from "@/ds/ui/sonner";

import { CASE_PARAM } from "@/hooks/use-onboarding-case";
import { queryKeys } from "@/lib/queryKeys";
import { cancelOnboarding, fetchOpenOnboardings, type OpenOnboarding } from "@services/onboarding";
import { apiErrorMessage } from "@utils/apiError";
import { formatDate, formatDateTime } from "@utils/dateFormats";

const nameOf = ({ personName }: OpenOnboarding) => personName || "Name not entered yet";
const summaryOf = ({ expectedJoiningDate, updatedAt, updatedByName }: OpenOnboarding) =>
  [
    expectedJoiningDate ? `Joining ${formatDate(expectedJoiningDate)}` : "No joining date yet",
    `Saved ${formatDateTime(updatedAt)}${updatedByName ? ` by ${updatedByName}` : ""}`,
  ].join(" · ");

/** People whose onboarding was started and not finished. Shows nothing when there are none. */
function OnboardingsInProgress() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [toCancel, setToCancel] = useState<OpenOnboarding | null>(null);
  const [isCancelling, setIsCancelling] = useState<boolean>(false);
  const { data: people = [] } = useQuery({ queryKey: queryKeys.onboarding.open(), queryFn: fetchOpenOnboardings });

  if (people.length === 0) return null;

  const resume = ({ id }: OpenOnboarding) =>
    navigate(`/employees/create-new?${CASE_PARAM}=${id}`, { state: { returnTo: `${location.pathname}${location.search}` } });

  const cancel = async () => {
    if (!toCancel) return;
    setIsCancelling(true);
    try {
      await cancelOnboarding(toCancel.id);
      toast.success("Onboarding cancelled.");
      setToCancel(null);
    } catch (error) {
      toast.error(apiErrorMessage(error, "The onboarding was not cancelled. Please try again."));
    } finally {
      await queryClient.invalidateQueries({ queryKey: queryKeys.onboarding.all });
      setIsCancelling(false);
    }
  };

  return (
    <>
      <Button variant={ButtonVariant.OUTLINE} onClick={() => setIsOpen(true)}>{`In progress (${people.length})`}</Button>

      <FormDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        size="lg"
        icon={<UserRoundPlus />}
        title="Onboarding in progress"
        description="People who have been started but have not joined yet."
      >
        <ItemGroup>
          {people.map((person) => (
            <Item key={person.id} role="listitem" variant="outline">
              <ItemContent className="min-w-0 basis-60">
                <ItemTitle>
                  {nameOf(person)}
                  {person.applicationId && <Badge variant="purple">Recruitment</Badge>}
                </ItemTitle>
                <ItemDescription>{summaryOf(person)}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <Button size={ButtonSize.SM} aria-label={`Continue onboarding ${nameOf(person)}`} onClick={() => resume(person)}>
                  Continue
                </Button>
                <RowAction tint="danger" size="icon-sm" label={`Cancel onboarding of ${nameOf(person)}`} onClick={() => setToCancel(person)}>
                  <Trash2 aria-hidden />
                </RowAction>
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      </FormDialog>

      <ConfirmDialog
        open={Boolean(toCancel)}
        onClose={() => setToCancel(null)}
        variant={ConfirmDialogKind.DELETE}
        title={toCancel ? `Cancel onboarding of ${nameOf(toCancel)}?` : "Cancel onboarding?"}
        message="The form and every file uploaded for this person are deleted. This cannot be undone."
        confirmLabel="Cancel onboarding"
        cancelLabel="Keep"
        loading={isCancelling}
        onConfirm={cancel}
      />
    </>
  );
}

export default OnboardingsInProgress;
