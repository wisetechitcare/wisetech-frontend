export type LeaveTypeColorConfig = {
    casualLeaveColor?: string;
    sickLeaveColor?: string;
    annualLeaveColor?: string;
    maternalLeaveColor?: string;
    floaterLeaveColor?: string;
    unpaidLeaveColor?: string;
    sandwichColor?: string;
    halfDayColor?: string;
} | null | undefined;

export const rgba = (hex: string, a: number): string => {
    const h = hex.replace('#', '');
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
};

/** Not a leave type, but a day with a colour of its own. */
export const SANDWICH_DAY = 'sandwich';

/** The one mapping from a leave type to its colour. */
export const resolveLeaveTypeColor = (name: string, c: LeaveTypeColorConfig): string => {
    const n = (name || '').toLowerCase();
    if (n.includes('casual'))                                                    return c?.casualLeaveColor   || '#3498DB';
    if (n.includes('sick'))                                                      return c?.sickLeaveColor     || '#E74C3C';
    if (n.includes('annual') || n.includes('earned') || n.includes('privilege')) return c?.annualLeaveColor   || '#2ECC71';
    if (n.includes('floater'))                                                   return c?.floaterLeaveColor  || '#F39C12';
    if (n.includes('matern'))                                                    return c?.maternalLeaveColor || '#9B59B6';
    if (n.includes('unpaid'))                                                    return c?.unpaidLeaveColor   || '#95A5A6';
    if (n.includes(SANDWICH_DAY))                                                return c?.sandwichColor      || '#92400E';
    if (n.includes('half'))                                                      return c?.halfDayColor       || '#1D4ED8';
    return c?.casualLeaveColor || '#3498DB';
};
