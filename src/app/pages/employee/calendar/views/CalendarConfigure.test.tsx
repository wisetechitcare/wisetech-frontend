// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { MeetingsAppearancePanel } from './CalendarConfigure';

import { MEETING_HALF_AM } from '@/constants/configurations-key';

vi.mock('./RenameHoliday', () => ({ default: () => null }));
vi.mock('./WeekendsAndWorkingDays', () => ({ default: () => null }));
vi.mock('./GreetingsSettings', () => ({ default: () => null }));
vi.mock('@/services/company', () => ({
  createNewConfiguration: vi.fn(),
  updateConfigurationById: vi.fn(),
  fetchConfiguration: async (module: string) => {
    if (module !== MEETING_HALF_AM) throw new Error('not configured');
    return { data: { configuration: { id: 'c1', module, configuration: JSON.stringify({ enabled: true, color: '#1E3A8A', label: 'Morning' }) } } };
  },
}));

afterEach(cleanup);

test("a renamed half keeps its name when the settings are loaded", async () => {
  render(<MeetingsAppearancePanel />);
  expect(await screen.findByText('Morning meetings')).toBeTruthy();
  expect(screen.getByText('PM meetings')).toBeTruthy();
});
