import { DEFAULT_CURRENCY, formatCurrencyRounded } from '@utils/currency';

/** How a salary revision's rate is expressed. Mirrors the backend; stamped on each revision with a `rateAmount`. */
export const PAY_BASES = ['HOURLY', 'DAILY', 'MONTHLY', 'ANNUAL'] as const;
export type PayBasis = (typeof PAY_BASES)[number];

export const PAYMENT_MODES = ['Hour Based', 'Day Based', 'Fixed Monthly'] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export const PAY_BASIS_LABEL: Record<PayBasis, string> = {
  HOURLY: 'Hourly Rate',
  DAILY: 'Daily Rate',
  MONTHLY: 'Monthly Salary',
  ANNUAL: 'Annual CTC',
};

/** Presentation data handed INTO the generic kit field (the kit must not import domain modules). */
export const PAY_BASIS_UNIT_OPTIONS: Array<{ value: PayBasis; label: string; amountLabel: string }> = [
  { value: 'HOURLY', label: 'Hourly', amountLabel: PAY_BASIS_LABEL.HOURLY },
  { value: 'DAILY', label: 'Daily', amountLabel: PAY_BASIS_LABEL.DAILY },
  { value: 'MONTHLY', label: 'Monthly', amountLabel: PAY_BASIS_LABEL.MONTHLY },
  { value: 'ANNUAL', label: 'Annual', amountLabel: PAY_BASIS_LABEL.ANNUAL },
];

/**
 * Payment modes a pay basis allows. ADVISORY (drives disabled states only): the server enforces
 * the same matrix (backend section 2.1).
 */
export const allowedPaymentModes = (basis: PayBasis): readonly PaymentMode[] => {
  switch (basis) {
    case 'HOURLY':
      return ['Hour Based'];
    case 'DAILY':
      return ['Day Based', 'Hour Based'];
    default:
      return PAYMENT_MODES;
  }
};

/** A stored or configured basis, normalised; null when it is not one of PAY_BASES (twin of the backend's parsePayBasis). */
export const parsePayBasis = (value: unknown): PayBasis | null => {
  const normalized = String(value ?? '').trim().toUpperCase();
  return (PAY_BASES as readonly string[]).includes(normalized) ? (normalized as PayBasis) : null;
};

/**
 * A rough monthly equivalent shown under a rate field, e.g. "about 31,200 / month at 8 h x 26 days".
 * Null when there is nothing useful to say: monthly, no/invalid amount, or an hourly/daily rate without
 * the working time it needs (hours AND days for hourly, days for daily). Annual needs no working time,
 * so a caller that does not know the branch's hours still gets its hint.
 */
// Re-export the unified PayType for gradual migration.
// New code should import directly from './payTypeMap'.
export { type PayType, fieldsToPayType, payTypeToFields } from './payTypeMap';

export const payRateHint = (
  basis: PayBasis,
  amount: number | null,
  hoursPerDay: number | null | undefined,
  workingDaysPerMonth: number | null | undefined,
  currency: string = DEFAULT_CURRENCY,
): string | null => {
  if (amount == null || !Number.isFinite(amount) || amount <= 0) return null;
  const hours = hoursPerDay ?? 0;
  const days = workingDaysPerMonth ?? 0;
  const money = (n: number) => formatCurrencyRounded(n, currency);
  switch (basis) {
    case 'HOURLY':
      return hours > 0 && days > 0
        ? `≈ ${money(amount * hours * days)} / month at ${hours} h × ${days} days`
        : null;
    case 'DAILY':
      return days > 0 ? `≈ ${money(amount * days)} / month at ${days} days` : null;
    case 'ANNUAL':
      return `≈ ${money(amount / 12)} / month`;
    default:
      return null;
  }
};
