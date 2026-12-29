// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { UnderlineTabs } from './patterns';

afterEach(cleanup);

describe('UnderlineTabs responsiveness', () => {
  const tabs = [
    { key: 'details', label: 'Details' },
    { key: 'projects', label: 'Projects' },
    { key: 'access', label: 'Access' },
  ] as const;

  test('scrolls the selected tab into view when it is clipped', () => {
    const { rerender } = render(
      <UnderlineTabs tabs={tabs} value="details" onChange={() => {}} />,
    );
    const accessTab = screen.getByRole('tab', { name: 'Access' });
    const tabRow = accessTab.parentElement!;

    Object.defineProperty(tabRow, 'scrollLeft', { configurable: true, writable: true, value: 0 });
    tabRow.getBoundingClientRect = () => ({
      left: 0, right: 200, top: 0, bottom: 40, width: 200, height: 40, x: 0, y: 0, toJSON: () => ({}),
    });
    accessTab.getBoundingClientRect = () => ({
      left: 180, right: 260, top: 0, bottom: 40, width: 80, height: 40, x: 180, y: 0, toJSON: () => ({}),
    });

    act(() => {
      rerender(<UnderlineTabs tabs={tabs} value="access" onChange={() => {}} />);
    });

    expect(tabRow.scrollLeft).toBe(60);
  });

  test('keeps the selected tab visible when the viewport resizes', () => {
    render(<UnderlineTabs tabs={tabs} value="access" onChange={() => {}} />);
    const accessTab = screen.getByRole('tab', { name: 'Access' });
    const tabRow = accessTab.parentElement!;

    Object.defineProperty(tabRow, 'scrollLeft', { configurable: true, writable: true, value: 0 });
    tabRow.getBoundingClientRect = () => ({
      left: 0, right: 200, top: 0, bottom: 40, width: 200, height: 40, x: 0, y: 0, toJSON: () => ({}),
    });
    accessTab.getBoundingClientRect = () => ({
      left: 180, right: 260, top: 0, bottom: 40, width: 80, height: 40, x: 180, y: 0, toJSON: () => ({}),
    });

    act(() => fireEvent(window, new Event('resize')));

    expect(tabRow.scrollLeft).toBe(60);
  });
});

describe('UnderlineTabs selection', () => {
  test('reports a click, and keeps the page\'s tab selected when the page does not switch', () => {
    const onChange = vi.fn();
    render(
      <UnderlineTabs
        tabs={[{ key: 'details', label: 'Details', count: 4 }, { key: 'leads', label: 'Leads', count: 0 }, { key: 'audit', label: 'Audit' }]}
        value="details"
        onChange={onChange}
        ariaLabel="Company sections"
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Audit' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Audit' }));

    expect(onChange.mock.calls.map(([key]) => key)).toEqual(['audit', 'audit']);
    expect(screen.getByRole('tab', { selected: true }).textContent).toMatch(/^Details\s*4$/);
    expect(screen.getByRole('tab', { name: 'Leads' }).textContent?.trim()).toBe('Leads');
  });
});
