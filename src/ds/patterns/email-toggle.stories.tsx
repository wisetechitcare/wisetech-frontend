import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { EmailToggle } from './email-toggle';

const meta = {
    title: 'Patterns/Email Toggle',
    component: EmailToggle,
    args: { label: 'Email the password setup link', hint: 'Off: nothing is sent.', checked: false, onChange: () => {} },
    render: function Render(args) {
        const [checked, setChecked] = useState(args.checked);
        return <EmailToggle {...args} checked={checked} onChange={setChecked} />;
    },
} satisfies Meta<typeof EmailToggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OffUntilSwitchedOn: Story = {
    play: async ({ canvasElement }) => {
        const toggle = within(canvasElement).getByRole('switch');
        await expect(toggle).not.toBeChecked();
        await userEvent.click(toggle);
        await expect(toggle).toBeChecked();
    },
};
