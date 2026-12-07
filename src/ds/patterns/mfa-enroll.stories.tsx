import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent } from "storybook/test"

import { MfaEnrollScreen, MfaRecoveryCodes } from "./mfa-enroll"

const QR =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140"><rect width="140" height="140" fill="white"/><rect x="16" y="16" width="28" height="28" fill="#111"/><rect x="96" y="16" width="28" height="28" fill="#111"/><rect x="16" y="96" width="28" height="28" fill="#111"/><rect x="56" y="56" width="28" height="28" fill="#111"/></svg>',
  )

/**
 * Authenticator enrolment for System PIN MFA and the platform console.
 * Stepper, QR beside the manual key, a six-box code, then recovery codes you can copy or download.
 * Catalogue: Patterns/Authenticator Enrolment. No MUI, no WtButton.
 */
const meta = {
  title: "Patterns/Authenticator Enrolment",
  component: MfaEnrollScreen,
  args: {
    stage: "setup",
    qrDataUrl: QR,
    manualSecret: "JBSWY3DPEHPK3PXP",
    busy: false,
    onVerify: fn(),
    onCancel: fn(),
  },
  decorators: [(Story) => <div className="w-[min(520px,calc(100vw-2rem))]"><Story /></div>],
} satisfies Meta<typeof MfaEnrollScreen>

export default meta
type Story = StoryObj<typeof meta>

/** Scan the QR (or the key beside it) and enter the current code. Verify stays off until six digits. */
export const FirstCode: Story = {
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole("img", { name: "Authenticator QR code" })).toBeInTheDocument()
    await expect(canvas.getByText("JBSWY3DPEHPK3PXP")).toBeInTheDocument()
    const verify = canvas.getByRole("button", { name: "Verify First Code" })
    await expect(verify).toBeDisabled()
    await userEvent.type(canvas.getByRole("textbox"), "482913")
    await expect(verify).toBeEnabled()
    await userEvent.click(verify)
    await expect(args.onVerify).toHaveBeenCalledWith("482913")
  },
}

/** After the first code, the next box rejects a repeat and offers Back. No digit of either code is shown. */
export const NextCode: Story = {
  args: {
    stage: "next",
    acceptedCode: "482913",
    onBack: fn(),
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText("First code accepted.")).toBeInTheDocument()
    await expect(canvasElement.innerText).not.toMatch(/482/)
    await expect(canvas.getByRole("button", { name: "Back" })).toBeInTheDocument()
    const verify = canvas.getByRole("button", { name: "Verify and Enable MFA" })
    await userEvent.type(canvas.getByRole("textbox"), "482913")
    await expect(verify).toBeDisabled()
    await expect(canvas.getByText("Wait for your authenticator to show a new code, then enter that one.")).toBeInTheDocument()
  },
}

/** Shown once. Copy and download sit beside the list. */
export const RecoveryCodes: Story = {
  render: () => (
    <MfaRecoveryCodes
      codes={["a1b2-c3d4-e5f6", "aabb-ccdd-eeff", "1122-3344-5566"]}
      documentTitle="WiseTech — authenticator recovery codes"
      fileNamePrefix="wisetech-mfa-recovery-codes"
      continueLabel="I have saved them"
      onContinue={fn()}
    />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("a1b2-c3d4-e5f6")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Copy Codes" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Download Codes" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "I Have Saved Them" })).toBeInTheDocument()
  },
}
