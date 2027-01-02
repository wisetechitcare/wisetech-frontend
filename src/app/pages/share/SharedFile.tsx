import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { isAxiosError } from "axios";
import { Download, ShieldCheck } from "lucide-react";
import { KitProvider } from "@/ds/provider";
import Button from "@/components/common/button/Button";
import { getSharedFile, sharedFileUrl, type SharedFileInfo } from "@/services/purchase";
import { formatDate } from "@utils/dateFormats";

/**
 * `/p/:code` — a picture shared from Purchase, for whoever has the link. Public, outside the auth branch. The
 * Purchase service sends the file itself, so the address of the storage appears nowhere. Billing's `/s/:code` is
 * the same idea for its PDFs.
 */
const SharedFile = () => {
  const { code = "" } = useParams();
  const [state, setState] = useState<"loading" | "expired" | "failed" | SharedFileInfo>("loading");

  useEffect(() => {
    let live = true;
    getSharedFile(code).then(
      (info) => {
        if (!live) return;
        setState(info);
        document.title = info.title;
      },
      // A link that ended is not the same as a service that did not answer.
      (error) => live && setState(isAxiosError(error) && error.response?.status === 404 ? "expired" : "failed"),
    );
    return () => { live = false; };
  }, [code]);

  if (state === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/40">
        <p role="status" className="m-0 text-sm text-muted-foreground">Opening the image…</p>
      </div>
    );
  }

  if (state === "expired" || state === "failed") {
    const expired = state === "expired";
    return (
      <KitProvider>
        <div className="flex min-h-screen items-start justify-center bg-muted/40 px-4 pt-[15vh]">
          <div className="w-full max-w-md rounded-2xl border bg-background p-6 shadow-sm">
            <h1 className="m-0 mb-2 text-lg font-semibold text-foreground">
              {expired ? "This link no longer works" : "The image could not be opened"}
            </h1>
            <p className="m-0 text-sm leading-relaxed text-muted-foreground">
              {expired
                ? "It has expired or was cancelled. Please ask the sender for a new link."
                : "Check your connection and reload the page."}
            </p>
          </div>
        </div>
      </KitProvider>
    );
  }

  return (
    <KitProvider>
      <div className="flex h-screen flex-col bg-muted/40">
        <header className="flex shrink-0 items-center justify-between gap-4 border-b bg-background px-4 py-3 md:px-8">
          <h1 className="m-0 min-w-0 truncate text-base font-semibold text-foreground md:text-lg">{state.title}</h1>
          {/* Sent as an attachment, so this page stays. */}
          <Button
            className="shrink-0"
            startIcon={<Download aria-hidden />}
            onClick={() => window.location.assign(sharedFileUrl(code, { download: true }))}
          >
            Download
          </Button>
        </header>
        <main className="min-h-0 flex-1 p-4 md:p-8">
          <img
            src={sharedFileUrl(code)}
            alt={state.title}
            onError={() => setState("failed")}
            className="size-full object-contain"
          />
        </main>
        <footer className="shrink-0 border-t bg-background px-4 py-2">
          <p className="m-0 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck aria-hidden className="size-3.5" />
            Link valid until {formatDate(state.expiresAt)}
          </p>
        </footer>
      </div>
    </KitProvider>
  );
};

export default SharedFile;
