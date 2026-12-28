import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, userEvent } from 'storybook/test';

import ItemTypeDialog from './ItemTypeDialog';

import { ItemType } from './item-form';

const meta = {
  title: 'Purchase/Item Type Dialog',
  component: ItemTypeDialog,
  args: { onClose: fn(), onChoose: fn() },
} satisfies Meta<typeof ItemTypeDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args }) => {
    await userEvent.click(await screen.findByRole('button', { name: 'Service' }));
    await expect(args.onChoose).toHaveBeenCalledWith(ItemType.SERVICE);
  },
};
