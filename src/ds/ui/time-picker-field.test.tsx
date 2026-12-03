// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { KitProvider } from '@/ds/provider';
import { TimePickerField, type TimePickerFieldProps } from './time-picker-field';

import { HourCycle, type IsoTime } from '@/ds/lib/iso-time';

afterEach(cleanup);

const fieldText = (name: RegExp) =>
  screen.getByRole('group', { name }).textContent!.replace(/[⁦-⁩‎‏]/g, '');

function Controlled({ value, onChange, ...props }: TimePickerFieldProps) {
  const [time, setTime] = useState<IsoTime>(value ?? '');
  return (
    <TimePickerField
      {...props}
      value={time}
      onChange={(next) => {
        setTime(next);
        onChange(next);
      }}
    />
  );
}

const renderField = (props: Partial<TimePickerFieldProps> & { kitHourCycle?: HourCycle } = {}) => {
  const { kitHourCycle, ...fieldProps } = props;
  const onChange = vi.fn();
  render(
    <KitProvider hourCycle={kitHourCycle}>
      <Controlled label="Check-in" value="" onChange={onChange} {...fieldProps} />
    </KitProvider>,
  );
  return onChange;
};

const openDialog = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: /choose time/i }));
  return screen.findByRole('dialog');
};

const pressOnDial = async (user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement, dial: 'Hours' | 'Minutes', keys: string) => {
  within(dialog).getByRole('listbox', { name: dial }).focus();
  await user.keyboard(keys);
};

describe('TimePickerField', () => {
  it('shows HH:mm, and reads an HH:mm:ss value, in the 24-hour setting', () => {
    renderField({ value: '14:30:00', kitHourCycle: HourCycle.TWENTY_FOUR });
    expect(fieldText(/check-in/i)).toContain('14:30');
  });

  it('is 12-hour with AM/PM by default', () => {
    renderField({ value: '14:30' });
    expect(fieldText(/check-in/i)).toMatch(/2:30\s*pm/i);
  });

  it('edits a draft on the dial: OK reports HH:mm, Cancel reports nothing', async () => {
    const user = userEvent.setup();
    const onChange = renderField({ value: '09:15' });

    let dialog = await openDialog(user);
    await pressOnDial(user, dialog, 'Hours', '{ArrowUp}{Enter}');
    await pressOnDial(user, dialog, 'Minutes', '{ArrowUp}');
    await user.click(within(dialog).getByRole('button', { name: 'PM' }));
    expect(onChange).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'OK' }));
    expect(onChange).toHaveBeenLastCalledWith('22:16');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    dialog = await openDialog(user);
    expect(within(dialog).getByRole('button', { name: 'Hour: 10' })).toBeTruthy();
    await pressOnDial(user, dialog, 'Hours', '{ArrowUp}');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('shows the 24-hour dial (inner ring, no AM/PM) when hourCycle is TWENTY_FOUR, overriding the provider', async () => {
    const user = userEvent.setup();
    renderField({ value: '09:00', hourCycle: HourCycle.TWENTY_FOUR });

    const dialog = await openDialog(user);
    expect(within(within(dialog).getByRole('listbox', { name: 'Hours' })).getAllByRole('option')).toHaveLength(24);
    expect(within(dialog).queryByRole('button', { name: 'PM' })).toBeNull();
  });

  it('moves the minutes by the step', async () => {
    const user = userEvent.setup();
    const onChange = renderField({ value: '09:00', minuteStep: 15, hourCycle: HourCycle.TWENTY_FOUR });

    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: /^minute/i }));
    await pressOnDial(user, dialog, 'Minutes', '{ArrowUp}{ArrowUp}');
    await user.click(within(dialog).getByRole('button', { name: 'OK' }));
    expect(onChange).toHaveBeenLastCalledWith('09:30');
  });

  it('takes a typed hour and minute in keyboard mode', async () => {
    const user = userEvent.setup();
    const onChange = renderField({ hourCycle: HourCycle.TWENTY_FOUR });

    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: /switch to text input/i }));
    await user.clear(within(dialog).getByRole('textbox', { name: 'Hour' }));
    await user.type(within(dialog).getByRole('textbox', { name: 'Hour' }), '07');
    await user.clear(within(dialog).getByRole('textbox', { name: 'Minute' }));
    await user.type(within(dialog).getByRole('textbox', { name: 'Minute' }), '45');
    await user.click(within(dialog).getByRole('button', { name: 'OK' }));
    expect(onChange).toHaveBeenLastCalledWith('07:45');
  });

  it('reports a time typed into the field as HH:mm', async () => {
    const user = userEvent.setup();
    const onChange = renderField({ hourCycle: HourCycle.TWENTY_FOUR });

    await user.click(screen.getAllByRole('spinbutton')[0]);
    await user.keyboard('1745');
    expect(onChange).toHaveBeenLastCalledWith('17:45');
  });

  it('treats a malformed or impossible time as empty', () => {
    renderField({ value: '25:00', kitHourCycle: HourCycle.TWENTY_FOUR });
    expect(fieldText(/check-in/i)).not.toMatch(/\d/);
  });

  it('shows the error message when invalid', () => {
    renderField({ value: '09:00', isInvalid: true, errorMessage: 'Check-in must be before check-out.' });
    expect(screen.getByText('Check-in must be before check-out.')).toBeTruthy();
  });

  it('cannot open the dialog while disabled or read-only', () => {
    render(
      <KitProvider>
        <TimePickerField label="Disabled" value="09:00" onChange={vi.fn()} isDisabled />
        <TimePickerField label="Read only" value="09:00" onChange={vi.fn()} isReadOnly />
      </KitProvider>,
    );
    for (const trigger of screen.getAllByRole('button', { name: /choose time/i })) {
      expect(trigger.hasAttribute('disabled')).toBe(true);
    }
  });
});
