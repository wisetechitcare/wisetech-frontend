// @vitest-environment jsdom
/**
 * A new tenant is a single organization with no sub-organizations. The screen used to drop the top
 * organization from its list and then wait forever for a list that stayed empty.
 */
import { describe, test, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PerOrgPrefixSettings from './PerOrgPrefixSettings';

const orgs = vi.hoisted(() => ({ rows: [] as { id: string; name: string; parentOrganizationId: string | null }[] }));

vi.mock('@services/company', () => ({
  fetchCompanyOverview: async () => ({ data: { companyOverview: orgs.rows } }),
}));
vi.mock('@services/options', () => ({
  fetchAllPrefixSettings: async () => ({ data: { prefixSettings: [] } }),
  createPrefixSetting: vi.fn(),
  updatePrefixSetting: vi.fn(),
  setPrefixSequenceLink: vi.fn(),
  fetchDocumentNumberPreview: vi.fn(),
  fetchLeadNumberPreview: vi.fn(),
  fetchProjectNumberPreview: vi.fn(),
}));

afterEach(cleanup);

const renderScreen = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PerOrgPrefixSettings typeLabel="Lead" typeValue="LEAD" />
    </QueryClientProvider>,
  );

describe('PerOrgPrefixSettings — which organizations get a row', () => {
  test('a tenant with only its top organization gets a row for it', async () => {
    orgs.rows = [{ id: 'solo', name: 'Solo Engineers', parentOrganizationId: null }];
    renderScreen();

    expect((await screen.findAllByText('Solo Engineers')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Loading lead prefix settings…')).toBeNull();
  });

  test('a group with sub-organizations lists those and not the group itself', async () => {
    orgs.rows = [
      { id: 'group', name: 'Holding Group', parentOrganizationId: null },
      { id: 'sub', name: 'Operating Company', parentOrganizationId: 'group' },
    ];
    renderScreen();

    expect((await screen.findAllByText('Operating Company')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Holding Group')).toBeNull();
  });
});
