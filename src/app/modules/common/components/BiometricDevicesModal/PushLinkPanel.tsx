import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { KeyRound, Link2 } from "lucide-react";

import Button from "@/components/common/button/Button";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { CopyField } from "@/ds/patterns/copy-field";
import { Alert, AlertDescription, AlertTitle } from "@/ds/ui/alert";
import { Field, FieldDescription, FieldLabel } from "@/ds/ui/field";
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/ds/ui/item";

import { confirmDialog, toast } from "@app/modules/common/components/ui/feedback";
import { usePermission } from "@hooks/usePermission";
import { createPushSecret, fetchPushSecretStatus, pushLinkFor } from "@services/biometric";

const PUSH_SECRET_QUERY_KEY = ["biometric", "push-secret"] as const;

/**
 * The organization's biometric push link: the Post URL its eSSL Bio Server sends punches to. One link for the
 * whole organization (every branch's devices), because the Bio Server forwards every device it collects to ONE
 * URL. Until the organization creates its own, devices use the shared link; the server binds a push to the
 * organization whose link it carries. The new link is shown once: only its fingerprint is kept.
 */
export function PushLinkPanel() {
  const queryClient = useQueryClient();
  // Both hooks always run (never `a && b`): a hook skipped on one render breaks React's hook order.
  const canManageDevices = usePermission("attendance.manage.all");
  const canManageSettings = usePermission("settings.manage.all");
  const canManage = canManageDevices && canManageSettings;
  const status = useQuery({ queryKey: PUSH_SECRET_QUERY_KEY, queryFn: fetchPushSecretStatus });
  const [newLink, setNewLink] = useState<string>("");
  const [isCreating, setIsCreating] = useState<boolean>(false);

  // No access to the device settings, or the state could not be read: nothing to show or act on here.
  if (!status.data) return null;
  const configured = status.data.configured;

  const createLink = async () => {
    const confirmed = await confirmDialog({
      icon: "warning",
      title: configured ? "Replace Push Link?" : "Create Push Link?",
      text: configured
        ? "The current link stops working now. Paste the new one into the Bio Server's Post URL straight away; until then its pushes are refused and kept on the Bio Server to send again, so no punches are lost."
        : "Devices stop using the shared link for your organization. Paste the new link into the Bio Server's Post URL straight away; until then its pushes are refused and kept on the Bio Server to send again, so no punches are lost.",
      confirmText: configured ? "Replace Link" : "Create Link",
    });
    if (!confirmed) return;

    let message = "Could not create the push link. Please try again.";
    let isError = true;
    setIsCreating(true);
    try {
      const secret = await createPushSecret();
      setNewLink(pushLinkFor(secret));
      message = "Push link created. Copy it now: it is not shown again.";
      isError = false;
      await queryClient.invalidateQueries({ queryKey: PUSH_SECRET_QUERY_KEY });
    } catch (error) {
      if (isAxiosError(error)) message = error.response?.data?.message || message;
    } finally {
      toast({ icon: isError ? "error" : "success", title: message });
      setIsCreating(false);
    }
  };

  return (
    <div className="space-y-3">
      <Item variant="outline">
        <ItemMedia variant="icon">
          <Link2 aria-hidden />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Push Link</ItemTitle>
          <ItemDescription>
            {configured
              ? "Your organization has its own push link. Every branch's devices send punches through it."
              : "Devices still push with the shared link. Create your organization's own, so a push can only write to your devices."}
          </ItemDescription>
        </ItemContent>
        {canManage && (
          <ItemActions>
            <Button
              variant={ButtonVariant.OUTLINE}
              size={ButtonSize.SM}
              startIcon={<KeyRound />}
              loading={isCreating}
              onClick={() => void createLink()}
            >
              {configured ? "Replace Link" : "Create Push Link"}
            </Button>
          </ItemActions>
        )}
      </Item>

      {newLink && (
        <>
          <Alert variant="warning">
            <AlertTitle>Copy It Now</AlertTitle>
            <AlertDescription>
              This link is not shown again. In the Bio Server, open Utilities, then Webhook (Post Logs), and paste it as the
              Post URL.
            </AlertDescription>
          </Alert>
          <Field>
            <FieldLabel htmlFor="biometric-push-link">New Push Link</FieldLabel>
            <CopyField id="biometric-push-link" value={newLink} noun="push link" aria-describedby="biometric-push-link-help" />
            <FieldDescription id="biometric-push-link-help">It carries your organization's secret: share it only with whoever sets up the Bio Server.</FieldDescription>
          </Field>
        </>
      )}
    </div>
  );
}
