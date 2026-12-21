import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, screen, userEvent } from 'storybook/test'

import { ColorPicker, HEX_SWATCHES } from './pickers'

/** The one colour control: a full-width field that opens the palette, a colour square with a hue slider, and a hex field. */
const meta = {
  title: 'Forms/Pickers/Color Picker',
  component: ColorPicker,
  args: { label: 'Colour', value: HEX_SWATCHES[0].value, palette: HEX_SWATCHES, onChange: fn() },
  // Controlled, so a pick shows in the field as well as in the Actions panel.
  render: function Render(args) {
    const [value, setValue] = useState<string>(args.value)
    return <ColorPicker {...args} value={value} onChange={(next) => (setValue(next), args.onChange(next))} />
  },
} satisfies Meta<typeof ColorPicker>

export default meta
type Story = StoryObj<typeof meta>

/** A swatch, the colour square or a typed hex picks the colour; the field shows its hex. */
export const Default: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Colour Choose Color #0C66E4' }))
    const purple = await screen.findByRole('button', { name: 'Purple' })
    await userEvent.click(purple)
    await expect(args.onChange).toHaveBeenCalledWith('#6E5DC6')
    await expect(purple).toHaveAttribute('aria-pressed', 'true')

    screen.getByRole('slider', { name: 'Saturation and brightness' }).focus()
    await userEvent.keyboard('{ArrowUp}')
    await expect(args.onChange).toHaveBeenLastCalledWith('#6F5EC9')

    const hex = screen.getByRole('textbox', { name: 'Hex' })
    await userEvent.clear(hex)
    await userEvent.type(hex, '#1b2a4e')
    await expect(args.onChange).toHaveBeenLastCalledWith('#1B2A4E')
    await expect(args.onChange).not.toHaveBeenCalledWith('#1B2A')
  },
}
