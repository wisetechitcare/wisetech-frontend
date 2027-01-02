import dayjs, { type Dayjs } from 'dayjs';

/**
 * Whether a payout email starts switched on. Salary is usually paid on the 1st of the next month, so
 * this month and the one before it start on. Older months start off, because those are mostly late
 * entries of payments already made; the switch can still be turned on.
 */
export const isPaymentEmailOnByDefault = (salaryMonth: Dayjs, today: Dayjs = dayjs()): boolean => {
    const monthsAgo = today.startOf('month').diff(salaryMonth.startOf('month'), 'month');
    return monthsAgo === 0 || monthsAgo === 1;
};
