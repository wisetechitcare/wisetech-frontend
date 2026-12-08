import { describe, expect, it } from 'vitest';

import { EVENT_KEYS } from '@constants/eventKeys';
import { CONFIG_SYNC, configSyncPlan } from './configSync';

describe('configSyncPlan', () => {
  it('drops the cached list, emits the exact event and refetches records for an embedded value', () => {
    expect(configSyncPlan('project-status', 'deleted')).toEqual({
      cacheKeys: ['projectStatuses'],
      event: 'projectStatusDeleted',
      refetchRecords: true,
    });
  });

  it('falls back to Updated, then Created, when the exact event is not declared', () => {
    expect(configSyncPlan('leave-options', 'created').event).toBe('leaveOptionsUpdated');
    expect(configSyncPlan('sub-service', 'deleted').event).toBe('subServiceCreated');
    expect(configSyncPlan('holiday', 'created').event).toBe('holidayUpdated');
  });

  it('ignores a kind this client does not know', () => {
    expect(configSyncPlan('something-new', 'updated')).toEqual({ cacheKeys: [], event: null, refetchRecords: false });
  });

  it('every kind reaches at least one declared event, so no configuration screen is left stale', () => {
    for (const kind of Object.keys(CONFIG_SYNC)) {
      const { event } = configSyncPlan(kind, 'updated');
      expect(event, kind).not.toBeNull();
      expect(Object.keys(EVENT_KEYS)).toContain(event);
    }
  });
});
