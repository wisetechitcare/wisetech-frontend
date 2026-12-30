// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ShareDialog, type ShareRequest } from "./ShareDialog";

import { toast } from "@/ds/ui/sonner";
import { saveBlob } from "@/lib/utils/common/save-blob";
import { LINK_ADDRESS, ShareApp } from "./share-apps";

vi.mock("@/lib/utils/common/save-blob", () => ({ saveBlob: vi.fn() }));
vi.mock("@/ds/ui/sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("./gmailDraft", () => ({ gmailDraftEnabled: false, loadGoogleSignIn: vi.fn() }));

const LINK = "https://example.com/a?b=1&c=2";
const LINK_REQUEST: ShareRequest = { title: "Site Engineer", url: LINK };
const PDF_REQUEST: ShareRequest = {
  title: "Bill",
  url: LINK,
  file: { name: "bill.pdf", load: async () => new Blob(["%PDF"], { type: "application/pdf" }) },
};

const share = vi.fn(async (_data: ShareData) => undefined);
const writeText = vi.fn(async () => undefined);
const open = vi.fn(() => null);

const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const setNavigator = (key: string, value: unknown) =>
  Object.defineProperty(navigator, key, { value, configurable: true });
const show = (request: ShareRequest) =>
  render(<ShareDialog request={request} onClose={vi.fn()} />);

beforeEach(() => {
  setNavigator("share", share);
  setNavigator("canShare", () => true);
  setNavigator("clipboard", { writeText });
  vi.stubGlobal("open", open);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("ShareDialog", () => {
  it.each(Object.values(ShareApp))("%s sends the original file through the system share window", async (name) => {
    show(PDF_REQUEST);
    await waitFor(() => expect(button(name).disabled).toBe(false));
    fireEvent.click(button(name));
    await waitFor(() => expect(share).toHaveBeenCalledOnce());
    const [file] = share.mock.calls[0][0].files ?? [];
    expect([file.name, file.type]).toEqual(["bill.pdf", "application/pdf"]);
    expect(open).not.toHaveBeenCalled();
  });

  it.each([
    ["photo.jpg", "image/jpeg"],
    ["photo.png", "image/png"],
  ])("sends %s in the format of its name when the server stored it as WebP", async (name, type) => {
    vi.stubGlobal("createImageBitmap", async () => ({ width: 1, height: 1, close: vi.fn() }));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done, to) => done(new Blob([`converted to ${to}`], { type: to })));
    Object.assign(URL, { createObjectURL: () => "blob:photo", revokeObjectURL: vi.fn() });
    show({ title: "Photo", file: { name, load: async () => new Blob(["webp"], { type: "image/webp" }) } });
    await waitFor(() => expect(button("Telegram").disabled).toBe(false));
    fireEvent.click(button("Telegram"));
    await waitFor(() => expect(share).toHaveBeenCalledOnce());
    const [file] = share.mock.calls[0][0].files ?? [];
    expect([file.name, file.type, file.size]).toEqual([name, type, `converted to ${type}`.length]);
  });

  it("does nothing more when the user closes the system share window", async () => {
    share.mockRejectedValueOnce(new DOMException("Closed", "AbortError"));
    show(PDF_REQUEST);
    await waitFor(() => expect(button("WhatsApp").disabled).toBe(false));
    fireEvent.click(button("WhatsApp"));
    await waitFor(() => expect(share).toHaveBeenCalledOnce());
    await Promise.resolve();
    expect(saveBlob).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it.each(Object.values(ShareApp))("%s downloads the file where there is no system share window", async (app) => {
    setNavigator("share", undefined);
    show(PDF_REQUEST);
    await waitFor(() => expect(button(app).disabled).toBe(false));
    fireEvent.click(button(app));
    await waitFor(() => expect(saveBlob).toHaveBeenCalledOnce());
    expect(toast.success).toHaveBeenCalledWith("Downloaded", { description: `Attach the file in ${app}.` });
  });

  it.each(Object.values(ShareApp))("%s opens with the link filled in, or gets it copied", async (app) => {
    show(LINK_REQUEST);
    fireEvent.click(button(app));
    const address = LINK_ADDRESS[app]({ title: "Site Engineer", url: LINK, isPhone: false });
    if (address) expect(open).toHaveBeenCalledWith(address, "_blank", "noopener,noreferrer");
    else await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Link copied", { description: `Paste it in ${app}.` }));
    expect(writeText).toHaveBeenCalledTimes(address ? 0 : 1);
    expect(share).not.toHaveBeenCalled();
  });

  it("fills the encoded link in on a phone", () => {
    const target = { title: "Bill", url: LINK, isPhone: true };
    expect(LINK_ADDRESS[ShareApp.WHATSAPP](target)).toBe(`https://wa.me/?text=${encodeURIComponent(LINK)}`);
    expect(LINK_ADDRESS[ShareApp.MESSAGE](target)).toBe(`sms:?&body=${encodeURIComponent(LINK)}`);
    expect(LINK_ADDRESS[ShareApp.MESSENGER](target)).toBe(`fb-messenger://share/?link=${encodeURIComponent(LINK)}`);
  });
});
