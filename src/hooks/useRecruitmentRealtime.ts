import { useEffect, useRef } from 'react';
import { useEventBus } from '@hooks/useEventBus';
import { EVENT_KEYS } from '@constants/eventKeys';
import type { AppEventMap } from '@constants/eventKeys';

type RecruitmentPayload = AppEventMap['recruitmentUpdated'];

/**
 * Realtime subscription for recruitment pipeline changes.
 *
 * Any pipeline write (application created, stage moved, archived, restored) emits a
 * `recruitment:updated` socket event, bridged to the eventBus by useRealtimeSync.
 * Mounted once at the RecruitmentMain shell so a single subscription covers all tabs.
 *
 * Rapid moves within `debounceMs` are coalesced into one refetch. The newest `onUpdate`
 * is always used (ref-backed), so callers need not memoise it.
 */
export function useRecruitmentRealtime(
  onUpdate: (payload: RecruitmentPayload) => void,
  options?: { debounceMs?: number; enabled?: boolean },
) {
  const debounceMs = options?.debounceMs ?? 1000;
  const enabled = options?.enabled ?? true;

  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPayloadRef = useRef<RecruitmentPayload>({ action: '' });

  useEventBus(EVENT_KEYS.recruitmentUpdated, (payload) => {
    if (!enabled) return;
    lastPayloadRef.current = payload;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      onUpdateRef.current(lastPayloadRef.current);
    }, debounceMs);
  });

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);
}
