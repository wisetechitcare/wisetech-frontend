import { createElement, type ReactNode } from "react";
import { toast as sonnerToast } from "@/ds/ui/sonner";
import type { ConfirmDialogVariant } from "@/components/common/modal/ConfirmDialog";
import { sanitizeHtml, showDialog, type DialogResult } from "./dialogStore";

/**
 * Kit feedback helpers — toast, alert and confirm — for code that wants a one-liner.
 *
 * `alertDialog` / `confirmDialog` render the kit ConfirmDialog through the dialog service
 * (`showDialog`), so there is one dialog skin app-wide. `toast` goes to `@/ds` sonner
 * (mounted once as `<Toaster />` from `@/ds/ui/sonner` in App.tsx).
 *
 * Any `html` is sanitised before it renders (DOMPurify, in dialogService). Build the string
 * with `safeHtml` as well — that escapes at the point of interpolation, where the intent is
 * visible; the sanitiser is the net underneath.
 */

/** The notice kinds the helpers accept. `question` reads as `info`. */
export type FeedbackIcon =
  | "success"
  | "error"
  | "warning"
  | "info"
  | "question";

export interface FeedbackOptions {
  icon?: FeedbackIcon;
  title: string;
  text?: string;
  html?: string;
}

const VARIANT_FOR_ICON: Record<FeedbackIcon, ConfirmDialogVariant> = {
  success: "success",
  error: "error",
  warning: "warning",
  info: "info",
  question: "info",
};

function toastDescription(opts: FeedbackOptions): ReactNode | undefined {
  const html = sanitizeHtml(opts.html);
  if (html !== undefined) {
    return createElement("div", { dangerouslySetInnerHTML: { __html: html } });
  }
  return opts.text;
}

/**
 * Auto-dismissing notice. Hovering pauses the timer — a notice that vanishes while being read
 * is worse than no notice. 3200ms default: long enough to read back a reference like
 * BILL/2026/0004, which is exactly what these notices carry.
 *
 * Resolves immediately (it no longer waits for the toast to close), so `await toast(...)`
 * still compiles and runs; nothing after it is held up by the notice.
 */
export function toast(
  opts: FeedbackOptions & {
    timer?: number;
    onClick?: () => void;
    actionLabel?: string;
  },
): Promise<void> {
  const duration = opts.timer ?? 3200;
  const description = toastDescription(opts);
  // Optional action, e.g. "take me to the field this is about" — a real button, so keyboards and screen readers reach it.
  const action = opts.onClick
    ? {
        action: {
          label: opts.actionLabel ?? "Go there",
          onClick: opts.onClick,
        },
      }
    : {};
  const options = {
    ...(description !== undefined ? { description } : {}),
    duration,
    ...action,
  };

  switch (opts.icon) {
    case "success":
      sonnerToast.success(opts.title, options);
      break;
    case "error":
      sonnerToast.error(opts.title, options);
      break;
    case "warning":
      sonnerToast.warning(opts.title, options);
      break;
    case "info":
    case "question":
      sonnerToast.info(opts.title, options);
      break;
    default:
      sonnerToast(opts.title, options);
  }
  return Promise.resolve();
}

/** Alert with a single acknowledge button. */
export function alertDialog(
  opts: FeedbackOptions & { confirmText?: string },
): Promise<DialogResult> {
  return showDialog({
    variant: opts.icon ? VARIANT_FOR_ICON[opts.icon] : "info",
    title: opts.title,
    message: opts.text,
    html: opts.html,
    confirmLabel: opts.confirmText ?? "OK",
    showCancel: false,
  });
}

/** Confirm — resolves true when confirmed. Pass `danger` for destructive actions. */
export async function confirmDialog(
  opts: FeedbackOptions & {
    confirmText?: string;
    cancelText?: string;
    danger?: boolean;
  },
): Promise<boolean> {
  const res = await showDialog({
    variant: opts.danger ? "delete" : VARIANT_FOR_ICON[opts.icon ?? "warning"],
    title: opts.title,
    message: opts.text,
    html: opts.html,
    confirmLabel: opts.confirmText ?? "Confirm",
    cancelLabel: opts.cancelText ?? "Cancel",
    danger: opts.danger,
  });
  return res.isConfirmed;
}
