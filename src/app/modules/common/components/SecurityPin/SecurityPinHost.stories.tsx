import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { expect, fn, screen, spyOn, userEvent, waitFor } from 'storybook/test';
import { WtWizardDialog } from '@app/modules/common/components/ui/WtWizardDialog';
import { securityPinApi, type SecurityPinStatus } from '@services/securityPin';
import { securityPinBus } from '@utils/securityPinBus';
import { SecurityPinHost } from './SecurityPinHost';

const AREA = 'app.roles-permissions' as const;
const PIN = '482915';
const UNTIL = '2099-01-01T00:00:00.000Z';

const lockedStatus: SecurityPinStatus = {
  hasPin: true,
  unlockedUntil: null,
  lockedUntil: null,
  email: 'p•••@example.com',
  pinLength: 6,
  ttlMinutes: 15,
  required: true,
  areas: { [AREA]: { required: true, lockMinutes: 15, source: { kind: 'default' }, unlocked: false } },
};

const store = configureStore({ reducer: { auth: () => ({ currentUser: { firstName: 'Priya' } }) } });
const onSaved = fn();

function WizardSavingARole() {
  const [name, setName] = useState('');
  return (
    <Provider store={store}>
      <WtWizardDialog open onClose={() => undefined} title="Edit Employee" closeGuard="host">
        <div className="flex flex-col items-start gap-4 p-6">
          <label htmlFor="wizard-name">First Name</label>
          <input id="wizard-name" value={name} onChange={(e) => setName(e.target.value)} />
          <button
            type="button"
            onClick={() => { securityPinBus.waitForUnlock(AREA, 'put').then(() => onSaved(), () => undefined); }}
          >
            Save Role
          </button>
        </div>
      </WtWizardDialog>
      <SecurityPinHost />
    </Provider>
  );
}

/** The app-wide PIN prompt. Opens when a save hits a protected area from a screen with no PIN gate. */
const meta = {
  title: 'Components/Security PIN/Prompt',
  component: SecurityPinHost,
  parameters: { layout: 'fullscreen' },
  beforeEach: () => {
    onSaved.mockClear();
    spyOn(securityPinApi, 'status').mockResolvedValue(lockedStatus);
    spyOn(securityPinApi, 'supportStatus').mockRejectedValue(new Error('not eligible'));
    spyOn(securityPinApi, 'unlock').mockResolvedValue({ unlockedUntil: UNTIL, area: AREA });
    return () => {
      securityPinBus.cancel();
      securityPinBus.markAreaLocked(undefined, false);
    };
  },
} satisfies Meta<typeof SecurityPinHost>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The prompt opens over a full-screen form dialog; the PIN must be typeable and the held save must finish. */
export const OverAFormDialog: Story = {
  render: () => <WizardSavingARole />,
  play: async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'Save Role' }));
    const pin = await screen.findByRole('textbox', { name: 'Security PIN' });
    await userEvent.click(pin);
    await waitFor(() => expect(pin).toHaveFocus());
    await userEvent.keyboard(PIN);
    await waitFor(() => expect(securityPinApi.unlock).toHaveBeenCalledWith(PIN, AREA));
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Security PIN' })).not.toBeInTheDocument());
  },
};
