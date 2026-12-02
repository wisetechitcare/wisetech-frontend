import type { PayBasis, PaymentMode } from './payBasis';

export type PayType =
  | 'SALARIED_FIXED'
  | 'SALARIED_DAY_PRORATED'
  | 'SALARIED_HOUR_PRORATED'
  | 'DAILY_RATE'
  | 'HOURLY_RATE';

export const PAY_TYPES = [
  'SALARIED_HOUR_PRORATED',
  'SALARIED_DAY_PRORATED',
  'SALARIED_FIXED',
  'DAILY_RATE',
  'HOURLY_RATE',
] as const satisfies readonly PayType[];

interface PayTypeMeta {
  rateUnit: 'hour' | 'day' | 'month' | 'year';
  prorationMethod: 'hours' | 'days' | 'fixed';
  rateLabel: string;
  typeLabel: string;
  formatSuffix: string;
  isRateBased: boolean;
  structureApplies: boolean;
  fixedPayableDaysAllowed: boolean;
}

export const PAY_TYPE_META: Record<PayType, PayTypeMeta> = {
  SALARIED_FIXED: {
    rateUnit: 'year',
    prorationMethod: 'fixed',
    rateLabel: 'Annual CTC',
    typeLabel: 'Salaried — Fixed Monthly',
    formatSuffix: '/ year',
    isRateBased: false,
    structureApplies: true,
    fixedPayableDaysAllowed: true,
  },
  SALARIED_DAY_PRORATED: {
    rateUnit: 'year',
    prorationMethod: 'days',
    rateLabel: 'Annual CTC',
    typeLabel: 'Salaried — Day Prorated',
    formatSuffix: '/ year',
    isRateBased: false,
    structureApplies: true,
    fixedPayableDaysAllowed: false,
  },
  SALARIED_HOUR_PRORATED: {
    rateUnit: 'year',
    prorationMethod: 'hours',
    rateLabel: 'Annual CTC',
    typeLabel: 'Salaried — Hour Prorated',
    formatSuffix: '/ year',
    isRateBased: false,
    structureApplies: true,
    fixedPayableDaysAllowed: false,
  },
  DAILY_RATE: {
    rateUnit: 'day',
    prorationMethod: 'days',
    rateLabel: 'Daily Rate',
    typeLabel: 'Daily Rate',
    formatSuffix: '/ day',
    isRateBased: true,
    structureApplies: false,
    fixedPayableDaysAllowed: false,
  },
  HOURLY_RATE: {
    rateUnit: 'hour',
    prorationMethod: 'hours',
    rateLabel: 'Hourly Rate',
    typeLabel: 'Hourly Rate',
    formatSuffix: '/ hour',
    isRateBased: true,
    structureApplies: false,
    fixedPayableDaysAllowed: false,
  },
};

export const PAY_TYPE_OPTIONS: Array<{
  value: PayType;
  label: string;
  description: string;
  group: 'Salaried' | 'Rate Based';
}> = [
  {
    value: 'SALARIED_HOUR_PRORATED',
    label: 'Salaried — Hour Prorated',
    description: 'Annual CTC, pay proportional to hours worked',
    group: 'Salaried',
  },
  {
    value: 'SALARIED_DAY_PRORATED',
    label: 'Salaried — Day Prorated',
    description: 'Annual CTC, pay proportional to days present',
    group: 'Salaried',
  },
  {
    value: 'SALARIED_FIXED',
    label: 'Salaried — Fixed Monthly',
    description: 'Annual CTC, full pay minus absence deductions',
    group: 'Salaried',
  },
  {
    value: 'DAILY_RATE',
    label: 'Daily Rate',
    description: 'Fixed daily rate × days worked',
    group: 'Rate Based',
  },
  {
    value: 'HOURLY_RATE',
    label: 'Hourly Rate',
    description: 'Fixed hourly rate × hours worked',
    group: 'Rate Based',
  },
];

export function payTypeToFields(type: PayType): { payBasis: PayBasis; paymentMode: PaymentMode } {
  switch (type) {
    case 'SALARIED_FIXED':          return { payBasis: 'ANNUAL',  paymentMode: 'Fixed Monthly' };
    case 'SALARIED_DAY_PRORATED':   return { payBasis: 'ANNUAL',  paymentMode: 'Day Based' };
    case 'SALARIED_HOUR_PRORATED':  return { payBasis: 'ANNUAL',  paymentMode: 'Hour Based' };
    case 'DAILY_RATE':              return { payBasis: 'DAILY',   paymentMode: 'Day Based' };
    case 'HOURLY_RATE':             return { payBasis: 'HOURLY',  paymentMode: 'Hour Based' };
  }
}

export function fieldsToPayType(basis: PayBasis | null, mode: PaymentMode | null): PayType {
  if (basis === 'HOURLY')  return 'HOURLY_RATE';
  if (basis === 'DAILY')   return 'DAILY_RATE';
  switch (mode) {
    case 'Fixed Monthly': return 'SALARIED_FIXED';
    case 'Day Based':     return 'SALARIED_DAY_PRORATED';
    default:              return 'SALARIED_HOUR_PRORATED';
  }
}

export const PAYMENT_MODE_OVERRIDE_OPTIONS = [
  { value: 'inherit', label: 'Organization Default' },
  { value: 'Hour Based', label: 'Hourly Prorated' },
  { value: 'Day Based', label: 'Day Prorated' },
  { value: 'Fixed Monthly', label: 'Fixed Monthly' },
] as const;

export const PAYMENT_MODE_OVERRIDE_HELPER =
  "How this employee's payroll is calculated. Organization Default uses the company-wide Pay Type setting from Salary Configuration.";

export const payTypeLabel = (type: PayType): string => PAY_TYPE_META[type].typeLabel;
export const payTypeRateLabel = (type: PayType): string => PAY_TYPE_META[type].rateLabel;
export const payTypeFormatSuffix = (type: PayType): string => PAY_TYPE_META[type].formatSuffix;
export const isRateBasedType = (type: PayType): boolean => PAY_TYPE_META[type].isRateBased;
