import * as React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Building2, Mail } from "lucide-react"
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test"

import Button from "@/components/common/button/Button"
import { Card } from "@/ds/ui/card"
import { BrandHeader, type BrandHeaderProps } from "./brand-header"
import { Modal } from "./modal"
import { Stepper } from "./stepper"

import { ButtonVariant } from "@/components/common/button/button-variants"
import { animationsSettled } from "@/ds/lib/motion"

const TITLE = "Add Branch"
const DESCRIPTION = "Employees, holidays and the check-in radius are set per branch."
const OPEN_LABEL = "Open modal"
const WIZARD_STEPS = [{ label: "Basics" }, { label: "Details" }, { label: "Review" }]

const bandOf = (heading: HTMLElement) => heading.closest("[data-slot='brand-header']")

function HeaderInModal({ title, subtitle, icon }: BrandHeaderProps) {
  const [open, setOpen] = React.useState<boolean>(false)
  return (
    <>
      <Button variant={ButtonVariant.OUTLINE} onClick={() => setOpen(true)}>
        {OPEN_LABEL}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={title} description={subtitle} icon={icon}>
        <p>The modal draws this header from its own title, description and icon.</p>
      </Modal>
    </>
  )
}

/**
 * **The one WiseTech header for modals, dialogs and wizards:** navy gradient, crimson line, optional icon,
 * description, back and close.
 *
 * - Import: `import { BrandHeader } from '@/ds/patterns/brand-header'`
 * - `Modal` and `Form Dialog` already draw it: give them `title`, `description` and `icon`.
 * - In your own dialog pass `titleAs={DialogTitle}` and `subtitleAs={DialogDescription}`, so screen readers announce both.
 * - `onClose` shows the close button. `closeDisabled` locks it, e.g. while saving.
 */
const meta = {
  title: "Patterns/Brand Header",
  component: BrandHeader,
  args: { title: TITLE },
  render: (args) => (
    <Card variant="panel" className="w-full max-w-md gap-0 py-0 shadow-lg">
      <BrandHeader {...args} />
    </Card>
  ),
} satisfies Meta<typeof BrandHeader>

export default meta
type Story = StoryObj<typeof meta>

export const TitleOnly: Story = {
  play: async ({ canvas }) => {
    const band = bandOf(canvas.getByRole("heading", { name: TITLE }))
    await expect(band).toHaveClass("from-(--brand-deep)", "border-b-(--brand-rule)")
    await expect(canvas.queryByRole("button")).toBeNull()
  },
}

export const WithDescription: Story = {
  args: { subtitle: DESCRIPTION },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(DESCRIPTION)).toBeVisible()
  },
}

/** A long title wraps and stays inside the header. */
export const WithIcon: Story = {
  args: { title: "Salary Configuration for All Branches is Locked", subtitle: DESCRIPTION, icon: <Building2 /> },
  play: async ({ canvas }) => {
    const band = bandOf(canvas.getByRole("heading"))
    await expect(band?.scrollWidth).toBeLessThanOrEqual((band?.clientWidth ?? 0) + 1)
  },
}

export const WithClose: Story = {
  args: { subtitle: DESCRIPTION, icon: <Building2 />, onClose: fn() },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Close" }))
    await expect(args.onClose).toHaveBeenCalledOnce()
  },
}

/** A second level inside the same dialog: Back takes the place of the icon. */
export const WithBack: Story = {
  args: { subtitle: "Organization settings", icon: <Building2 />, onBack: fn(), onClose: fn() },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Back" }))
    await expect(args.onBack).toHaveBeenCalledOnce()
    await expect(args.onClose).not.toHaveBeenCalled()
  },
}

export const InsideModal: Story = {
  args: { subtitle: DESCRIPTION, icon: <Building2 /> },
  render: (args) => <HeaderInModal {...args} />,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: new RegExp(OPEN_LABEL, "i") }))
    const dialog = await screen.findByRole("dialog", { name: TITLE, description: DESCRIPTION })
    await waitFor(() => expect(dialog).toBeVisible())
    await animationsSettled()
    await userEvent.click(within(dialog).getByRole("button", { name: "Close" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  },
}

/** A full-screen wizard: more room, and a quiet line instead of the crimson one. */
export const WizardLayout: Story = {
  args: { size: "workspace", rule: "divider", subtitle: "Step 2 of 3", icon: <Building2 />, onClose: fn() },
  render: (args) => (
    <Card variant="panel" className="w-full max-w-3xl gap-0 py-0 shadow-lg">
      <BrandHeader {...args} />
      <div className="border-b border-border px-6 py-3">
        <Stepper steps={WIZARD_STEPS} activeStep={1} />
      </div>
      <p className="px-6 py-5">The fields of the current step go here.</p>
    </Card>
  ),
  play: async ({ canvas }) => {
    await expect(bandOf(canvas.getByRole("heading", { name: TITLE }))).not.toHaveClass("border-b-(--brand-rule)")
  },
}

/** For small dialogs with one or two fields. */
export const Compact: Story = {
  args: { size: "compact", title: "Rename Holiday", onClose: fn() },
}

/** The step that asks for the emailed code. */
export const Success: Story = {
  args: { tone: "success", title: "Check Your Email", subtitle: "Step 1 of 3", icon: <Mail /> },
}

/** No navy band and no icon, for quiet settings panels. */
export const Plain: Story = {
  args: { tone: "plain", title: "Customize Cards Visibility", icon: <Building2 />, onClose: fn() },
  play: async ({ canvas }) => {
    const band = bandOf(canvas.getByRole("heading"))
    await expect(band).not.toHaveClass("from-(--brand-deep)")
    await expect(band?.querySelector("span[aria-hidden]")).toBeNull()
  },
}
