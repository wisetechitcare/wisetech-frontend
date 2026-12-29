/**
 * Saves a draft with the file attached in the user's own Gmail. A Gmail compose link cannot carry a file, so this
 * signs in with Google in the browser (Google Identity Services) and calls the Gmail API directly: no server, no
 * client secret, and the access token is only held in this tab's memory. Nothing is sent — the user presses Send.
 *
 * Needs `VITE_APP_GOOGLE_CLIENT_ID`; without it `gmailDraftEnabled` is false.
 */

const CLIENT_ID = import.meta.env.VITE_APP_GOOGLE_CLIENT_ID;
/** The narrowest scope that can write a draft. */
const SCOPE = "https://www.googleapis.com/auth/gmail.compose";
const API = "gmail/v1/users/me";
/** Gmail's attachment limit. */
export const GMAIL_MAX_BYTES = 25 * 1024 * 1024;

interface TokenResponse { access_token?: string; expires_in?: number; error?: string }
interface GoogleIdentity {
  accounts: { oauth2: { initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: TokenResponse) => void;
    error_callback: () => void;
  }) => { requestAccessToken: () => void } } };
}

const identity = () => (window as unknown as { google?: GoogleIdentity }).google?.accounts?.oauth2;

export const gmailDraftEnabled = !!CLIENT_ID;

/** Call when the share box opens: the sign-in popup must open straight from the click, with no script load first. */
export const loadGoogleSignIn = () => {
  if (!CLIENT_ID || document.getElementById("google-identity")) return;
  const script = document.createElement("script");
  script.id = "google-identity";
  script.src = "https://accounts.google.com/gsi/client";
  script.async = true;
  // Removed on failure so the next opening tries again.
  script.onerror = () => script.remove();
  document.head.appendChild(script);
};

let token: { value: string; expires: number } | null = null;

const accessToken = (): Promise<string> => {
  if (token && Date.now() < token.expires) return Promise.resolve(token.value);
  const oauth = identity();
  if (!CLIENT_ID || !oauth) return Promise.reject(new Error("Google sign-in isn't ready yet. Try again."));
  return new Promise((resolve, reject) => {
    oauth.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      callback: ({ access_token, expires_in }) => {
        if (!access_token) return reject(new Error("Google didn't allow access to Gmail."));
        token = { value: access_token, expires: Date.now() + ((expires_in ?? 3600) - 60) * 1000 };
        resolve(access_token);
      },
      error_callback: () => reject(new Error("Google sign-in was closed or blocked.")),
    }).requestAccessToken();
  });
};

const base64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** A header value that may hold any language. Line breaks are stripped so a name can't add headers. */
const encoded = (text: string) =>
  `=?UTF-8?B?${btoa(String.fromCharCode(...new TextEncoder().encode(text.replace(/[\r\n]+/g, " "))))}?=`;

export const buildMessage = async (subject: string, file: File): Promise<string> => {
  const boundary = `share-${Date.now().toString(36)}`;
  const name = encoded(file.name);
  return [
    "MIME-Version: 1.0",
    `Subject: ${encoded(subject)}`,
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "",
    "",
    `--${boundary}`,
    `Content-Type: ${file.type || "application/octet-stream"}; name="${name}"`,
    `Content-Disposition: attachment; filename="${name}"`,
    "Content-Transfer-Encoding: base64",
    "",
    (await base64(file)).replace(/.{76}/g, "$&\r\n"),
    `--${boundary}--`,
    "",
  ].join("\r\n");
};

const call = async <T>(url: string, accessKey: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(url, { ...init, headers: { ...init?.headers, Authorization: `Bearer ${accessKey}` } });
  if (!response.ok) {
    if (response.status === 401) token = null;
    throw new Error(`Gmail refused the request (${response.status}).`);
  }
  return response.json() as Promise<T>;
};

/** Returns the address that opens the new draft. Must be called straight from a click. */
export const createGmailDraft = async (subject: string, file: File): Promise<string> => {
  const key = await accessToken();
  const [draft, profile] = await Promise.all([
    buildMessage(subject, file).then((message) =>
      call<{ message: { id: string } }>(`https://gmail.googleapis.com/upload/${API}/drafts?uploadType=media`, key, {
        method: "POST",
        headers: { "Content-Type": "message/rfc822" },
        body: message,
      })),
    call<{ emailAddress: string }>(`https://gmail.googleapis.com/${API}/profile`, key),
  ]);
  return `https://mail.google.com/mail/?authuser=${encodeURIComponent(profile.emailAddress)}#drafts?compose=${draft.message.id}`;
};
