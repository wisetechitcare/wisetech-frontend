import { useEffect, useState, type ReactNode } from "react";
import { Check, Copy, Download, FileText, Link2 } from "lucide-react";

import Button from "@/components/common/button/Button";
import { ButtonVariant } from "@/components/common/button/button-variants";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ds/ui/dialog";
import { toast } from "@/ds/ui/sonner";
import { cn } from "@/ds/lib/utils";
import { saveBlob } from "@pages/employee/documents/saveBlob";
import { canShareFileType, shareFile, whatsAppShareUrl } from "@utils/webShare";
import { GmailLogo, TelegramLogo, WhatsAppLogo } from "./brandLogos";
import { createGmailDraft, GMAIL_MAX_BYTES, gmailDraftEnabled, loadGoogleSignIn } from "./gmailDraft";

/** What to share. Give a `url`, a `file`, or both: each gets its own section. */
export interface ShareRequest {
  title: string;
  url?: string;
  /** Shown under the title, e.g. how long the link works. */
  note?: string;
  /** The file itself. `load` runs when the dialog opens, so the buttons are ready by the time they are clicked. */
  file?: { name: string; load: () => Promise<Blob> };
}

const MIME: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", pdf: "application/pdf",
};

/** Downloads a file for sharing. `no-store`: a copy cached by an <img> has no CORS headers and would be refused. */
export const fetchBlob = async (url: string): Promise<Blob> => {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`Download failed (${response.status})`);
  return response.blob();
};

/** The clipboard only takes PNG images. */
const toPng = async (image: Blob): Promise<Blob> => {
  const bitmap = await createImageBitmap(image);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((png) => (png ? resolve(png) : reject(new Error("Could not convert the image"))), "image/png"));
};

const copyLink = async (url: string) => {
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Link copied");
    return true;
  } catch {
    toast.error("Couldn't copy the link");
    return false;
  }
};

const openTab = (url: string) => window.open(url, "_blank", "noopener,noreferrer");

/** One choice in the grid: a logo or a round icon over its name, every tile the same width. */
function Tile({ icon, label, tone, disabled, onClick }: { icon: ReactNode; label: string; tone?: string; disabled?: boolean; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant={ButtonVariant.GHOST}
      disabled={disabled}
      onClick={onClick}
      className="h-auto min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border border-border px-1 py-3 transition-colors hover:border-primary/40 hover:bg-muted/60"
    >
      {/* `tone` paints a disc behind a plain icon; a brand logo brings its own shape and colours. */}
      <span className={cn("mx-auto grid size-11 place-items-center", tone ? cn("rounded-full text-white [&_svg]:size-5!", tone) : "[&_svg]:size-11!")}>{icon}</span>
      <span className="w-full truncate text-center text-xs font-medium text-foreground">{label}</span>
    </Button>
  );
}

const openApp = {
  // With a file: the app itself, ready for the file to be pasted or attached.
  // `send?text=` is what makes WhatsApp ask which chat; its home page opens with no contact list.
  // A phone needs `wa.me`, which opens the installed app; web.whatsapp.com is the desktop site.
  WhatsApp: () => openTab(window.matchMedia("(pointer: coarse)").matches ? whatsAppShareUrl(" ") : "https://web.whatsapp.com/send?text=%20"),
  Telegram: () => openTab("https://web.telegram.org/"),
  Gmail: (title: string) => openTab(`https://mail.google.com/mail/?view=cm&su=${encodeURIComponent(title)}`),
};

/** With no file to send, the same apps take the link already typed in. */
const openWithLink = {
  WhatsApp: (_title: string, url: string) => openTab(whatsAppShareUrl(url)),
  Telegram: (_title: string, url: string) => openTab(`https://t.me/share/url?url=${encodeURIComponent(url)}`),
  Gmail: (title: string, url: string) => openTab(`https://mail.google.com/mail/?view=cm&su=${encodeURIComponent(title)}&body=${encodeURIComponent(url)}`),
};

const APPS = [
  { name: "WhatsApp", logo: <WhatsAppLogo /> },
  { name: "Telegram", logo: <TelegramLogo /> },
  { name: "Gmail", logo: <GmailLogo /> },
] as const;

type AppName = (typeof APPS)[number]["name"];

/** Loads the file once per opening (the dialog is re-mounted for every request). */
function useShareFile(file: ShareRequest["file"]) {
  const [ready, setReady] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const type = MIME[file?.name.split(".").pop()?.toLowerCase() ?? ""] ?? ready?.type;
  const image = !!type?.startsWith("image/");

  useEffect(() => {
    let live = true;
    file?.load().then(
      (blob) => live && setReady(new File([blob], file.name, { type: MIME[file.name.split(".").pop()?.toLowerCase() ?? ""] ?? blob.type })),
      () => live && setFailed(true),
    );
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready || !ready.type.startsWith("image/")) return;
    const url = URL.createObjectURL(ready);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [ready]);

  return { ready, failed, preview, type, image };
}

/**
 * The app buttons. With a file they send the file itself: through the device's share list where the browser can hand
 * files over; otherwise the app is opened with the photo on the clipboard (or the file downloaded) to drop in.
 */
function Apps({ title, url, state: { ready, failed, type, image }, hasFile }: {
  title: string;
  url?: string;
  state: ReturnType<typeof useShareFile>;
  hasFile: boolean;
}) {
  // A file share never turns into a link share on its own: the link has its own Copy button.
  const sendsFile = hasFile;
  const noun = image ? "photo" : "file";
  const toApps = sendsFile && canShareFileType(type);
  const canCopy = image && typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write;
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);

  useEffect(() => {
    if (hasFile) loadGoogleSignIn();
  }, [hasFile]);

  if (failed) return <p className="text-center text-sm text-muted-foreground">The {noun} couldn&apos;t be loaded. Close this and try again.</p>;

  const handOver = async (app: AppName, file: File) => {
    if (toApps && (await shareFile({ file })) !== "unsupported") return;
    if (canCopy) {
      try {
        // Copied before the new tab takes focus: the clipboard refuses a page that is not focused.
        await navigator.clipboard.write([new ClipboardItem({ "image/png": toPng(file) })]);
        toast.success("Photo copied", { description: `In ${app}, pick the chat, then press Ctrl+V to attach it.` });
        openApp[app](title);
        return;
      } catch {
        /* fall through to a download */
      }
    }
    saveBlob(file, file.name);
    toast.success(`${image ? "Photo" : "File"} downloaded`, { description: `Attach it in ${app}.` });
    openApp[app](title);
  };

  // The draft is opened from its own button: a tab opened after the upload would be blocked as a popup.
  const saveDraft = async (file: File) => {
    if (file.size > GMAIL_MAX_BYTES) return void toast.error("Gmail only takes attachments up to 25 MB.");
    setSaving(true);
    try {
      setDraft(await createGmailDraft(title, file));
    } catch (error) {
      toast.error("Couldn't create the Gmail draft", { description: (error as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const send = (app: AppName) => {
    if (!sendsFile) return url ? void openWithLink[app](title, url) : undefined;
    if (!ready) return;
    void (app === "Gmail" && gmailDraftEnabled ? saveDraft(ready) : handOver(app, ready));
  };

  return (
    <div className="space-y-2">
      <div className="grid auto-cols-fr grid-flow-col gap-2">
        {APPS.map(({ name, logo }) => (
          <Tile key={name} icon={logo} label={name} disabled={(sendsFile && !ready) || (name === "Gmail" && saving)} onClick={() => send(name)} />
        ))}
        {sendsFile && <Tile icon={<Download />} label="Download" tone="bg-slate-500" disabled={!ready} onClick={() => ready && saveBlob(ready, ready.name)} />}
      </div>
      {draft && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-muted/50 p-1.5 pl-3">
          <span className="text-xs font-medium">Draft saved in your Gmail, {noun} attached.</span>
          <Button type="button" onClick={() => openTab(draft)}>Open draft</Button>
        </div>
      )}
      <p className="text-center text-xs text-muted-foreground">
        {saving
          ? "Saving the Gmail draft…"
          : !sendsFile
          ? "Sends the link."
          : !ready
            ? `Preparing the ${noun}…`
            : toApps
              ? `Sends the ${noun} itself. Pick the app in the list that opens.`
              : canCopy
                ? "Sends the photo: the app opens, then press Ctrl+V."
                : `The ${noun} is downloaded and the app opens. Attach it there.`}
      </p>
    </div>
  );
}

function LinkRow({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-border bg-muted/50 p-1.5 pl-3">
      <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{url.replace(/^https?:\/\//, "")}</span>
      <Button
        type="button"
        aria-label="Copy link"
        startIcon={copied ? <Check /> : <Copy />}
        onClick={async () => setCopied(await copyLink(url))}
      >
        {copied ? "Copied" : "Copy link"}
      </Button>
    </div>
  );
}

function ShareBody({ request: { title, url, note, file } }: { request: ShareRequest }) {
  const state = useShareFile(file);

  return (
    <>
      <DialogHeader className="px-8">
        <DialogTitle>Share</DialogTitle>
        <DialogDescription className={note ? "text-xs" : "sr-only"}>{note ?? "Choose how to share it"}</DialogDescription>
      </DialogHeader>

      <figure className="min-w-0 overflow-hidden rounded-2xl border border-border bg-muted/50">
        <div className="grid h-40 place-items-center text-muted-foreground">
          {state.preview ? (
            <img src={state.preview} alt="" className="h-40 w-full object-contain p-2" />
          ) : file ? (
            <FileText className="size-10" aria-hidden />
          ) : (
            <Link2 className="size-10" aria-hidden />
          )}
        </div>
        <figcaption className="truncate border-t border-border bg-popover px-3 py-2 text-center text-sm font-medium">{title}</figcaption>
      </figure>

      <Apps title={title} url={url} state={state} hasFile={!!file} />
      {url && <LinkRow url={url} />}
    </>
  );
}

/** The app's one share box. Usually opened through `useShare`. */
export function ShareDialog({ request, onClose }: { request: ShareRequest | null; onClose: () => void }) {
  return (
    <Dialog open={!!request} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[92dvh] gap-4 overflow-y-auto">
        {request && <ShareBody request={request} />}
      </DialogContent>
    </Dialog>
  );
}
