import { whatsAppShareUrl } from "@/utils/webShare";

export enum ShareApp {
  WHATSAPP = "WhatsApp",
  TELEGRAM = "Telegram",
  GMAIL = "Gmail",
  FACEBOOK = "Facebook",
  INSTAGRAM = "Instagram",
  MESSAGE = "Message",
  MESSENGER = "Messenger",
  X = "X",
}

interface LinkTarget {
  title: string;
  url: string;
  isPhone: boolean;
}

/** Opens the app with the link filled in. `undefined`: the app offers no such address, so the link is copied instead. */
export const LINK_ADDRESS: Record<
  ShareApp,
  (target: LinkTarget) => string | undefined
> = {
  [ShareApp.WHATSAPP]: ({ url }) => whatsAppShareUrl(url),
  [ShareApp.TELEGRAM]: ({ url }) =>
    `https://t.me/share/url?url=${encodeURIComponent(url)}`,
  [ShareApp.GMAIL]: ({ title, url }) =>
    `https://mail.google.com/mail/?view=cm&su=${encodeURIComponent(title)}&body=${encodeURIComponent(url)}`,
  [ShareApp.FACEBOOK]: ({ url }) =>
    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
  [ShareApp.INSTAGRAM]: () => undefined,
  [ShareApp.MESSAGE]: ({ url, isPhone }) =>
    isPhone ? `sms:?&body=${encodeURIComponent(url)}` : undefined,
  [ShareApp.MESSENGER]: ({ url, isPhone }) =>
    isPhone
      ? `fb-messenger://share/?link=${encodeURIComponent(url)}`
      : undefined,
  [ShareApp.X]: ({ title, url }) =>
    `https://x.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`,
};
