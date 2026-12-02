import { useQuery } from '@tanstack/react-query';
import { fetchConfiguration } from '@services/company';
import { PAY_BASIS, PAYMENT_MODE } from '@constants/configurations-key';
import { queryKeys } from '@/lib/queryKeys';
import { safeJsonParse } from '@utils/safeJson';
import { parsePayBasis, type PayBasis, PAYMENT_MODES, type PaymentMode } from '../payBasis';
import { fieldsToPayType, type PayType } from '../payTypeMap';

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

function parsePaymentMode(raw: unknown): PaymentMode | null {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as Record<string, unknown>;
    const mode = typeof obj.mode === 'string' && (PAYMENT_MODES as readonly string[]).includes(obj.mode)
        ? (obj.mode as PaymentMode)
        : null;
    return mode;
}

/**
 * The org's unified default pay type, derived from BOTH the PAY_BASIS and PAYMENT_MODE configs.
 * Falls back to SALARIED_HOUR_PRORATED while loading or on missing configs.
 */
export function useDefaultPayType(enabled = true): PayType {
    const basis = useDefaultPayBasis(enabled);

    const { data: mode } = useQuery({
        queryKey: queryKeys.salary.paymentModeConfig(),
        queryFn: async () => {
            const response = await fetchConfiguration(PAYMENT_MODE);
            const config = typeof response?.data?.configuration?.configuration === 'string'
                ? safeJsonParse(response.data.configuration.configuration)
                : response?.data?.configuration?.configuration;
            return parsePaymentMode(config);
        },
        enabled,
        staleTime: 5 * 60 * 1000,
        retry: false,
    });

    return fieldsToPayType(basis, mode ?? null);
}
