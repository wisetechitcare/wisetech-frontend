/**
 * Central React Query key factory.
 *
 * Phase 0 of the Lead/Project dual-workspace architecture
 * (docs/LEAD_PROJECT_DUAL_WORKSPACE_ARCHITECTURE.md §8.3): all new data
 * fetching goes through React Query with keys minted here — never inline
 * string arrays — so invalidation stays reliable as adoption spreads.
 *
 * Invalidation contract:
 *   - a lead mutation invalidates queryKeys.leads.all AND queryKeys.projects.all
 *     (a project is a Received lead — the two caches describe one aggregate)
 *   - master-data mutations invalidate the specific queryKeys.masters.* entry
 */
export const queryKeys = {
  leads: {
    all: ['leads'] as const,
    lists: () => [...queryKeys.leads.all, 'list'] as const,
    list: (filters: Record<string, unknown> = {}) =>
      [...queryKeys.leads.lists(), filters] as const,
    detail: (id: string) => [...queryKeys.leads.all, 'detail', id] as const,
  },
  projects: {
    all: ['projects'] as const,
    lists: () => [...queryKeys.projects.all, 'list'] as const,
    list: (filters: Record<string, unknown> = {}) =>
      [...queryKeys.projects.lists(), filters] as const,
    detail: (id: string) => [...queryKeys.projects.all, 'detail', id] as const,
    mapPoints: () => [...queryKeys.projects.all, 'map-points'] as const,
  },
  contacts: {
    all: ['contacts'] as const,
    roleCounts: () => [...queryKeys.contacts.all, 'role-counts'] as const,
  },
  /**
   * Task module (Phase 4). The old module used no React Query at all — bare `useEffect`s with
   * no cancellation, which is how one task's data ended up rendering under another task's id.
   *
   * Invalidation contract: any task WRITE (create, update, stage move, delete, subtask,
   * timesheet) invalidates `tasks.all`. The board and the list are two projections of one
   * dataset, so they must never be invalidated separately — a stage move that refreshed the
   * board but not the table would leave the two disagreeing on screen.
   */
  tasks: {
    all: ['tasks'] as const,
    board: (filters: Record<string, unknown> = {}) => [...queryKeys.tasks.all, 'board', filters] as const,
    lists: () => [...queryKeys.tasks.all, 'list'] as const,
    list: (filters: Record<string, unknown> = {}) => [...queryKeys.tasks.lists(), filters] as const,
    overview: (period?: { startDate: string; endDate: string }) => [...queryKeys.tasks.all, 'overview', period] as const,
    detail: (id: string) => [...queryKeys.tasks.all, 'detail', id] as const,
    subtasks: (id: string) => [...queryKeys.tasks.all, 'subtasks', id] as const,
    timesheets: (id: string) => [...queryKeys.tasks.all, 'timesheets', id] as const,
    statuses: (projectId?: string) => [...queryKeys.tasks.all, 'statuses', projectId ?? 'company'] as const,
    priorities: () => [...queryKeys.tasks.all, 'priorities'] as const,
    presets: (scope?: string) => [...queryKeys.tasks.all, 'presets', scope ?? 'PROJECT'] as const,
    /** Authorized selectors — the server decides membership, so these are cached per actor session. */
    availableProjects: () => [...queryKeys.tasks.all, 'available-projects'] as const,
    /** The BROWSE list — derived from visible tasks, unlike availableProjects (create authority). */
    boardProjects: () => [...queryKeys.tasks.all, 'board-projects'] as const,
    projectAssignees: (projectId: string) => [...queryKeys.tasks.all, 'project-assignees', projectId] as const,
    projectTeam: (projectId: string) => [...queryKeys.tasks.all, 'project-team', projectId] as const,
    generalAssignees: () => [...queryKeys.tasks.all, 'general-assignees'] as const,
  },
  masters: {
    all: ['masters'] as const,
    leadStatuses: () => [...queryKeys.masters.all, 'lead-statuses'] as const,
    projectStatuses: () => [...queryKeys.masters.all, 'project-statuses'] as const,
    projectServices: () => [...queryKeys.masters.all, 'project-services'] as const,
    projectCategories: () => [...queryKeys.masters.all, 'project-categories'] as const,
    projectSubcategories: () => [...queryKeys.masters.all, 'project-subcategories'] as const,
    departments: () => [...queryKeys.masters.all, 'departments'] as const,
    designations: () => [...queryKeys.masters.all, 'designations'] as const,
    /** Which designations each department offers, plus suggested links. */
    departmentDesignations: () => [...queryKeys.masters.all, 'department-designations'] as const,
  },
  workspaceCalendar: {
    all: ['workspace-calendar'] as const,
    sources: (employeeId: string, branchId: string, canSeeOthers: boolean) =>
      [...queryKeys.workspaceCalendar.all, 'sources', employeeId, branchId, canSeeOthers] as const,
    meetings: (employeeId: string) => [...queryKeys.workspaceCalendar.all, 'meetings', employeeId] as const,
    holidays: (years: number[]) => [...queryKeys.workspaceCalendar.all, 'holidays', ...years] as const,
    contacts: (years: number[]) => [...queryKeys.workspaceCalendar.all, 'contacts', ...years] as const,
  },
  recruitment: {
    all: ['recruitment'] as const,
    requisitions: (scope = '', includeInactive = false) =>
      [...queryKeys.recruitment.all, 'requisitions', scope, includeInactive] as const,
    requisition: (id: string) => [...queryKeys.recruitment.all, 'requisition', id] as const,
    requisitionStages: () => [...queryKeys.recruitment.all, 'requisition-stages'] as const,
    branches: () => [...queryKeys.recruitment.all, 'branches'] as const,
    applications: (filters: Record<string, unknown> = {}) =>
      [...queryKeys.recruitment.all, 'applications', filters] as const,
    applicants: (search = '', scope = '', archivedOnly = false, sourceId = '', blind = false) =>
      [...queryKeys.recruitment.all, 'applicants', search, scope, archivedOnly, sourceId, blind] as const,
    applicationStatuses: () => [...queryKeys.recruitment.all, 'application-statuses'] as const,
    rejectionReasons: () => [...queryKeys.recruitment.all, 'rejection-reasons'] as const,
    applicantSources: () => [...queryKeys.recruitment.all, 'applicant-sources'] as const,
    settings: () => [...queryKeys.recruitment.all, 'settings'] as const,
    interviews: (applicationId: string) => [...queryKeys.recruitment.all, 'interviews', applicationId] as const,
    evaluation: (applicationId: string) => [...queryKeys.recruitment.all, 'evaluation', applicationId] as const,
    offer: (applicationId: string) => [...queryKeys.recruitment.all, 'offer', applicationId] as const,
    application: (id: string) => [...queryKeys.recruitment.all, 'application', id] as const,
    notes: (applicationId: string) => [...queryKeys.recruitment.all, 'notes', applicationId] as const,
    postings: (scope = '', archivedOnly = false) =>
      [...queryKeys.recruitment.all, 'postings', scope, archivedOnly] as const,
    archive: (kind: string, scope = '') => [...queryKeys.recruitment.all, 'archive', kind, scope] as const,
    scorecardTemplates: () => [...queryKeys.recruitment.all, 'scorecard-templates'] as const,
    scorecardTemplateFor: (interviewId: string) => [...queryKeys.recruitment.all, 'scorecard-template', interviewId] as const,
    overview: (range: Record<string, unknown> = {}) => [...queryKeys.recruitment.all, 'overview', range] as const,
  },
  /** People joining. The form refreshes `open()` only: reloading its own `case` would close it. */
  onboarding: {
    all: ['onboarding'] as const,
    open: () => [...queryKeys.onboarding.all, 'open'] as const,
    case: (id: string | null) => [...queryKeys.onboarding.all, 'case', id] as const,
  },
  /**
   * Salary revisions. Invalidation contract: a salary-history WRITE (create / update / delete) invalidates
   * `incrementHistory(employeeId)` — the increment page derives its table, timeline and analytics from it.
   * The key keeps its original literal shape so existing readers keep their cache.
   */
  salary: {
    incrementHistory: (employeeId: string | undefined) => ['incrementHistory', employeeId] as const,
    /** Org pay-basis policy (`PAY_BASIS` config): the default unit for a new revision. */
    payBasisPolicy: () => ['configuration', 'payBasis'] as const,
    /** Org payment-mode config (`PAYMENT_MODE`): the default proration method. */
    paymentModeConfig: () => ['configuration', 'paymentMode'] as const,
  },
} as const;
