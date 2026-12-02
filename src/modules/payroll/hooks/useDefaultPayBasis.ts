import { useQuery } from '@tanstack/react-query';
import { fetchConfiguration } from '@services/company';
import { PAY_BASIS } from '@constants/configurations-key';
import { queryKeys } from '@/lib/queryKeys';
import { safeJsonParse } from '@utils/safeJson';
import { parsePayBasis, type PayBasis } from '../payBasis';

/** The pay basis a new salary revision starts on when nobody has configured one (the backend's default too). */
export const FALLBACK_PAY_BASIS: PayBasis = 'ANNUAL';

/**
 * The org's default pay basis (`PAY_BASIS` config → `defaultBasis`) for a NEW revision. The backend
 * resolves the config's scope (branch → org → global) and validates it on write; this only reads it.
 * Falls back to ANNUAL while loading, on a missing row or on a failed read — it is a starting value
 * for a form, never a rule.
 */
export function useDefaultPayBasis(enabled = true): PayBasis {
    const { data } = useQuery({
        queryKey: queryKeys.salary.payBasisPolicy(),
        queryFn: async () => {
            const response = await fetchConfiguration(PAY_BASIS);
            const policy = safeJsonParse(response?.data?.configuration?.configuration || '{}');
            return parsePayBasis(policy?.defaultBasis);
        },
        enabled,
        staleTime: 5 * 60 * 1000,
        retry: false,
    });
    return data ?? FALLBACK_PAY_BASIS;
}
