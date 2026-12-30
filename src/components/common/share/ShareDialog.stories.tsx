import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, waitFor } from "storybook/test";

import Button from "@/components/common/button/Button";

import { animationsSettled } from "@/ds/lib/motion";
import type { ShareRequest } from "./ShareDialog";
import { useShare } from "./useShare";

/** A drawn stand-in for a project photo, WebP as the server stores it, so the stories need no network or bucket. */
const photo = () =>
  new Promise<Blob>((resolve, reject) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 800;
    const draw = canvas.getContext("2d");
    if (!draw) return reject(new Error("no canvas"));
    draw.fillStyle = "#dbe4ea";
    draw.fillRect(0, 0, 1200, 800);
    draw.fillStyle = "#8b5e34";
    draw.fillRect(330, 100, 540, 640);
    draw.fillStyle = "#39b4cc";
    for (let floor = 0; floor < 6; floor++) {
      for (let bay = 0; bay < 4; bay++) draw.fillRect(360 + bay * 128, 130 + floor * 100, 96, 72);
    }
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no image"))), "image/webp");
  });

const LINK = "https://example-bucket.s3.ap-south-1.amazonaws.com/project-media/juhu-building.jpg";
const pdf = async () => new Blob(["%PDF-1.4\n%%EOF"], { type: "application/pdf" });

/** Opens the share box the way screens do, through `useShare`. */
function ShareButton({ request }: { request: ShareRequest }) {
  const { share, shareDialog } = useShare();
  return (
    <>
      <Button type="button" onClick={() => share(request)}>Share</Button>
      {shareDialog}
    </>
  );
}

/**
 * The app's one share box. Give `share()` a `url`, a `file`, or both.
 *
 * With a file, every app button opens the device's own share window, which sends the original file.
 * Where the browser has no such window, the file is downloaded, to attach it in the app.
 *
 * With only a link, an app button opens that app with the link filled in. An app that cannot take a link gets it copied to paste.
 */
const meta = {
  title: "Feedback & Overlays/Modal/Share Dialog",
  component: ShareButton,
  tags: ["autodocs"],
  parameters: { layout: "centered" },
} satisfies Meta<typeof ShareButton>;

export default meta;
type Story = StoryObj<typeof meta>;

const open = async (canvas: Parameters<NonNullable<Story["play"]>>[0]["canvas"]) => {
  await userEvent.click(canvas.getByRole("button", { name: "Share" }));
  await screen.findByRole("dialog");
  await animationsSettled();
};
const enabled = (name: string) => waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled());

/** A gallery photo: the file and its link. */
export const Photo: Story = {
  args: { request: { title: "FINAL-JUHU BUILDING-V3.jpg", url: LINK, file: { name: "juhu.jpg", load: photo } } },
  play: async ({ canvas }) => {
    await open(canvas);
    await enabled("WhatsApp");
    await enabled("Download");
    await expect(screen.getByRole("button", { name: "Copy link" })).toBeEnabled();
  },
};

/** A bill: the PDF, and a link that expires. */
export const BillPdf: Story = {
  args: {
    request: {
      title: "WT-PI-26-27-0142",
      url: "https://app.example.com/s/8fk2m1",
      note: "The link works for 7 days.",
      file: { name: "WT-PI-26-27-0142.pdf", load: pdf },
    },
  },
  play: async ({ canvas }) => {
    await open(canvas);
    await enabled("Download");
    await waitFor(() => expect(screen.getByText("The link works for 7 days.")).toBeVisible());
  },
};

/** Minutes of Meeting: a file with no link. */
export const FileOnly: Story = {
  args: { request: { title: "MOM-0042", file: { name: "MOM-0042.pdf", load: pdf } } },
  play: async ({ canvas }) => {
    await open(canvas);
    await enabled("Download");
    await expect(screen.queryByRole("button", { name: "Copy link" })).toBeNull();
  },
};

/** A job advert or map pin: the app buttons send the link. */
export const LinkOnly: Story = {
  args: { request: { title: "Site Engineer", url: "https://careers.example.com/site-engineer" } },
  play: async ({ canvas }) => {
    await open(canvas);
    await expect(screen.queryByRole("button", { name: "Download" })).toBeNull();
  },
};

/** While a large file is still loading, the buttons that need it wait. */
export const Preparing: Story = {
  args: { request: { title: "Large photo.jpg", url: LINK, file: { name: "large.jpg", load: () => new Promise<Blob>(() => {}) } } },
  play: async ({ canvas }) => {
    await open(canvas);
    await expect(screen.getByRole("button", { name: "WhatsApp" })).toBeDisabled();
    await waitFor(() => expect(screen.getByText("Preparing the photo…")).toBeVisible());
  },
};

/** The file could not be fetched: it says so, and the link can only be copied. */
export const LoadFailed: Story = {
  args: { request: { title: "Missing.jpg", url: LINK, file: { name: "missing.jpg", load: () => Promise.reject(new Error("404")) } } },
  play: async ({ canvas }) => {
    await open(canvas);
    await waitFor(() => expect(screen.getByText(/couldn.t be loaded/)).toBeVisible());
    await expect(screen.getByRole("button", { name: "Copy link" })).toBeEnabled();
  },
};
