// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SurfaceStyleSection } from './SurfaceStyleSection';

const setSurface = vi.fn();
const useAppearanceMock = vi.fn();
vi.mock('@app/theme/ColorMode', () => ({
  useAppearance: () => useAppearanceMock(),
}));

const canManageOrg = vi.fn(() => true);
vi.mock('@hooks/usePermission', () => ({
  usePermission: () => canManageOrg(),
}));

const updateCompanyOverview = vi.fn(async (_companyId: string, _patch: unknown) => ({ hasError: false }));
vi.mock('@services/company', () => ({
  updateCompanyOverview: (...args: [string, unknown]) => updateCompanyOverview(...args),
}));

const toastSuccess = vi.fn((_message: string, _opts?: unknown) => undefined);
const toastError = vi.fn((_message: string, _opts?: unknown) => undefined);
vi.mock('@/ds/ui/sonner', () => ({
  toast: {
    success: (...args: [string, unknown?]) => toastSuccess(...args),
    error: (...args: [string, unknown?]) => toastError(...args),
  },
}));

function renderWithStore(companyId: string | null = 'org-1') {
  const store = configureStore({
    reducer: { company: () => ({ currentCompany: companyId ? { id: companyId } : null }) },
  });
  return render(
    <Provider store={store}>
      <SurfaceStyleSection />
    </Provider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  canManageOrg.mockReturnValue(true);
});

describe('SurfaceStyleSection', () => {
  it('shows the current interface style and lets the user switch it', () => {
    useAppearanceMock.mockReturnValue({
      surface: 'material', surfacePreference: 'material', setSurface, orgSurface: undefined,
    });
    renderWithStore();

    const group = within(screen.getByRole('group', { name: 'Your interface style' }));
    fireEvent.click(group.getByRole('button', { name: 'Glass' }));
    expect(setSurface).toHaveBeenCalledWith('glass');
  });

  it('explains Glass is chrome-only when the user has pinned it', () => {
    useAppearanceMock.mockReturnValue({
      surface: 'glass', surfacePreference: 'glass', setSurface, orgSurface: 'material',
    });
    renderWithStore();

    expect(
      screen.getByText(/header and sidebar are translucent.*Cards, tables and dialogs stay flat/),
    ).toBeTruthy();
  });

  it('hides the organization-default row for a user without settings.manage.all', () => {
    canManageOrg.mockReturnValue(false);
    useAppearanceMock.mockReturnValue({
      surface: 'material', surfacePreference: 'inherit', setSurface, orgSurface: undefined,
    });
    renderWithStore();

    expect(screen.queryByText('Organization default')).toBeNull();
  });

  it('lets an org admin save the organization default', async () => {
    useAppearanceMock.mockReturnValue({
      surface: 'material', surfacePreference: 'inherit', setSurface, orgSurface: 'material',
    });
    renderWithStore('org-1');

    const orgGroup = within(screen.getByRole('group', { name: 'Organization interface style' }));
    fireEvent.click(orgGroup.getByRole('button', { name: 'Glass' }));

    await vi.waitFor(() => expect(updateCompanyOverview).toHaveBeenCalledWith('org-1', { interfaceStyle: 'glass' }));
    expect(toastSuccess).toHaveBeenCalledWith('Organization default is now Glass');
  });

  it('refuses to save the organization default when no organization is loaded', async () => {
    useAppearanceMock.mockReturnValue({
      surface: 'material', surfacePreference: 'inherit', setSurface, orgSurface: undefined,
    });
    renderWithStore(null);

    const orgGroup = within(screen.getByRole('group', { name: 'Organization interface style' }));
    const glassButton = orgGroup.getByRole('button', { name: 'Glass' });
    fireEvent.click(glassButton);

    // The item's own `disabled` (no companyId) blocks the click at the control itself — no save
    // attempt, so the "no organization loaded" guard inside `save()` never even has to fire.
    expect(updateCompanyOverview).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
  });
});
