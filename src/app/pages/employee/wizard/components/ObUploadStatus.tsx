import { CircleAlert, CircleCheck, Clock, type LucideIcon } from "lucide-react";

import { Spinner } from "@/ds/ui/spinner";

import { cn } from "@/lib/utils";

export enum UploadState {
  IDLE = "idle",
  UPLOADING = "uploading",
  PENDING = "pending",
  SAVED = "saved",
  FAILED = "failed",
}

interface AttachmentRow { filePath?: unknown; fileName?: unknown }

/** Where a bank or education file stands, read from its row in the form. */
export const attachmentState = (isUploading: boolean, row: AttachmentRow | null | undefined): UploadState => {
  if (isUploading) return UploadState.UPLOADING;
  if (row?.filePath) return UploadState.SAVED;
  return row?.fileName ? UploadState.PENDING : UploadState.IDLE;
};

const STATE_STYLE: Record<Exclude<UploadState, UploadState.IDLE>, { icon?: LucideIcon; className: string; text: string }> = {
  [UploadState.UPLOADING]: { className: "text-info-foreground", text: "Uploading…" },
  [UploadState.PENDING]: { icon: Clock, className: "text-warning-foreground", text: "Will upload when you save" },
  [UploadState.SAVED]: { icon: CircleCheck, className: "text-success-foreground", text: "Saved" },
  [UploadState.FAILED]: { icon: CircleAlert, className: "text-destructive", text: "Not uploaded. Attach the file again." },
};

interface ObUploadStatusProps {
  state: UploadState;
  error?: string;
}

/**
 * One line telling the user whether an attachment is actually stored yet. `ObFileUpload` already shows the file
 * name and its controls, so this says only what that control cannot.
 */
export function ObUploadStatus({ state, error }: ObUploadStatusProps) {
  const shown = error ? UploadState.FAILED : state;
  if (shown === UploadState.IDLE) return null;
  const { icon: Icon, className, text } = STATE_STYLE[shown];

  return (
    <div
      role={shown === UploadState.FAILED ? "alert" : "status"}
      className={cn("mt-1.5 flex items-center gap-1.5 text-xs font-medium", className)}
    >
      {Icon ? <Icon className="size-3 shrink-0" aria-hidden /> : <Spinner className="size-3" aria-hidden />}
      {error ?? text}
    </div>
  );
}

export default ObUploadStatus;
