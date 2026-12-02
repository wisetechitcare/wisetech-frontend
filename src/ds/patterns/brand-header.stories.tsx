import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { Lock, Mail, XIcon } from "lucide-react"
import { Button, onBrandCloseButtonClass } from "@/ds/ui/button"
import { Card } from "@/ds/ui/card"
import { BrandHeader } from "./brand-header"

/**
 * The band from the live `GlassHeader`, in the v2 kit: darker brand into brand, a crimson rule,
 * a frosted icon tile, an uppercase title and a quiet subtitle. Form Dialog uses this same header.
 */
const meta = {
  title: "Patterns/Brand Header",
  component: BrandHeader,
  args: {
    title: "Employee Payrolls is Locked",
    subtitle: "Auto-locks after 15 min idle",
    icon: <Lock />,
  },
  decorators: [
    (Story) => (
      // The kit Card (`panel`: a frame, with none of a tile's glow or hover lift), not a
      // hand-drawn surface — this file is scanned by src/ds/consistency.test.ts too. `py-0 gap-0`
      // so the band sits flush at the top, exactly as it does in a Form Dialog.
      <Card variant="panel" className="w-full max-w-md gap-0 py-0 shadow-lg">
        <Story />
      </Card>
    ),
  ],
} satisfies Meta<typeof BrandHeader>

export default meta
type Story = StoryObj<typeof meta>

/** The lock card: one line when the name fits, balanced when it must wrap. */
export const Locked: Story = {
  play: async ({ canvas }) => {
    const heading = canvas.getByRole("heading", { name: "Employee Payrolls is Locked" })
    await expect(heading).toBeVisible()
    await expect(canvas.getByText("Auto-locks after 15 min idle")).toBeVisible()
    const band = heading.closest("[data-slot='brand-header']")
    await expect(band?.getAttribute("class") ?? "").toContain("brand-deep")
    await expect(band?.getAttribute("class") ?? "").toContain("brand-rule")
    await expect(band?.scrollWidth ?? 0).toBeLessThanOrEqual((band?.clientWidth ?? 0) + 1)
  },
}

/** A longer area name wraps in balance, and the rule still spans the card. */
export const LongTitle: Story = {
  args: {
    title: "Salary Configuration is Locked",
    subtitle: "Auto-locks after 15 min idle",
  },
  play: async ({ canvas }) => {
    const heading = canvas.getByRole("heading", { name: "Salary Configuration is Locked" })
    const band = heading.closest("[data-slot='brand-header']")
    await expect(band?.scrollWidth ?? 0).toBeLessThanOrEqual((band?.clientWidth ?? 0) + 1)
  },
}

/** The email-code step. Same tile and type, success gradient. */
export const EmailCode: Story = {
  args: {
    tone: "success",
    title: "Check Your Email",
    subtitle: "Step 1 of 3",
    icon: <Mail />,
  },
}

/** Close sits in the row, as on a dialog, so the title cannot slide under it. */
export const WithClose: Story = {
  args: {
    title: "Absent Employees",
    subtitle: "2 November 2026",
    action: (
      <Button
        variant="tinted"
        size="icon-sm"
        aria-label="Close"
        className={onBrandCloseButtonClass}
      >
        <XIcon />
        <span className="sr-only">Close</span>
      </Button>
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Close" })).toBeVisible()
  },
}
