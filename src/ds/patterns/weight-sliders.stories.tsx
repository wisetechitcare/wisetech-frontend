import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { WeightSliderList } from './weight-sliders';

const meta = {
    title: 'Patterns/Weight Sliders',
    component: WeightSliderList,
    args: {
        fields: [{ key: 'skill', label: 'Skill' }, { key: 'talk', label: 'Communication' }],
        weights: { skill: 50, talk: 50 },
        onChange: () => {},
    },
    render: function Render(args) {
        const [weights, setWeights] = useState(args.weights);
        return <div className="w-80"><WeightSliderList {...args} weights={weights} onChange={setWeights} /></div>;
    },
} satisfies Meta<typeof WeightSliderList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Raising one share lowers the others, so the total stays 100. */
export const Rebalances: Story = {
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const [skill] = canvas.getAllByRole('slider');
        skill.focus();
        await userEvent.keyboard('{ArrowRight}');
        await expect(canvas.getByText('51%')).toBeVisible();
        await expect(canvas.getByText('49%')).toBeVisible();
    },
};
