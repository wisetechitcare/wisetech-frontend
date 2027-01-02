import { useCallback, useState } from "react";

import { ShareDialog, type ShareRequest } from "./ShareDialog";

/**
 * `share(request)` opens the share box; render `shareDialog` once in the component. Inside another dialog, render it
 * within that dialog's content; keep it out of clickable rows and cards.
 */
export function useShare() {
  const [request, setRequest] = useState<ShareRequest | null>(null);
  const close = useCallback(() => setRequest(null), []);
  return {
    share: setRequest,
    sharing: !!request,
    shareDialog: <ShareDialog request={request} onClose={close} />,
  };
}
