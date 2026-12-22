// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import GlobalSearch from '@app/modules/common/components/GlobalSearch/GlobalSearch'
import RecruitmentMain from '../RecruitmentMain'

const access = vi.hoisted(() => ({ candidates: true }))

vi.mock('@utils/can', () => ({ canTab: (_: string, tab: string) => tab === 'candidates' && access.candidates }))
vi.mock('../RecruitmentSearchDialog', () => ({ default: ({ open }: { open: boolean }) => (open ? <p>candidate search</p> : null) }))
vi.mock('../RecruitmentOverview', () => ({ default: () => null }))
vi.mock('../RequisitionsView', () => ({ default: () => null }))
vi.mock('../PostingsView', () => ({ default: () => null }))
vi.mock('../PipelineView', () => ({ default: () => null }))
vi.mock('../CandidatesView', () => ({ default: () => null }))
vi.mock('../RecruitmentConfigurationMain', () => ({ default: () => null }))
vi.mock('../ImportView', () => ({ default: () => null }))
vi.mock('../ArchiveView', () => ({ default: () => null }))
vi.mock('@app/modules/common/components/MaterialHeaderTab', () => ({ default: () => null }))
vi.mock('@app/modules/common/components/ModuleOrgFilter', () => ({ default: () => null }))
vi.mock('@metronic/layout/core', () => ({ PageTitle: () => null }))
vi.mock('@app/hooks/useTabRoute', () => ({ tabSlug: (t: string) => t.toLowerCase(), useTabRoute: () => ({ activeTab: 0, setActiveTab: () => undefined }) }))
vi.mock('@/hooks/useApprovalRealtime', () => ({ useApprovalRealtime: () => undefined }))
vi.mock('@/hooks/useRecruitmentRealtime', () => ({ useRecruitmentRealtime: () => undefined }))
vi.mock('@/hooks/useOrgScope', () => ({
  ALL_ORGS: 'all',
  toCompanyIdParam: () => undefined,
  useOrgScope: () => ({ scopeId: 'all', setScopeId: () => undefined, selectOptions: [], hasChoice: false }),
}))

// The header mounts before the page, as in the app, so its listener is the older one.
const renderBoth = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <GlobalSearch placeholder="Header search" />
        <RecruitmentMain />
      </MemoryRouter>
    </QueryClientProvider>,
  )

const pressSearchShortcut = () => fireEvent.keyDown(document.body, { key: 'k', ctrlKey: true })
const headerInput = () => screen.getAllByPlaceholderText(/Header search/)[0]

describe('Ctrl+K on Recruitment', () => {
  beforeEach(() => {
    access.candidates = true
  })
  afterEach(cleanup)

  it('opens the candidate search and leaves the header search alone', () => {
    renderBoth()
    pressSearchShortcut()
    expect(screen.getByText('candidate search')).toBeTruthy()
    expect(document.activeElement).not.toBe(headerInput())
  })

  it('opens the header search for someone who cannot search candidates', () => {
    access.candidates = false
    renderBoth()
    pressSearchShortcut()
    expect(screen.queryByText('candidate search')).toBeNull()
    expect(document.activeElement).toBe(headerInput())
  })
})
