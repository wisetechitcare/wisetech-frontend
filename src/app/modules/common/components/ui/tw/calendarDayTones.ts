/** In order of precedence. `team_off` is a weekday the branch has off. */
export enum StructuralDayKind {
  HOLIDAY = 'holiday',
  TEAM_OFF = 'team_off',
  SUNDAY = 'sunday',
  WEEKEND = 'weekend',
}

/** Null on an ordinary working day. `isOffDay` includes weekends. */
export function structuralDayKind(
  isoDate: string,
  opts: { isHoliday: boolean; isOffDay: boolean },
): StructuralDayKind | null {
  if (opts.isHoliday) return StructuralDayKind.HOLIDAY;
  if (!opts.isOffDay) return null;
  // Local midnight: `new Date("YYYY-MM-DD")` is UTC and can slip a day.
  const wd = new Date(`${isoDate}T00:00:00`).getDay();
  if (wd === 0) return StructuralDayKind.SUNDAY;
  if (wd === 6) return StructuralDayKind.WEEKEND;
  return StructuralDayKind.TEAM_OFF;
}

/** Used until an admin sets a colour. */
export const STRUCTURAL_DEFAULTS = {
  holiday: '#9B59B6',
  weekend: '#9B59B6',
  teamOff: '#0F766E',
  sunday: '#A64652',
};
