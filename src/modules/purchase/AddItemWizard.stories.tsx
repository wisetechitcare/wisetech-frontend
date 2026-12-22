import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import AddItemWizard from './AddItemWizard';

import { animationsSettled } from '@/ds/lib/motion';
import { ItemType } from './item-form';

const meta = {
  title: 'Purchase/Add Item Wizard',
  component: AddItemWizard,
  parameters: { layout: 'fullscreen' },
  args: { show: true, onClose: fn(), onSave: fn() },
} satisfies Meta<typeof AddItemWizard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Material: Story = {
  play: async () => {
    const page = within(document.body);
    await animationsSettled();
    await userEvent.click(await page.findByRole('button', { name: 'Next' }));
    await expect(await page.findByText('Enter an item name')).toBeVisible();
    await animationsSettled();
  },
};

// The accessibility check runs after `play`, so wait out the dialog's entrance first.
export const Service: Story = { args: { initialValues: { type: ItemType.SERVICE } }, play: () => animationsSettled() };

export const Labour: Story = { args: { initialValues: { type: ItemType.LABOUR } }, play: () => animationsSettled() };
