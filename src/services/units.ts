import { useQuery } from '@tanstack/react-query';

import { apiClient } from '@/lib/apiClient';
import { UNITS } from '@constants/api-endpoint';

/** A unit of measure from the backend's `units` table, in the order to show. `group` is its heading. */
export interface StandardUnit {
  /** What a gift run stores. */
  code: string;
  name: string;
  /** What a specification item stores. */
  symbol: string;
  group: string;
  /** One gift IS one of these (Box); otherwise a gift holds a decimal amount (0.25 kg). */
  isCountable: boolean;
  usedInGifts: boolean;
  usedInSpecs: boolean;
}

/** They hardly ever change. */
const STALE_MS = 5 * 60_000;

export const useUnits = () =>
  useQuery({
    queryKey: ['units'],
    queryFn: () => apiClient.get<{ units: StandardUnit[] }>(UNITS.LIST).then((r) => r.data.units),
    staleTime: STALE_MS,
  });
