import { useEffect, useState, type ReactNode } from "react";
import { Check, Copy, Download, FileText, Link2, Share2 } from "lucide-react";

import Button from "@/components/common/button/Button";
import { Modal, ModalSize } from "@/ds/patterns/modal";
import {
  FacebookLogo,
  GmailLogo,
  InstagramLogo,
  MessageLogo,
  MessengerLogo,
  TelegramLogo,
  WhatsAppLogo,
  XLogo,
} from "./brandLogos";

import { saveBlob } from "@/lib/utils/common/save-blob";
import { ButtonVariant } from "@/components/common/button/button-variants";
import { toast } from "@/ds/ui/sonner";
import { shareFile } from "@/utils/webShare";
import {
  createGmailDraft,
  GMAIL_MAX_BYTES,
  gmailDraftEnabled,
  loadGoogleSignIn,
} from "./gmailDraft";
import { LINK_ADDRESS, ShareApp } from "./share-apps";

/** Give a `url`, a `file`, or both. */
export interface ShareRequest {
  title: string;
  url?: string;
  /** Shown in the header, e.g. how long the link works. */
  note?: string;
  /** `load` runs when the dialog opens, so the buttons are ready by the time they are clicked. */
  file?: { name: string; load: () => Promise<Blob> };
}

const MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
};

/** `no-store`: a copy cached by an <img> has no CORS headers and would be refused. */
export const fetchBlob = async (url: string): Promise<Blob> => {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`Download failed (${response.status})`);
  return response.blob();
};

/** The server stores most photos as WebP under their uploaded name, and Telegram shows WebP as a sticker: give the photo the format in its name. */
const inNamedFormat = async (file: Blob, type?: string): Promise<Blob> => {
  if (file.type !== MIME.webp || (type !== MIME.jpg && type !== MIME.png))
    return file;
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (converted) =>
        converted
          ? resolve(converted)
          : reject(new Error("Could not convert the image")),
      type,
    ),
  );
};

const copyLink = async (url: string, description?: string) => {
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Link copied", { description });
    return true;
  } catch {
    toast.error("Couldn't copy the link");
    return false;
  }
};

/** Also for an app's own address, like `sms:`: opened in this tab it would set off the "unsaved changes" warning. */
const openTab = (url: string) =>
  window.open(url, "_blank", "noopener,noreferrer");

interface TileProps {
  icon: ReactNode;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}

function Tile({ icon, label, disabled, onClick }: TileProps) {
  return (
    <Button
      variant={ButtonVariant.GHOST}
      disabled={disabled}
      onClick={onClick}
      className="h-auto min-w-0 rounded-2xl border border-border px-1 py-3 transition-colors hover:border-primary/40 hover:bg-muted/60"
    >
      <span className="mx-auto grid size-11 place-items-center [&_svg]:size-11!">
        {icon}
      </span>
      <span className="text-xs font-medium text-foreground">{label}</span>
    </Button>
  );
}

const APPS = [
  { name: ShareApp.WHATSAPP, logo: <WhatsAppLogo /> },
  { name: ShareApp.TELEGRAM, logo: <TelegramLogo /> },
  { name: ShareApp.GMAIL, logo: <GmailLogo /> },
  { name: ShareApp.FACEBOOK, logo: <FacebookLogo /> },
  { name: ShareApp.INSTAGRAM, logo: <InstagramLogo /> },
  { name: ShareApp.MESSAGE, logo: <MessageLogo /> },
  { name: ShareApp.MESSENGER, logo: <MessengerLogo /> },
  { name: ShareApp.X, logo: <XLogo /> },
];

/** Loads the file once per opening (the dialog is re-mounted for every request). */
function useShareFile(file: ShareRequest["file"]) {
  const [ready, setReady] = useState<File | null>(null);
  const [failed, setFailed] = useState<boolean>(false);
  const [preview, setPreview] = useState<string | null>(null);
  const typeFromName = MIME[file?.name.split(".").pop()?.toLowerCase() ?? ""];
  const image = !!(typeFromName ?? ready?.type)?.startsWith("image/");
  const noun = image ? "photo" : "file";

  useEffect(() => {
    let live = true;
    file
      ?.load()
      .then(
        async (blob) =>
          new File([await inNamedFormat(blob, typeFromName)], file.name, {
            type: typeFromName ?? blob.type,
          }),
      )
      .then(
        (loaded) => live && setReady(loaded),
        () => live && setFailed(true),
      );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready?.type.startsWith("image/")) return;
    const url = URL.createObjectURL(ready);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [ready]);

  return { ready, failed, preview, noun };
}

interface AppsProps {
  title: string;
  url?: string;
  state: ReturnType<typeof useShareFile>;
  hasFile: boolean;
}

/** Only the system share window can hand an app the original file, so a file goes through it. A link opens the app directly. */
function Apps({
  title,
  url,
  state: { ready, failed, noun },
  hasFile,
}: AppsProps) {
  const [saving, setSaving] = useState<boolean>(false);
  const [draft, setDraft] = useState<string | null>(null);

  useEffect(() => {
    if (hasFile) loadGoogleSignIn();
  }, [hasFile]);

  if (failed)
    return (
      <p className="text-center text-sm text-muted-foreground">
        The {noun} couldn&apos;t be loaded. Close this and try again.
      </p>
    );

  const sendLink = (app: ShareApp, link: string) => {
    const isPhone = window.matchMedia("(pointer: coarse)").matches;
    const address = LINK_ADDRESS[app]({ title, url: link, isPhone });
    if (address) openTab(address);
    else void copyLink(link, `Paste it in ${app}.`);
  };

  const sendFile = async (app: ShareApp, file: File) => {
    if ((await shareFile({ file })) !== "unsupported") return;
    saveBlob(file, file.name);
    toast.success("Downloaded", {
      description: `Attach the ${noun} in ${app}.`,
    });
  };

  // The draft is opened from its own button: a tab opened after the upload would be blocked as a popup.
  const saveDraft = async (file: File) => {
    if (file.size > GMAIL_MAX_BYTES) {
      toast.error("Gmail only takes attachments up to 25 MB.");
      return;
    }
    setSaving(true);
    try {
      setDraft(await createGmailDraft(title, file));
    } catch (error) {
      toast.error("Couldn't create the Gmail draft", {
        description: (error as Error).message,
      });
    } finally {
      setSaving(false);
    }
  };

  const send = (app: ShareApp) => {
    if (ready)
      void (app === ShareApp.GMAIL && gmailDraftEnabled
        ? saveDraft(ready)
        : sendFile(app, ready));
    else if (url) sendLink(app, url);
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-4 gap-1 sm:gap-2">
        {APPS.map(({ name, logo }) => (
          <Tile
            key={name}
            icon={logo}
            label={name}
            disabled={
              (hasFile && !ready) || (name === ShareApp.GMAIL && saving)
            }
            onClick={() => send(name)}
          />
        ))}
      </div>
      {hasFile && (
        <Button
          variant={ButtonVariant.TINTED}
          startIcon={<Download />}
          disabled={!ready}
          onClick={() => ready && saveBlob(ready, ready.name)}
          className="w-full"
        >
          Download
        </Button>
      )}
      {draft && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-muted/50 p-1.5 pl-3">
          <span className="text-xs font-medium">
            Draft saved in your Gmail, {noun} attached.
          </span>
          <Button onClick={() => openTab(draft)}>Open draft</Button>
        </div>
      )}
    </div>
  );
}

interface LinkRowProps {
  url: string;
}

function LinkRow({ url }: LinkRowProps) {
  const [copied, setCopied] = useState<boolean>(false);
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-border bg-muted/50 p-1.5 pl-3">
      <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
        {url.replace(/^https?:\/\//, "")}
      </span>
      <Button
        aria-label="Copy link"
        startIcon={copied ? <Check /> : <Copy />}
        onClick={async () => setCopied(await copyLink(url))}
      >
        {copied ? "Copied" : "Copy link"}
      </Button>
    </div>
  );
}

interface ShareBodyProps {
  request: ShareRequest;
}

function ShareBody({ request: { title, url, file } }: ShareBodyProps) {
  const state = useShareFile(file);

  return (
    <>
      <figure className="overflow-hidden rounded-2xl border border-border bg-muted/50">
        <div className="grid h-40 place-items-center text-muted-foreground">
          {state.preview ? (
            <img
              src={state.preview}
              alt=""
              className="h-40 w-full object-contain p-2"
            />
          ) : file && !state.ready && !state.failed ? (
            <p role="status" className="text-sm">
              Preparing the {state.noun}…
            </p>
          ) : file ? (
            <FileText className="size-10" aria-hidden />
          ) : (
            <Link2 className="size-10" aria-hidden />
          )}
        </div>
        <figcaption className="truncate border-t border-border bg-popover px-3 py-2 text-center text-sm font-medium">
          {title}
        </figcaption>
      </figure>

      <Apps title={title} url={url} state={state} hasFile={!!file} />
      {url && <LinkRow url={url} />}
    </>
  );
}

interface ShareDialogProps {
  request: ShareRequest | null;
  onClose: () => void;
}

/** The app's one share box. Usually opened through `useShare`. */
export function ShareDialog({ request, onClose }: ShareDialogProps) {
  return (
    <Modal
      open={!!request}
      onClose={onClose}
      title="Share"
      description={request?.note}
      icon={<Share2 />}
      size={ModalSize.MD}
    >
      {request && (
        <div className="grid grid-cols-1 gap-4">
          <ShareBody request={request} />
        </div>
      )}
    </Modal>
  );
}
