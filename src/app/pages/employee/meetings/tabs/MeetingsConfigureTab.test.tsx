// @vitest-environment jsdom
/**
 * Agenda statuses, meeting purposes and site visit services are company configuration: only an organization admin
 * (settings.manage.all) may change them — the server refuses everyone else. A purpose CREATE stays
 * open to all, because the meeting form adds one inline.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import MeetingsConfigureTab from './MeetingsConfigureTab';

const canManageOrg = vi.fn(() => true);
vi.mock('@hooks/usePermission', () => ({
  usePermission: () => canManageOrg(),
}));
vi.mock('../../calendar/views/CalendarConfigure', () => ({
  MeetingsAppearancePanel: () => null,
}));
vi.mock('@app/modules/common/components/PerOrgPrefixSettings', () => ({
  default: () => <div>Site visit report prefixes</div>,
}));
vi.mock('@services/meetingAgendaMom', () => ({
  getCompanyAgendaStatuses: async () => ({ statuses: [{ id: 's1', name: 'Parked', code: 'PARKED', color: '#64748B', isActive: true }] }),
  getCompanyMeetingPurposes: async () => ({ purposes: [{ id: 'p1', name: 'Review', isActive: true }] }),
  getCompanySiteServices: async () => ({ services: [{ id: 'v1', name: 'HVAC', code: 'hvac', isActive: true }] }),
  createCompanyAgendaStatus: vi.fn(),
  createCompanyMeetingPurpose: vi.fn(),
  createCompanySiteService: vi.fn(),
  deleteCompanyAgendaStatus: vi.fn(),
  resetCompanyAgendaStatus: vi.fn(),
  deleteCompanyMeetingPurpose: vi.fn(),
  deleteCompanySiteService: vi.fn(),
  updateCompanyAgendaStatus: vi.fn(),
  updateCompanyMeetingPurpose: vi.fn(),
  updateCompanySiteService: vi.fn(),
}));

afterEach(cleanup);

describe('MeetingsConfigureTab', () => {
  it('an organization admin can add and edit statuses and purposes', async () => {
    canManageOrg.mockReturnValue(true);
    render(<MeetingsConfigureTab />);
    expect(await screen.findByRole('button', { name: /new status/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /new purpose/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /edit parked/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /edit review/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /new service/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /edit hvac/i })).toBeTruthy();
    expect(screen.getByText('Site visit report prefixes')).toBeTruthy();
  });

  it('anyone else sees the lists read-only, and may still add a purpose', async () => {
    canManageOrg.mockReturnValue(false);
    render(<MeetingsConfigureTab />);
    expect(await screen.findByText('Parked')).toBeTruthy();
    expect(screen.getByRole('button', { name: /new purpose/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /new status/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /edit parked/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /edit review/i })).toBeNull();
    expect(screen.getByText('HVAC')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /new service/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /edit hvac/i })).toBeNull();
    expect(screen.queryByText('Site visit report prefixes')).toBeNull();
    expect(screen.getByText(/only an organization admin/i)).toBeTruthy();
  });
});
