import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fn } from 'storybook/test';

import TaxSettingsDialog, { TaxPart } from './TaxSettingsDialog';

import { animationsSettled } from '@/ds/lib/motion';
import { SAMPLE_LISTS } from './lists.fixtures';

const meta = {
  title: 'Purchase/Tax Settings Dialog',
  component: TaxSettingsDialog,
  args: { part: TaxPart.TREATMENT, settings: SAMPLE_LISTS, onClose: fn() },
  decorators: [(Story) => <QueryClientProvider client={new QueryClient()}><Story /></QueryClientProvider>],
} satisfies Meta<typeof TaxSettingsDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NewTreatment: Story = { play: () => animationsSettled() };

export const EditRate: Story = { args: { part: TaxPart.RATE, editing: '18' }, play: () => animationsSettled() };
