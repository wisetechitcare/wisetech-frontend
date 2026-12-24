import type { CSSProperties } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'

import { Badge } from './badge'

/** Status, category and count labels. Status, category and custom variants are a solid fill with white text; status badges always carry text — never colour alone. */
const meta = {
  title: 'Components/Badge',
  component: Badge,
  args: { children: 'Present', variant: 'success', dot: true },
  argTypes: {
    variant: {
      control: 'select',
      options: [
        'default', 'secondary', 'outline', 'ghost', 'destructive', 'link',
        'success', 'warning', 'danger', 'info', 'brand', 'neutral', 'tinted',
        'success-solid', 'warning-solid', 'danger-solid', 'info-solid',
        'blue', 'green', 'amber', 'rose', 'purple', 'indigo', 'cyan', 'slate', 'custom',
      ],
    },
    dot: { control: 'select', options: [false, true, 'small', 'ring', 'dashed'] },
  },
} satisfies Meta<typeof Badge>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Present')).toHaveAttribute('data-variant', 'success')
  },
}

/** The WiseTech status set — one meaning per colour (attendance shown as the example). */
export const StatusSet: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <Badge variant="success" dot>Present</Badge>
      <Badge variant="warning" dot>Late</Badge>
      <Badge variant="danger" dot>Absent</Badge>
      <Badge variant="info" dot>On leave</Badge>
      <Badge variant="brand" dot>Remote</Badge>
      <Badge variant="neutral">Draft</Badge>
    </div>
  ),
}

/** Neutral metadata: plan names, employment type, location. */
export const Metadata: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <Badge>Primary</Badge>
      <Badge variant="secondary">Full-time</Badge>
      <Badge variant="outline">Mumbai</Badge>
      <Badge variant="tinted" dot>Selected dates</Badge>
    </div>
  ),
}

/** Category hues: identity for leave types, departments and modules — never a status. */
export const CategoryHues: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <Badge variant="blue">Annual leave</Badge>
      <Badge variant="rose">Sick leave</Badge>
      <Badge variant="amber">Comp-off</Badge>
      <Badge variant="cyan">Work from home</Badge>
      <Badge variant="purple">Recruitment</Badge>
      <Badge variant="indigo">Batch query</Badge>
      <Badge variant="green">Engineering</Badge>
      <Badge variant="slate">Unpaid leave</Badge>
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Sick leave')).toHaveAttribute('data-variant', 'rose')
  },
}

/** The dot can take the shape of an attendance calendar mark, so a legend chip looks like the day it explains. */
export const DotShapes: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <Badge variant="success" dot>Present</Badge>
      <Badge variant="info" dot="small">Early check-in</Badge>
      <Badge variant="warning" dot="dashed">Approval pending</Badge>
      <Badge variant="success" dot="ring">Check-out missing</Badge>
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Approval pending')).toHaveClass('before:border-dashed')
  },
}

/**
 * An admin-configured colour (a leave type's, a lead status's own colour), passed as the `--tone`
 * variable. Renders that hex exactly — `--color-tone-strong` is `var(--tone)`, no darkening or
 * tinting — so this is WYSIWYG with whatever the admin picked in its own config screen (e.g.
 * `ConfigColorChip`'s dot). The label is always white: a colour light enough to wash out white text
 * (the last swatch below) is the admin's call, not something this component corrects for.
 */
export const CustomColour: Story = {
  parameters: {
    // color-contrast is intentionally suppressed: this story demonstrates admin-configured colours,
    // including deliberately light ones. Legibility against white is the admin's responsibility,
    // documented in the story description above.
    a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } },
  },
  render: () => (
    <div className="flex flex-wrap gap-2">
      <Badge variant="custom" style={{ '--tone': '#0EA5E9' } as CSSProperties}>Paternity leave</Badge>
      <Badge variant="custom" style={{ '--tone': '#DB2777' } as CSSProperties}>Maternity leave</Badge>
      <Badge variant="custom" style={{ '--tone': '#65A30D' } as CSSProperties}>Bereavement leave</Badge>
      <Badge variant="custom" dot style={{ '--tone': '#F59E0B' } as CSSProperties}>Marriage leave</Badge>
      <Badge variant="custom" style={{ '--tone': '#FFD500' } as CSSProperties}>Pending (light colour)</Badge>
    </div>
  ),
}
