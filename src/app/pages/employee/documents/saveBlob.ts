/**
 * Save a blob to the user's device.
 *
 * Everything here goes through this rather than an `<a download href="https://…s3…">`,
 * because the browser IGNORES the `download` attribute on a cross-origin URL — it
 * navigates to the file instead, which is why "Download" was opening PDFs in a tab.
 * A blob from our own origin has no such restriction.
 */
export const saveBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoked on a later tick: doing it synchronously can cancel the download in some
  // browsers before they have finished reading the blob.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** A touch-primary mobile browser — Android, iOS or iPadOS. */
const isMobileBrowser = (): boolean =>
  typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

/**
 * Fetches a blob that isn't in hand yet (a server-rendered PDF, say) and saves it —
 * for use directly inside a click handler.
 *
 * The network call happens between the tap and the save, which breaks the synchronous
 * "user gesture" chain mobile browsers require before they'll honor a programmatic
 * download: iOS Safari ignores the `download` attribute outright, and some Android
 * WebViews have no download manager wired up, so a `saveBlob` fired after an `await`
 * silently does nothing there (desktop browsers don't have this restriction and keep
 * working). On mobile a blank tab is opened INSIDE the tap itself — still synchronous —
 * and only pointed at the file once it arrives, so the browser's own viewer (with its
 * own share/download control) opens it instead of a save that mobile would drop.
 */
export const downloadBlobFromFetch = async (
  fetchBlob: () => Promise<{ blob: Blob; fileName: string }>,
): Promise<void> => {
  const pendingTab = isMobileBrowser() ? window.open("", "_blank") : null;
  try {
    const { blob, fileName } = await fetchBlob();
    if (pendingTab && !pendingTab.closed) {
      const url = URL.createObjectURL(blob);
      pendingTab.location.href = url;
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } else {
      saveBlob(blob, fileName);
    }
  } catch (error) {
    pendingTab?.close();
    throw error;
  }
};
