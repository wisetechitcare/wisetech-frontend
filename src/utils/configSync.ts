import { EVENT_KEYS, type AppEventKey } from '@constants/eventKeys';

/**
 * Live configuration sync — what a `config:changed` socket event means on this client.
 *
 * The backend sends one event per configuration list a successful request changed
 * (wisetech-backend `src/utils/configSync.ts` owns the kinds; the strings are a contract).
 * Here each kind becomes: the request-cache prefixes to drop, the eventBus key the
 * configuration screens already listen on, and whether lists that EMBED the value (lead /
 * project tables show status names and colours) must refetch too.
 */
export type ConfigKind =
  | 'lead-status'
  | 'lead-direct-source'
  | 'lead-referral-type'
  | 'lead-cancellation-reason'
  | 'lead-po-status'
  | 'payment-plan'
  | 'meeting-schedule'
  | 'project-category'
  | 'project-subcategory'
  | 'project-service'
  | 'project-status'
  | 'company-type'
  | 'contact-role-type'
  | 'contact-status'
  | 'sub-service'
  | 'rating-factor'
  | 'stakeholder'
  | 'task-status'
  | 'task-priority'
  | 'task-stage'
  | 'preset-task'
  | 'holiday'
  | 'leave-options'
  | 'organization-config'
  | 'employee-config';

export type ConfigAction = 'created' | 'updated' | 'deleted';

interface ConfigSyncEntry {
  /** Prefix of the eventBus keys the configuration screens use (`leadStatus` → `leadStatusUpdated`). */
  event: string;
  /** `cachedRequest` keys holding this list. */
  cacheKeys?: readonly string[];
  /** Lead / project tables show this value inline, so they refetch as well. */
  embeddedInRecords?: boolean;
}

export const CONFIG_SYNC: Readonly<Record<ConfigKind, ConfigSyncEntry>> = {
  'lead-status': { event: 'leadStatus', embeddedInRecords: true },
  'lead-direct-source': { event: 'leadDirectSource', embeddedInRecords: true },
  'lead-referral-type': { event: 'leadReferralType', embeddedInRecords: true },
  'lead-cancellation-reason': { event: 'leadCancellationReason', cacheKeys: ['leadCancellationReasons'] },
  'lead-po-status': { event: 'leadPoStatus', cacheKeys: ['leadPoStatuses'], embeddedInRecords: true },
  'payment-plan': { event: 'paymentPlan' },
  'meeting-schedule': { event: 'meetingSchedule' },
  'project-category': { event: 'projectCategory', cacheKeys: ['projectCategories'], embeddedInRecords: true },
  'project-subcategory': { event: 'projectSubcategory', cacheKeys: ['projectSubcategories'], embeddedInRecords: true },
  'project-service': { event: 'projectService', cacheKeys: ['projectServices'], embeddedInRecords: true },
  'project-status': { event: 'projectStatus', cacheKeys: ['projectStatuses'], embeddedInRecords: true },
  'company-type': { event: 'companyType', cacheKeys: ['companyTypes'] },
  'contact-role-type': { event: 'contactRoleType', cacheKeys: ['contactRoleTypes'] },
  'contact-status': { event: 'contactStatus', cacheKeys: ['contactStatuses'] },
  'sub-service': { event: 'subService', cacheKeys: ['subServices'] },
  'rating-factor': { event: 'ratingFactor' },
  stakeholder: { event: 'stakeholder' },
  'task-status': { event: 'taskStatus' },
  'task-priority': { event: 'taskPriority' },
  'task-stage': { event: 'taskStage' },
  'preset-task': { event: 'presetTask' },
  holiday: { event: 'holiday' },
  'leave-options': { event: 'leaveOptions' },
  'organization-config': { event: 'organizationConfig' },
  'employee-config': { event: 'employeeConfig' },
};

const SUFFIX: Readonly<Record<ConfigAction, string>> = { created: 'Created', updated: 'Updated', deleted: 'Deleted' };

const isEventKey = (key: string): key is AppEventKey => Object.prototype.hasOwnProperty.call(EVENT_KEYS, key);

export interface ConfigSyncPlan {
  cacheKeys: readonly string[];
  /** The eventBus key to emit, or null when the kind has none. */
  event: AppEventKey | null;
  refetchRecords: boolean;
}

/**
 * What to do for one change. The exact `<prefix><Action>` key when it exists; otherwise the
 * `Updated` key (then `Created`), because every listener on these keys simply refetches its list.
 * An unknown kind (a newer backend) yields an empty plan rather than throwing.
 */
export function configSyncPlan(kind: string, action: string): ConfigSyncPlan {
  const entry = (CONFIG_SYNC as Record<string, ConfigSyncEntry | undefined>)[kind];
  if (!entry) return { cacheKeys: [], event: null, refetchRecords: false };
  const exact = SUFFIX[action as ConfigAction];
  const candidates = [exact, 'Updated', 'Created'].filter(Boolean).map((suffix) => `${entry.event}${suffix}`);
  return {
    cacheKeys: entry.cacheKeys ?? [],
    event: candidates.find(isEventKey) ?? null,
    refetchRecords: !!entry.embeddedInRecords,
  };
}
